import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { createDefaultDatabaseConfig, createSeedWorkspace } from '../data/seedWorkspace';
import { canMovePage, computeReorderedSortOrders, getDescendantIds } from '../lib/hierarchy';
import { extractPlainText, generateId } from '../lib/editorText';
import {
  auth,
  isOfflineFirestoreError,
  logOutFirebase,
  signInWithGoogle,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  createActivityDoc,
  createCommentDoc,
  createPageDoc,
  createRowDoc,
  createWorkspaceDoc,
  deleteCommentDoc,
  deletePageDoc,
  deleteRowDoc,
  ensureUserProfile,
  loadOrSeedFirebaseWorkspace,
  markActivityReadDoc,
  updateCommentDoc,
  updatePageDoc,
  updateRowDoc,
  updateUserProfileDoc,
  updateWorkspaceDoc,
} from '../lib/firestoreStore';
import type {
  ActiveRoute,
  ActivityRecord,
  AuthMode,
  CommentRecord,
  DatabaseConfig,
  DatabaseRowRecord,
  FontStyle,
  PageRecord,
  PageSection,
  PageType,
  ProseMirrorNode,
  SaveStatus,
  SettingsTab,
  ThemeMode,
  UserProfileRecord,
  WorkspaceRecord,
} from '../types/workspace';
import { ToastViewport, type ToastItem } from '../components/shared/Toast';

const DEMO_STORAGE_KEY = 'notion_mirror_demo_state_v1';
const THEME_STORAGE_KEY = 'notion_mirror_theme_v1';

interface DemoPersistedState {
  profile: UserProfileRecord;
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string;
  pages: PageRecord[];
  rows: DatabaseRowRecord[];
  comments: CommentRecord[];
  activity: ActivityRecord[];
}

interface WorkspaceContextValue {
  authMode: AuthMode;
  profile: UserProfileRecord | null;
  workspaces: WorkspaceRecord[];
  activeWorkspace: WorkspaceRecord | null;
  pages: PageRecord[];
  activePages: PageRecord[];
  archivedPages: PageRecord[];
  rows: DatabaseRowRecord[];
  comments: CommentRecord[];
  activity: ActivityRecord[];
  route: ActiveRoute;
  activePage: PageRecord | null;
  recentPageIds: string[];
  saveStatus: SaveStatus;
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  searchOpen: boolean;
  settingsOpen: boolean;
  settingsTab: SettingsTab;
  commentsOpen: boolean;
  sidebarOpen: boolean;
  mobileDrawerOpen: boolean;
  sidebarWidth: number;
  isSigningIn: boolean;
  setRoute: (route: ActiveRoute) => void;
  openPage: (pageId: string) => void;
  setSearchOpen: (open: boolean) => void;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setCommentsOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  signInGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  signOut: () => Promise<void>;
  setTheme: (mode: ThemeMode) => void;
  updateProfile: (patch: Partial<Omit<UserProfileRecord, 'uid' | 'createdAt' | 'updatedAt'>>) => void;
  renameWorkspace: (name: string, icon?: string) => void;
  createWorkspace: (name: string, icon?: string) => void;
  switchWorkspace: (workspaceId: string) => void;
  createPage: (options?: {
    title?: string;
    icon?: string;
    parentId?: string;
    section?: PageSection;
    pageType?: PageType;
    contentDoc?: ProseMirrorNode;
    coverUrl?: string;
    databaseConfig?: DatabaseConfig;
  }) => PageRecord | null;
  updatePage: (
    pageId: string,
    patch: Partial<Omit<PageRecord, 'id' | 'workspaceId' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
    options?: { immediate?: boolean },
  ) => void;
  duplicatePage: (pageId: string) => PageRecord | null;
  archivePage: (pageId: string) => void;
  restorePage: (pageId: string) => void;
  deletePagePermanently: (pageId: string) => void;
  movePage: (
    pageId: string,
    targetParentId: string,
    targetSiblingId?: string | null,
    position?: 'before' | 'after',
    targetSection?: PageSection,
  ) => boolean;
  createRow: (
    databaseId: string,
    partial?: Partial<Pick<DatabaseRowRecord, 'title' | 'values' | 'coverUrl' | 'notes'>>,
  ) => DatabaseRowRecord | null;
  updateRow: (
    rowId: string,
    patch: Partial<Pick<DatabaseRowRecord, 'title' | 'coverUrl' | 'values' | 'notes' | 'sortOrder'>>,
  ) => void;
  duplicateRow: (rowId: string) => DatabaseRowRecord | null;
  deleteRow: (rowId: string) => void;
  addComment: (pageId: string, body: string) => void;
  toggleCommentResolved: (commentId: string) => void;
  deleteComment: (commentId: string) => void;
  markActivityRead: (activityId: string) => void;
  markAllActivityRead: () => void;
  notify: (
    message: string,
    tone?: ToastItem['tone'],
    action?: { label: string; onAction: () => void },
  ) => void;
  importWorkspaceJson: (rawJson: string) => { pagesAdded: number; rowsAdded: number } | null;
  resetDemoData: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function loadDemoState(): DemoPersistedState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoPersistedState;
      if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  const now = new Date().toISOString();
  const seed = createSeedWorkspace('demo_user', 'Alex Morgan');
  return {
    profile: {
      uid: 'demo_user',
      email: 'local-preview@workspace.local',
      displayName: 'Alex Morgan',
      photoURL: '',
      theme: (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || 'light',
      defaultFont: 'sans',
      language: 'English',
      notificationsEnabled: true,
      compactSidebar: false,
      createdAt: now,
      updatedAt: now,
    },
    workspaces: [seed.workspace],
    activeWorkspaceId: seed.workspace.id,
    pages: seed.pages,
    rows: seed.rows,
    comments: seed.comments,
    activity: seed.activity,
  };
}

function getSystemDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [authMode, setAuthMode] = useState<AuthMode>('loading');
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [rows, setRows] = useState<DatabaseRowRecord[]>([]);
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [activity, setActivity] = useState<ActivityRecord[]>([]);
  const [route, setRoute] = useState<ActiveRoute>({ kind: 'home' });
  const [recentPageIds, setRecentPageIds] = useState<string[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [systemDark, setSystemDark] = useState<boolean>(getSystemDark);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('account');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(248);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pageSaveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingPatches = useRef<Map<string, Record<string, unknown>>>(new Map());
  const signInInFlightRef = useRef(false);

function parseRouteFromLocation(availablePages: PageRecord[]): ActiveRoute | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (hash === 'home') return { kind: 'home' };
  if (hash === 'inbox') return { kind: 'inbox' };
  if (hash.startsWith('page/')) {
    const id = decodeURIComponent(hash.slice(5));
    if (availablePages.some((p) => !p.isArchived && p.id === id)) {
      return { kind: 'page', pageId: id };
    }
  }
  const params = new URLSearchParams(window.location.search);
  const qPage = params.get('page');
  if (qPage && availablePages.some((p) => !p.isArchived && p.id === qPage)) {
    return { kind: 'page', pageId: qPage };
  }
  return null;
}

