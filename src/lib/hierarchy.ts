import type { PageRecord, PageSection } from '../types/workspace';

export interface PageTreeNode {
  page: PageRecord;
  children: PageTreeNode[];
  depth: number;
}

/**
 * Returns all descendant IDs of a given page (excluding the page itself).
 * Guards against malformed cycles using a visited set.
 */
export function getDescendantIds(pages: PageRecord[], pageId: string): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const p of pages) {
    if (!p.parentId) continue;
    const list = childrenByParent.get(p.parentId) ?? [];
    list.push(p.id);
    childrenByParent.set(p.parentId, list);
  }

  const visited = new Set<string>([pageId]);
  const result = new Set<string>();
  const stack = [...(childrenByParent.get(pageId) ?? [])];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    result.add(current);
    const next = childrenByParent.get(current);
    if (next) stack.push(...next);
  }

  return result;
}

/**
 * Checks whether moving `pageId` under `targetParentId` is allowed
 * (prevents self-parenting and circular nesting).
 */
export function canMovePage(
  pages: PageRecord[],
  pageId: string,
  targetParentId: string,
): boolean {
  if (!targetParentId) return true; // moving to root is always valid
  if (pageId === targetParentId) return false;
  const targetExists = pages.some((p) => p.id === targetParentId && !p.isArchived);
  if (!targetExists) return false;
  const descendants = getDescendantIds(pages, pageId);
  return !descendants.has(targetParentId);
}

/**
 * Builds the breadcrumb trail from root down to `pageId`.
 */
export function getBreadcrumbs(pages: PageRecord[], pageId: string): PageRecord[] {
  const byId = new Map<string, PageRecord>();
  for (const p of pages) byId.set(p.id, p);

  const trail: PageRecord[] = [];
  const visited = new Set<string>();
  let cursor = byId.get(pageId);

  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    trail.unshift(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }

  return trail;
}

/**
 * Builds a sorted tree for a given sidebar section (excluding archived pages).
 */
export function buildPageTree(pages: PageRecord[], section: PageSection): PageTreeNode[] {
  const active = pages.filter((p) => !p.isArchived && p.section === section);
  const activeIds = new Set(active.map((p) => p.id));
  const byParent = new Map<string, PageRecord[]>();

  for (const page of active) {
    // If parent is missing/archived/in another section, promote visually to root
    const effectiveParent = activeIds.has(page.parentId) ? page.parentId : '';
    const bucket = byParent.get(effectiveParent) ?? [];
    bucket.push(page);
    byParent.set(effectiveParent, bucket);
  }

  for (const bucket of byParent.values()) {
    bucket.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
  }

  const visited = new Set<string>();
  function visit(parentId: string, depth: number): PageTreeNode[] {
    const items = byParent.get(parentId) ?? [];
    const nodes: PageTreeNode[] = [];
    for (const page of items) {
      if (visited.has(page.id)) continue;
      visited.add(page.id);
      nodes.push({
        page,
        depth,
        children: visit(page.id, depth + 1),
      });
    }
    return nodes;
  }

  return visit('', 0);
}

/**
 * Computes a new sortOrder value placing a dragged page before `targetPageId`
 * among siblings under `newParentId`.
 */
export function computeReorderedSortOrders(
  pages: PageRecord[],
  movedPageId: string,
  targetParentId: string,
  targetSiblingId: string | null,
  position: 'before' | 'after' = 'before',
): Array<{ id: string; sortOrder: number }> {
  const siblings = pages
    .filter((p) => !p.isArchived && p.parentId === targetParentId && p.id !== movedPageId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));

  const movedPage = pages.find((p) => p.id === movedPageId);
  if (!movedPage) return [];

  if (!targetSiblingId) {
    siblings.push(movedPage);
  } else {
    const idx = siblings.findIndex((p) => p.id === targetSiblingId);
    if (idx === -1) {
      siblings.push(movedPage);
    } else {
      const insertAt = position === 'after' ? idx + 1 : idx;
      siblings.splice(insertAt, 0, movedPage);
    }
  }

  return siblings.map((p, index) => ({
    id: p.id,
    sortOrder: (index + 1) * 100,
  }));
}
