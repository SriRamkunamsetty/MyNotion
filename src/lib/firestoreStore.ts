import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { createSeedWorkspace } from '../data/seedWorkspace';
import { stripUndefinedDeep } from './editorText';
import {
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
  retryFirestoreNetwork,
} from './firebase';
import type {
  ActivityRecord,
  CommentRecord,
  DatabaseRowRecord,
  PageRecord,
  UserProfileRecord,
  WorkspaceRecord,
} from '../types/workspace';

async function withOfflineRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isOfflineFirestoreError(error)) {
      throw error;
    }
    await retryFirestoreNetwork();
    await new Promise((resolve) => setTimeout(resolve, 800));
    return operation();
  }
}

function toIso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await withOfflineRetry(() => getDoc(ref));
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        email: String(data.email ?? user.email ?? ''),
        displayName: String(data.displayName ?? user.displayName ?? 'Workspace User'),
        photoURL: String(data.photoURL ?? user.photoURL ?? ''),
        theme: (data.theme as UserProfileRecord['theme']) || 'light',
        defaultFont: (data.defaultFont as UserProfileRecord['defaultFont']) || 'sans',
        language: String(data.language ?? 'English'),
        notificationsEnabled: Boolean(data.notificationsEnabled ?? true),
        compactSidebar: Boolean(data.compactSidebar ?? false),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    }

    const now = new Date().toISOString();
    const profile: UserProfileRecord = {
      uid: user.uid,
      email: user.email ?? '',
      displayName: user.displayName || user.email?.split('@')[0] || 'Workspace User',
      photoURL: user.photoURL ?? '',
      theme: 'light',
      defaultFont: 'sans',
      language: 'English',
      notificationsEnabled: true,
      compactSidebar: false,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileDoc(
  uid: string,
  patch: Partial<Omit<UserProfileRecord, 'uid' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...stripUndefinedDeep(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadOrSeedFirebaseWorkspace(
  ownerId: string,
  ownerName: string,
): Promise<{
  workspaces: WorkspaceRecord[];
  pages: PageRecord[];
  rows: DatabaseRowRecord[];
  comments: CommentRecord[];
  activity: ActivityRecord[];
}> {
  try {
    const wsQuery = query(
      collection(db, 'workspaces'),
      where('ownerId', '==', ownerId),
      limit(20),
    );
    const wsSnap = await withOfflineRetry(() => getDocs(wsQuery));

    if (wsSnap.empty) {
      const seed = createSeedWorkspace(ownerId, ownerName);
      const wsId = `ws_${ownerId.slice(0, 10)}`;
      const wsRef = doc(db, 'workspaces', wsId);
      await setDoc(wsRef, {
        id: wsId,
        ownerId,
        name: seed.workspace.name,
        icon: seed.workspace.icon,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      const pages: PageRecord[] = [];
      for (const p of seed.pages) {
        const pageData: PageRecord = { ...p, workspaceId: wsId, ownerId };
        pages.push(pageData);
        batch.set(doc(db, 'workspaces', wsId, 'pages', p.id), {
          ...stripUndefinedDeep(pageData),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const rows: DatabaseRowRecord[] = [];
      for (const r of seed.rows) {
        const rowData: DatabaseRowRecord = { ...r, workspaceId: wsId, ownerId };
        rows.push(rowData);
        batch.set(doc(db, 'workspaces', wsId, 'rows', r.id), {
          ...stripUndefinedDeep(rowData),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const comments: CommentRecord[] = [];
      for (const c of seed.comments) {
        const commentData: CommentRecord = { ...c, workspaceId: wsId, ownerId };
        comments.push(commentData);
        batch.set(doc(db, 'workspaces', wsId, 'comments', c.id), {
          ...stripUndefinedDeep(commentData),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const activity: ActivityRecord[] = [];
      for (const a of seed.activity) {
        const actData: ActivityRecord = { ...a, workspaceId: wsId, ownerId };
        activity.push(actData);
        batch.set(doc(db, 'workspaces', wsId, 'activity', a.id), {
          ...stripUndefinedDeep(actData),
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();

      return {
        workspaces: [{ ...seed.workspace, id: wsId, ownerId }],
        pages,
        rows,
        comments,
        activity,
      };
    }

    const workspaces: WorkspaceRecord[] = wsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        name: String(data.name ?? 'Workspace'),
        icon: String(data.icon ?? 'N'),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const activeWsId = workspaces[0].id;
    const [pagesSnap, rowsSnap, commentsSnap, activitySnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'workspaces', activeWsId, 'pages'),
          where('ownerId', '==', ownerId),
          limit(100),
        ),
      ),
      getDocs(
        query(
          collection(db, 'workspaces', activeWsId, 'rows'),
          where('ownerId', '==', ownerId),
          limit(200),
        ),
      ),
      getDocs(
        query(
          collection(db, 'workspaces', activeWsId, 'comments'),
          where('ownerId', '==', ownerId),
          limit(100),
        ),
      ),
      getDocs(
        query(
          collection(db, 'workspaces', activeWsId, 'activity'),
          where('ownerId', '==', ownerId),
          limit(50),
        ),
      ),
    ]);

    const pages: PageRecord[] = pagesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: activeWsId,
        ownerId: String(data.ownerId),
        title: String(data.title ?? ''),
        icon: String(data.icon ?? ''),
        coverUrl: String(data.coverUrl ?? ''),
        coverPosition: Number(data.coverPosition ?? 50),
        parentId: String(data.parentId ?? ''),
        section: (data.section as PageRecord['section']) || 'private',
        sortOrder: Number(data.sortOrder ?? 100),
        isFavorite: Boolean(data.isFavorite),
        isArchived: Boolean(data.isArchived),
        isLocked: Boolean(data.isLocked),
        fullWidth: Boolean(data.fullWidth),
        smallText: Boolean(data.smallText),
        fontStyle: (data.fontStyle as PageRecord['fontStyle']) || 'sans',
        pageType: (data.pageType as PageRecord['pageType']) || 'doc',
        plainText: String(data.plainText ?? ''),
        contentDoc: data.contentDoc as PageRecord['contentDoc'],
        databaseConfig: data.databaseConfig as PageRecord['databaseConfig'],
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const rows: DatabaseRowRecord[] = rowsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: activeWsId,
        databaseId: String(data.databaseId),
        ownerId: String(data.ownerId),
        title: String(data.title ?? ''),
        coverUrl: String(data.coverUrl ?? ''),
        values: (data.values as DatabaseRowRecord['values']) || {},
        notes: String(data.notes ?? ''),
        sortOrder: Number(data.sortOrder ?? 100),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const comments: CommentRecord[] = commentsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: activeWsId,
        pageId: String(data.pageId),
        ownerId: String(data.ownerId),
        authorName: String(data.authorName ?? 'User'),
        authorPhoto: String(data.authorPhoto ?? ''),
        body: String(data.body ?? ''),
        resolved: Boolean(data.resolved),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });

    const activity: ActivityRecord[] = activitySnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: activeWsId,
        ownerId: String(data.ownerId),
        pageId: String(data.pageId ?? ''),
        pageTitle: String(data.pageTitle ?? ''),
        actorName: String(data.actorName ?? ''),
        message: String(data.message ?? ''),
        read: Boolean(data.read),
        createdAt: toIso(data.createdAt),
      };
    });

    return { workspaces, pages, rows, comments, activity };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workspaces');
  }
}

export async function createWorkspaceDoc(ws: WorkspaceRecord): Promise<void> {
  const path = `workspaces/${ws.id}`;
  try {
    await setDoc(doc(db, 'workspaces', ws.id), {
      id: ws.id,
      ownerId: ws.ownerId,
      name: ws.name,
      icon: ws.icon,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkspaceDoc(
  workspaceId: string,
  patch: Pick<Partial<WorkspaceRecord>, 'name' | 'icon'>,
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      ...stripUndefinedDeep(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPageDoc(page: PageRecord): Promise<void> {
  const path = `workspaces/${page.workspaceId}/pages/${page.id}`;
  try {
    await setDoc(doc(db, 'workspaces', page.workspaceId, 'pages', page.id), {
      ...stripUndefinedDeep(page),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePageDoc(
  workspaceId: string,
  pageId: string,
  patch: Partial<Omit<PageRecord, 'id' | 'workspaceId' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/pages/${pageId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'pages', pageId), {
      ...stripUndefinedDeep(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePageDoc(workspaceId: string, pageId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/pages/${pageId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'pages', pageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createRowDoc(row: DatabaseRowRecord): Promise<void> {
  const path = `workspaces/${row.workspaceId}/rows/${row.id}`;
  try {
    await setDoc(doc(db, 'workspaces', row.workspaceId, 'rows', row.id), {
      ...stripUndefinedDeep(row),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRowDoc(
  workspaceId: string,
  rowId: string,
  patch: Partial<Pick<DatabaseRowRecord, 'title' | 'coverUrl' | 'values' | 'notes' | 'sortOrder'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/rows/${rowId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'rows', rowId), {
      ...stripUndefinedDeep(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRowDoc(workspaceId: string, rowId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/rows/${rowId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'rows', rowId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCommentDoc(comment: CommentRecord): Promise<void> {
  const path = `workspaces/${comment.workspaceId}/comments/${comment.id}`;
  try {
    await setDoc(doc(db, 'workspaces', comment.workspaceId, 'comments', comment.id), {
      ...stripUndefinedDeep(comment),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommentDoc(
  workspaceId: string,
  commentId: string,
  patch: Partial<Pick<CommentRecord, 'body' | 'resolved'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'comments', commentId), {
      ...stripUndefinedDeep(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommentDoc(workspaceId: string, commentId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createActivityDoc(item: ActivityRecord): Promise<void> {
  const path = `workspaces/${item.workspaceId}/activity/${item.id}`;
  try {
    await setDoc(doc(db, 'workspaces', item.workspaceId, 'activity', item.id), {
      ...stripUndefinedDeep(item),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markActivityReadDoc(
  workspaceId: string,
  activityId: string,
  read: boolean,
): Promise<void> {
  const path = `workspaces/${workspaceId}/activity/${activityId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'activity', activityId), { read });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