  const notify = useCallback(
    (
      message: string,
      tone: ToastItem['tone'] = 'default',
      action?: { label: string; onAction: () => void },
    ) => {
      const id = generateId('toast');
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          message,
          tone,
          actionLabel: action?.label,
          onAction: action?.onAction,
        },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action ? 6000 : 3200);
    },
    [],
  );

  // Theme sync with html.dark class
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [resolvedTheme, theme]);

  const enterDemoMode = useCallback(() => {
    const state = loadDemoState();
    setProfile(state.profile);
    setWorkspaces(state.workspaces);
    setActiveWorkspaceId(state.activeWorkspaceId);
    setPages(state.pages);
    setRows(state.rows);
    setComments(state.comments);
    setActivity(state.activity);
    setThemeState(state.profile.theme || 'light');
    const deepRoute = parseRouteFromLocation(state.pages);
    const firstPage = state.pages.find((p) => !p.isArchived);
    const initialRoute: ActiveRoute =
      deepRoute ?? (firstPage ? { kind: 'page', pageId: firstPage.id } : { kind: 'home' });
    setRoute(initialRoute);
    setRecentPageIds(
      initialRoute.kind === 'page' ? [initialRoute.pageId] : firstPage ? [firstPage.id] : [],
    );
    setAuthMode('demo');
  }, []);

  // Sync active route with URL hash for deep-linking & browser back/forward
  useEffect(() => {
    if (authMode !== 'demo' && authMode !== 'firebase') return;
    const nextHash =
      route.kind === 'page'
        ? `#/page/${encodeURIComponent(route.pageId)}`
        : route.kind === 'inbox'
          ? '#/inbox'
          : '#/home';
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
    }
  }, [authMode, route]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseRouteFromLocation(pages);
      if (parsed) setRoute(parsed);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [pages]);

  // Persist demo state safely in localStorage
  useEffect(() => {
    if (authMode !== 'demo' || !profile) return;
    const timer = setTimeout(() => {
      try {
        const snapshot: DemoPersistedState = {
          profile: { ...profile, theme },
          workspaces,
          activeWorkspaceId,
          pages,
          rows,
          comments,
          activity,
        };
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [authMode, profile, theme, workspaces, activeWorkspaceId, pages, rows, comments, activity]);

  // Listen to Firebase Auth state & support ?autostart=1 for instant demo entry
  useEffect(() => {
    void testFirestoreConnection();
    const params = new URLSearchParams(window.location.search);
    const autoDemo = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          setAuthMode('loading');
          const loadedProfile = await ensureUserProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
          });
          const wsData = await loadOrSeedFirebaseWorkspace(
            user.uid,
            loadedProfile.displayName,
          );
          setProfile(loadedProfile);
          setThemeState(loadedProfile.theme || 'light');
          setWorkspaces(wsData.workspaces);
          const wsId = wsData.workspaces[0]?.id ?? '';
          setActiveWorkspaceId(wsId);
          setPages(wsData.pages);
          setRows(wsData.rows);
          setComments(wsData.comments);
          setActivity(wsData.activity);
          const deepRoute = parseRouteFromLocation(wsData.pages);
          const first = wsData.pages.find((p) => !p.isArchived);
          const initialRoute: ActiveRoute =
            deepRoute ?? (first ? { kind: 'page', pageId: first.id } : { kind: 'home' });
          setRoute(initialRoute);
          setRecentPageIds(
            initialRoute.kind === 'page' ? [initialRoute.pageId] : first ? [first.id] : [],
          );
          setAuthMode('firebase');
        } catch (err) {
          console.error('Failed to initialize Firebase workspace:', err);
          if (isOfflineFirestoreError(err)) {
            notify(
              'Could not reach the cloud database. Check your internet connection and refresh, or continue in local preview.',
              'error',
            );
          } else {
            notify('Could not sync cloud workspace. You can continue in local preview.', 'error');
          }
          setAuthMode('signed-out');
        }
      } else if (autoDemo) {
        enterDemoMode();
      } else {
        setAuthMode('signed-out');
      }
    });

    return () => unsub();
  }, [enterDemoMode, notify]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setSettingsOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, activeWorkspaceId],
  );

  const activePages = useMemo(
    () => pages.filter((p) => !p.isArchived && p.workspaceId === activeWorkspaceId),
    [pages, activeWorkspaceId],
  );

  const archivedPages = useMemo(
    () => pages.filter((p) => p.isArchived && p.workspaceId === activeWorkspaceId),
    [pages, activeWorkspaceId],
  );

  const activePage = useMemo(() => {
    if (route.kind !== 'page') return null;
    return pages.find((p) => p.id === route.pageId) ?? null;
  }, [route, pages]);

  const openPage = useCallback((pageId: string) => {
    setRoute({ kind: 'page', pageId });
    setMobileDrawerOpen(false);
    setRecentPageIds((prev) => [pageId, ...prev.filter((id) => id !== pageId)].slice(0, 8));
  }, []);

  const signInGoogle = useCallback(async () => {
    if (signInInFlightRef.current) return;
    signInInFlightRef.current = true;
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/cancelled-popup-request' || code === 'auth/popup-closed-by-user') {
        notify('Google sign-in was closed before completing.', 'default');
      } else if (code === 'auth/popup-blocked') {
        notify('Pop-up was blocked by your browser. Allow pop-ups for this site or try local preview.', 'error');
      } else {
        console.error('Google sign-in failed:', err);
        notify('Could not complete Google sign-in. Try again or explore the local preview.', 'error');
      }
    } finally {
      signInInFlightRef.current = false;
      setIsSigningIn(false);
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    if (authMode === 'firebase') {
      await logOutFirebase();
    }
    setProfile(null);
    setWorkspaces([]);
    setPages([]);
    setRows([]);
    setComments([]);
    setActivity([]);
    setAuthMode('signed-out');
  }, [authMode]);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      if (profile) {
        setProfile((prev) => (prev ? { ...prev, theme: mode } : prev));
        if (authMode === 'firebase') {
          void updateUserProfileDoc(profile.uid, { theme: mode }).catch(() => {
            setSaveStatus('error');
          });
        }
      }
    },
    [authMode, profile],
  );

  const updateProfile = useCallback(
    (patch: Partial<Omit<UserProfileRecord, 'uid' | 'createdAt' | 'updatedAt'>>) => {
      if (!profile) return;
      if (patch.theme) setThemeState(patch.theme);
      setProfile((prev) => (prev ? { ...prev, ...patch, updatedAt: new Date().toISOString() } : prev));
      if (authMode === 'firebase') {
        setSaveStatus('saving');
        void updateUserProfileDoc(profile.uid, patch)
          .then(() => setSaveStatus('saved'))
          .catch(() => setSaveStatus('error'));
      }
    },
    [authMode, profile],
  );

  const renameWorkspace = useCallback(
    (name: string, icon?: string) => {
      if (!activeWorkspace || !name.trim()) return;
      const patch = { name: name.trim(), ...(icon ? { icon } : {}) };
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === activeWorkspace.id
            ? { ...w, ...patch, updatedAt: new Date().toISOString() }
            : w,
        ),
      );
      if (authMode === 'firebase') {
        void updateWorkspaceDoc(activeWorkspace.id, patch).catch(() => setSaveStatus('error'));
      }
    },
    [activeWorkspace, authMode],
  );

  const createWorkspace = useCallback(
    (name: string, icon = 'W') => {
      if (!profile || !name.trim()) return;
      const now = new Date().toISOString();
      const ws: WorkspaceRecord = {
        id: generateId('ws'),
        ownerId: profile.uid,
        name: name.trim(),
        icon,
        createdAt: now,
        updatedAt: now,
      };
      setWorkspaces((prev) => [...prev, ws]);
      setActiveWorkspaceId(ws.id);
      if (authMode === 'firebase') {
        void createWorkspaceDoc(ws).catch(() => setSaveStatus('error'));
      }
      notify(`Created workspace "${ws.name}"`, 'success');
    },
    [authMode, notify, profile],
  );

  const switchWorkspace = useCallback((workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
    setRoute({ kind: 'home' });
  }, []);

  const createPage = useCallback(
    (options?: {
      title?: string;
      icon?: string;
      parentId?: string;
      section?: PageSection;
      pageType?: PageType;
      contentDoc?: ProseMirrorNode;
      coverUrl?: string;
      databaseConfig?: DatabaseConfig;
    }): PageRecord | null => {
      if (!profile || !activeWorkspace) return null;
      const now = new Date().toISOString();
      const parentId = options?.parentId ?? '';
      const section = options?.section ?? 'private';
      const siblings = pages.filter(
        (p) => !p.isArchived && p.workspaceId === activeWorkspace.id && p.parentId === parentId,
      );
      const maxSort = siblings.reduce((m, s) => Math.max(m, s.sortOrder), 0);
      const pageType = options?.pageType ?? 'doc';
      const contentDoc: ProseMirrorNode | undefined =
        pageType === 'doc'
          ? options?.contentDoc ?? {
              type: 'doc',
              content: [{ type: 'paragraph' }],
            }
          : undefined;
      const databaseConfig: DatabaseConfig | undefined =
        pageType === 'database'
          ? options?.databaseConfig ?? createDefaultDatabaseConfig(options?.title || 'Items')
          : undefined;

      const page: PageRecord = {
        id: generateId('page'),
        workspaceId: activeWorkspace.id,
        ownerId: profile.uid,
        title: options?.title ?? (pageType === 'database' ? 'Untitled Database' : ''),
        icon: options?.icon ?? (pageType === 'database' ? '📊' : '📄'),
        coverUrl: options?.coverUrl ?? '',
        coverPosition: 50,
        parentId,
        section,
        sortOrder: maxSort + 100,
        isFavorite: false,
        isArchived: false,
        isLocked: false,
        fullWidth: pageType === 'database',
        smallText: false,
        fontStyle: (profile.defaultFont as FontStyle) || 'sans',
        pageType,
        plainText: extractPlainText(contentDoc),
        ...(contentDoc ? { contentDoc } : {}),
        ...(databaseConfig ? { databaseConfig } : {}),
        createdAt: now,
        updatedAt: now,
      };

      setPages((prev) => [...prev, page]);
      openPage(page.id);
      if (authMode === 'firebase') {
        setSaveStatus('saving');
        void createPageDoc(page)
          .then(() => setSaveStatus('saved'))
          .catch(() => {
            setSaveStatus('error');
            notify('Failed to save new page to cloud.', 'error');
          });
      }
      return page;
    },
    [activeWorkspace, authMode, notify, openPage, pages, profile],
  );

  const flushPagePatch = useCallback(
    (pageId: string) => {
      const patch = pendingPatches.current.get(pageId);
      if (!patch || !activeWorkspace) return;
      pendingPatches.current.delete(pageId);
      if (authMode === 'firebase') {
        void updatePageDoc(activeWorkspace.id, pageId, patch as Partial<PageRecord>)
          .then(() => setSaveStatus('saved'))
          .catch(() => {
            setSaveStatus('error');
            notify('Could not autosave changes. Check connection.', 'error');
          });
      } else {
        setSaveStatus('saved');
      }
    },
    [activeWorkspace, authMode, notify],
  );

  const updatePage = useCallback(
    (
      pageId: string,
      patch: Partial<Omit<PageRecord, 'id' | 'workspaceId' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
      options?: { immediate?: boolean },
    ) => {
      setSaveStatus('saving');
      setPages((prev) =>
        prev.map((p) =>
          p.id === pageId
            ? { ...p, ...patch, updatedAt: new Date().toISOString() }
            : p,
        ),
      );
      const merged = { ...(pendingPatches.current.get(pageId) ?? {}), ...patch };
      pendingPatches.current.set(pageId, merged);

      const prevTimer = pageSaveTimers.current.get(pageId);
      if (prevTimer) clearTimeout(prevTimer);

      if (options?.immediate) {
        flushPagePatch(pageId);
      } else {
        const timer = setTimeout(() => {
          flushPagePatch(pageId);
        }, 1000);
        pageSaveTimers.current.set(pageId, timer);
      }
    },
    [flushPagePatch],
  );

  const duplicatePage = useCallback(
    (pageId: string): PageRecord | null => {
      const source = pages.find((p) => p.id === pageId);
      if (!source || !profile) return null;
      return createPage({
        title: source.title ? `${source.title} (Copy)` : 'Untitled (Copy)',
        icon: source.icon,
        parentId: source.parentId,
        section: source.section,
        pageType: source.pageType,
        coverUrl: source.coverUrl,
        contentDoc: source.contentDoc ? structuredClone(source.contentDoc) : undefined,
        databaseConfig: source.databaseConfig ? structuredClone(source.databaseConfig) : undefined,
      });
    },
    [createPage, pages, profile],
  );

  const archivePage = useCallback(
    (pageId: string) => {
      const descendants = getDescendantIds(pages, pageId);
      const toArchive = new Set<string>([pageId, ...descendants]);
      const snapshot = pages
        .filter((p) => toArchive.has(p.id))
        .map((p) => ({ id: p.id, parentId: p.parentId, isFavorite: p.isFavorite }));
      const previousRoute = route;

      setPages((prev) =>
        prev.map((p) =>
          toArchive.has(p.id)
            ? { ...p, isArchived: true, isFavorite: false, updatedAt: new Date().toISOString() }
            : p,
        ),
      );
      if (authMode === 'firebase' && activeWorkspace) {
        for (const id of toArchive) {
          void updatePageDoc(activeWorkspace.id, id, { isArchived: true, isFavorite: false }).catch(
            () => setSaveStatus('error'),
          );
        }
      }
      if (route.kind === 'page' && toArchive.has(route.pageId)) {
        const fallback = pages.find((p) => !p.isArchived && !toArchive.has(p.id));
        setRoute(fallback ? { kind: 'page', pageId: fallback.id } : { kind: 'home' });
      }
      notify('Moved page to Trash', 'default', {
        label: 'Undo',
        onAction: () => {
          const restoreMap = new Map(snapshot.map((s) => [s.id, s]));
          setPages((prev) =>
            prev.map((p) => {
              const prevMeta = restoreMap.get(p.id);
              if (!prevMeta) return p;
              return {
                ...p,
                isArchived: false,
                parentId: prevMeta.parentId,
                isFavorite: prevMeta.isFavorite,
                updatedAt: new Date().toISOString(),
              };
            }),
          );
          if (authMode === 'firebase' && activeWorkspace) {
            for (const s of snapshot) {
              void updatePageDoc(activeWorkspace.id, s.id, {
                isArchived: false,
                parentId: s.parentId,
                isFavorite: s.isFavorite,
              }).catch(() => setSaveStatus('error'));
            }
          }
          setRoute(previousRoute);
        },
      });
    },
    [activeWorkspace, authMode, notify, pages, route],
  );

  const restorePage = useCallback(
    (pageId: string) => {
      setPages((prev) =>
        prev.map((p) =>
          p.id === pageId
            ? { ...p, isArchived: false, parentId: '', updatedAt: new Date().toISOString() }
            : p,
        ),
      );
      if (authMode === 'firebase' && activeWorkspace) {
        void updatePageDoc(activeWorkspace.id, pageId, { isArchived: false, parentId: '' }).catch(
          () => setSaveStatus('error'),
        );
      }
      notify('Restored page', 'success');
    },
    [activeWorkspace, authMode, notify],
  );

  const deletePagePermanently = useCallback(
    (pageId: string) => {
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      setRows((prev) => prev.filter((r) => r.databaseId !== pageId));
      setComments((prev) => prev.filter((c) => c.pageId !== pageId));
      if (authMode === 'firebase' && activeWorkspace) {
        void deletePageDoc(activeWorkspace.id, pageId).catch(() => setSaveStatus('error'));
      }
      notify('Page permanently deleted', 'default');
    },
    [activeWorkspace, authMode, notify],
  );

  const movePage = useCallback(
    (
      pageId: string,
      targetParentId: string,
      targetSiblingId: string | null = null,
      position: 'before' | 'after' = 'before',
      targetSection?: PageSection,
    ): boolean => {
      if (!canMovePage(pages, pageId, targetParentId)) {
        notify('Cannot move a page inside itself or its subpages.', 'error');
        return false;
      }
      const source = pages.find((p) => p.id === pageId);
      if (!source) return false;
      const newSection = targetSection ?? source.section;
      const updates = computeReorderedSortOrders(
        pages,
        pageId,
        targetParentId,
        targetSiblingId,
        position,
      );
      const sortMap = new Map(updates.map((u) => [u.id, u.sortOrder]));

      setPages((prev) =>
        prev.map((p) => {
          if (p.id === pageId) {
            return {
              ...p,
              parentId: targetParentId,
              section: newSection,
              sortOrder: sortMap.get(p.id) ?? p.sortOrder,
              updatedAt: new Date().toISOString(),
            };
          }
          const updatedSort = sortMap.get(p.id);
          return updatedSort !== undefined ? { ...p, sortOrder: updatedSort } : p;
        }),
      );

      if (authMode === 'firebase' && activeWorkspace) {
        for (const u of updates) {
          const patch =
            u.id === pageId
              ? { parentId: targetParentId, section: newSection, sortOrder: u.sortOrder }
              : { sortOrder: u.sortOrder };
          void updatePageDoc(activeWorkspace.id, u.id, patch).catch(() => setSaveStatus('error'));
        }
      }
      return true;
    },
    [activeWorkspace, authMode, notify, pages],
  );

  const createRow = useCallback(
    (
      databaseId: string,
      partial?: Partial<Pick<DatabaseRowRecord, 'title' | 'values' | 'coverUrl' | 'notes'>>,
    ): DatabaseRowRecord | null => {
      if (!profile || !activeWorkspace) return null;
      const now = new Date().toISOString();
      const dbRows = rows.filter((r) => r.databaseId === databaseId);
      const maxSort = dbRows.reduce((m, r) => Math.max(m, r.sortOrder), 0);
      const row: DatabaseRowRecord = {
        id: generateId('row'),
        workspaceId: activeWorkspace.id,
        databaseId,
        ownerId: profile.uid,
        title: partial?.title ?? 'Untitled item',
        coverUrl: partial?.coverUrl ?? '',
        values: partial?.values ?? {},
        notes: partial?.notes ?? '',
        sortOrder: maxSort + 100,
        createdAt: now,
        updatedAt: now,
      };
      setRows((prev) => [...prev, row]);
      if (authMode === 'firebase') {
        void createRowDoc(row).catch(() => setSaveStatus('error'));
      }
      return row;
    },
    [activeWorkspace, authMode, profile, rows],
  );

  const updateRow = useCallback(
    (
      rowId: string,
      patch: Partial<Pick<DatabaseRowRecord, 'title' | 'coverUrl' | 'values' | 'notes' | 'sortOrder'>>,
    ) => {
      setRows((prev) =>
        prev.map((r) =>
          r.id === rowId ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r,
        ),
      );
      if (authMode === 'firebase' && activeWorkspace) {
        void updateRowDoc(activeWorkspace.id, rowId, patch).catch(() => setSaveStatus('error'));
      }
    },
    [activeWorkspace, authMode],
  );

  const duplicateRow = useCallback(
    (rowId: string): DatabaseRowRecord | null => {
      const source = rows.find((r) => r.id === rowId);
      if (!source) return null;
      return createRow(source.databaseId, {
        title: `${source.title} (Copy)`,
        coverUrl: source.coverUrl,
        values: structuredClone(source.values),
        notes: source.notes,
      });
    },
    [createRow, rows],
  );

  const deleteRow = useCallback(
    (rowId: string) => {
      setRows((prev) => prev.filter((r) => r.id !== rowId));
      if (authMode === 'firebase' && activeWorkspace) {
        void deleteRowDoc(activeWorkspace.id, rowId).catch(() => setSaveStatus('error'));
      }
    },
    [activeWorkspace, authMode],
  );

  const addComment = useCallback(
    (pageId: string, body: string) => {
      if (!profile || !activeWorkspace || !body.trim()) return;
      const now = new Date().toISOString();
      const targetPage = pages.find((p) => p.id === pageId);
      const comment: CommentRecord = {
        id: generateId('comment'),
        workspaceId: activeWorkspace.id,
        pageId,
        ownerId: profile.uid,
        authorName: profile.displayName,
        authorPhoto: profile.photoURL,
        body: body.trim(),
        resolved: false,
        createdAt: now,
        updatedAt: now,
      };
      setComments((prev) => [comment, ...prev]);

      const act: ActivityRecord = {
        id: generateId('act'),
        workspaceId: activeWorkspace.id,
        ownerId: profile.uid,
        pageId,
        pageTitle: targetPage?.title || 'Untitled',
        actorName: profile.displayName,
        message: `commented: "${body.trim().slice(0, 72)}"`,
        read: false,
        createdAt: now,
      };
      setActivity((prev) => [act, ...prev]);

      if (authMode === 'firebase') {
        void createCommentDoc(comment).catch(() => setSaveStatus('error'));
        void createActivityDoc(act).catch(() => setSaveStatus('error'));
      }
    },
    [activeWorkspace, authMode, pages, profile],
  );

  const toggleCommentResolved = useCallback(
    (commentId: string) => {
      const target = comments.find((c) => c.id === commentId);
      if (!target) return;
      const resolved = !target.resolved;
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, resolved, updatedAt: new Date().toISOString() } : c,
        ),
      );
      if (authMode === 'firebase' && activeWorkspace) {
        void updateCommentDoc(activeWorkspace.id, commentId, { resolved }).catch(() =>
          setSaveStatus('error'),
        );
      }
    },
    [activeWorkspace, authMode, comments],
  );

  const deleteComment = useCallback(
    (commentId: string) => {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      if (authMode === 'firebase' && activeWorkspace) {
        void deleteCommentDoc(activeWorkspace.id, commentId).catch(() => setSaveStatus('error'));
      }
    },
    [activeWorkspace, authMode],
  );

  const markActivityRead = useCallback(
    (activityId: string) => {
      setActivity((prev) => prev.map((a) => (a.id === activityId ? { ...a, read: true } : a)));
      if (authMode === 'firebase' && activeWorkspace) {
        void markActivityReadDoc(activeWorkspace.id, activityId, true).catch(() =>
          setSaveStatus('error'),
        );
      }
    },
    [activeWorkspace, authMode],
  );

  const markAllActivityRead = useCallback(() => {
    const unread = activity.filter((a) => !a.read);
    setActivity((prev) => prev.map((a) => ({ ...a, read: true })));
    if (authMode === 'firebase' && activeWorkspace) {
      for (const a of unread) {
        void markActivityReadDoc(activeWorkspace.id, a.id, true).catch(() =>
          setSaveStatus('error'),
        );
      }
    }
  }, [activeWorkspace, activity, authMode]);

  const openSettings = useCallback((tab: SettingsTab = 'account') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const importWorkspaceJson = useCallback(
    (rawJson: string): { pagesAdded: number; rowsAdded: number } | null => {
      if (!profile || !activeWorkspace) return null;
      try {
        const parsed = JSON.parse(rawJson) as {
          pages?: Partial<PageRecord>[];
          rows?: Partial<DatabaseRowRecord>[];
        };
        if (!parsed || !Array.isArray(parsed.pages)) {
          notify('Invalid backup file: missing pages array.', 'error');
          return null;
        }
        const now = new Date().toISOString();
        const pageIdMap = new Map<string, string>();
        for (const p of parsed.pages) {
          if (typeof p.id === 'string' && p.id) {
            pageIdMap.set(p.id, generateId('page'));
          }
        }
        const importedPages: PageRecord[] = parsed.pages.map((p, idx) => {
          const oldId = typeof p.id === 'string' ? p.id : '';
          const newId = pageIdMap.get(oldId) ?? generateId('page');
          const oldParent = typeof p.parentId === 'string' ? p.parentId : '';
          const mappedParent = oldParent ? pageIdMap.get(oldParent) ?? '' : '';
          const contentDoc = p.contentDoc;
          return {
            id: newId,
            workspaceId: activeWorkspace.id,
            ownerId: profile.uid,
            title: typeof p.title === 'string' ? p.title.slice(0, 200) : 'Imported page',
            icon: typeof p.icon === 'string' ? p.icon.slice(0, 16) : '📄',
            coverUrl: typeof p.coverUrl === 'string' ? p.coverUrl.slice(0, 1000) : '',
            coverPosition: typeof p.coverPosition === 'number' ? p.coverPosition : 50,
            parentId: mappedParent,
            section:
              p.section === 'private' || p.section === 'shared' || p.section === 'teamspace'
                ? p.section
                : 'private',
            sortOrder: typeof p.sortOrder === 'number' ? p.sortOrder : (idx + 1) * 100,
            isFavorite: Boolean(p.isFavorite),
            isArchived: false,
            isLocked: Boolean(p.isLocked),
            fullWidth: Boolean(p.fullWidth),
            smallText: Boolean(p.smallText),
            fontStyle:
              p.fontStyle === 'sans' || p.fontStyle === 'serif' || p.fontStyle === 'mono'
                ? p.fontStyle
                : 'sans',
            pageType: p.pageType === 'database' ? 'database' : 'doc',
            plainText:
              typeof p.plainText === 'string'
                ? p.plainText
                : contentDoc
                  ? extractPlainText(contentDoc)
                  : '',
            contentDoc: p.pageType === 'database' ? undefined : contentDoc,
            databaseConfig: p.pageType === 'database' ? p.databaseConfig : undefined,
            createdAt: now,
            updatedAt: now,
          };
        });

        const importedRows: DatabaseRowRecord[] = Array.isArray(parsed.rows)
          ? parsed.rows
              .filter((r) => typeof r.databaseId === 'string' && pageIdMap.has(r.databaseId))
              .map((r, idx) => ({
                id: generateId('row'),
                workspaceId: activeWorkspace.id,
                databaseId: pageIdMap.get(r.databaseId as string)!,
                ownerId: profile.uid,
                title: typeof r.title === 'string' ? r.title.slice(0, 200) : 'Untitled item',
                coverUrl: typeof r.coverUrl === 'string' ? r.coverUrl.slice(0, 1000) : '',
                values: r.values && typeof r.values === 'object' ? r.values : {},
                notes: typeof r.notes === 'string' ? r.notes : '',
                sortOrder: typeof r.sortOrder === 'number' ? r.sortOrder : (idx + 1) * 100,
                createdAt: now,
                updatedAt: now,
              }))
          : [];

        setPages((prev) => [...prev, ...importedPages]);
        if (importedRows.length > 0) {
          setRows((prev) => [...prev, ...importedRows]);
        }
        if (authMode === 'firebase') {
          for (const page of importedPages) {
            void createPageDoc(page).catch(() => setSaveStatus('error'));
          }
          for (const row of importedRows) {
            void createRowDoc(row).catch(() => setSaveStatus('error'));
          }
        }
        notify(
          `Imported ${importedPages.length} page${importedPages.length === 1 ? '' : 's'} and ${importedRows.length} database item${importedRows.length === 1 ? '' : 's'}`,
          'success',
        );
        return { pagesAdded: importedPages.length, rowsAdded: importedRows.length };
      } catch {
        notify('Could not parse JSON backup file.', 'error');
        return null;
      }
    },
    [activeWorkspace, authMode, notify, profile],
  );

  const resetDemoData = useCallback(() => {
    if (authMode !== 'demo') return;
    localStorage.removeItem(DEMO_STORAGE_KEY);
    enterDemoMode();
    notify('Local preview reset to starter pages', 'success');
  }, [authMode, enterDemoMode, notify]);

  const value: WorkspaceContextValue = {
    authMode,
    profile,
    workspaces,
    activeWorkspace,
    pages,
    activePages,
    archivedPages,
    rows,
    comments,
    activity,
    route,
    activePage,
    recentPageIds,
    saveStatus,
    theme,
    resolvedTheme,
    searchOpen,
    settingsOpen,
    settingsTab,
    commentsOpen,
    sidebarOpen,
    mobileDrawerOpen,
    sidebarWidth,
    isSigningIn,
    setRoute,
    openPage,
    setSearchOpen,
    openSettings,
    closeSettings,
    setCommentsOpen,
    setSidebarOpen,
    setMobileDrawerOpen,
    setSidebarWidth,
    signInGoogle,
    enterDemoMode,
    signOut,
    setTheme,
    updateProfile,
    renameWorkspace,
    createWorkspace,
    switchWorkspace,
    createPage,
    updatePage,
    duplicatePage,
    archivePage,
    restorePage,
    deletePagePermanently,
    movePage,
    createRow,
    updateRow,
    duplicateRow,
    deleteRow,
    addComment,
    toggleCommentResolved,
    deleteComment,
    markActivityRead,
    markAllActivityRead,
    notify,
    importWorkspaceJson,
    resetDemoData,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
