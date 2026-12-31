import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsUpDown,
  Copy,
  Database,
  FilePlus2,
  FileText,
  Home,
  Inbox,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
} from 'lucide-react';
import { buildPageTree, canMovePage, type PageTreeNode } from '../../lib/hierarchy';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type { PageRecord, PageSection } from '../../types/workspace';
import { ConfirmDialog } from '../shared/ConfirmDialog';

interface SidebarProps {
  onCloseMobile?: () => void;
}

export function Sidebar({ onCloseMobile }: SidebarProps) {
  const {
    workspaces,
    activeWorkspace,
    activePages,
    activity,
    route,
    sidebarWidth,
    setSidebarWidth,
    setSidebarOpen,
    setRoute,
    openPage,
    setSearchOpen,
    openSettings,
    createPage,
    updatePage,
    duplicatePage,
    archivePage,
    movePage,
    createWorkspace,
    switchWorkspace,
    profile,
    signOut,
  } = useWorkspace();

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(['page_welcome', 'page_spec']));
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [openMenuPageId, setOpenMenuPageId] = useState<string | null>(null);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PageRecord | null>(null);
  const [draggingPageId, setDraggingPageId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragPosition, setDragPosition] = useState<'before' | 'inside' | 'after'>('inside');
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());

  const resizingRef = useRef(false);

  const unreadCount = useMemo(() => activity.filter((a) => !a.read).length, [activity]);
  const favorites = useMemo(
    () =>
      activePages
        .filter((p) => p.isFavorite)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [activePages],
  );
  const privateTree = useMemo(() => buildPageTree(activePages, 'private'), [activePages]);
  const teamspaceTree = useMemo(() => buildPageTree(activePages, 'teamspace'), [activePages]);
  const sharedTree = useMemo(() => buildPageTree(activePages, 'shared'), [activePages]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    resizingRef.current = true;
    const startX = e.clientX;
    const startW = sidebarWidth;

    const onMove = (moveEvent: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.min(380, Math.max(208, startW + (moveEvent.clientX - startX)));
      setSidebarWidth(next);
    };

    const onUp = () => {
      resizingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startRename = (page: PageRecord) => {
    setOpenMenuPageId(null);
    setRenamingPageId(page.id);
    setRenameDraft(page.title);
  };

  const commitRename = () => {
    if (renamingPageId) {
      updatePage(renamingPageId, { title: renameDraft.trim() }, { immediate: true });
      setRenamingPageId(null);
    }
  };

  const handleDropOnPage = (targetPage: PageRecord, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const draggedId = e.dataTransfer.getData('text/notion-page-id') || draggingPageId;
    setDragOverId(null);
    setDraggingPageId(null);
    if (!draggedId || draggedId === targetPage.id) return;

    if (dragPosition === 'inside') {
      if (canMovePage(activePages, draggedId, targetPage.id)) {
        movePage(draggedId, targetPage.id, null, 'after', targetPage.section);
        setExpandedIds((prev) => new Set(prev).add(targetPage.id));
      }
    } else {
      movePage(draggedId, targetPage.parentId, targetPage.id, dragPosition, targetPage.section);
    }
  };

  const handleDropOnSectionRoot = (section: PageSection, e: React.DragEvent) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('text/notion-page-id') || draggingPageId;
    setDragOverId(null);
    setDraggingPageId(null);
    if (!draggedId) return;
    movePage(draggedId, '', null, 'after', section);
  };

  const renderTreeNodes = (nodes: PageTreeNode[]) => {
    return nodes.map((node) => {
      const { page, children, depth } = node;
      const isSelected = route.kind === 'page' && route.pageId === page.id;
      const isExpanded = expandedIds.has(page.id);
      const isMenuOpen = openMenuPageId === page.id;
      const isRenaming = renamingPageId === page.id;
      const isDragOver = dragOverId === page.id;

      return (
        <div key={page.id} className="relative">
          <div
            draggable={!isRenaming}
            onDragStart={(e) => {
              setDraggingPageId(page.id);
              e.dataTransfer.setData('text/notion-page-id', page.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragEnd={() => {
              setDraggingPageId(null);
              setDragOverId(null);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const y = e.clientY - rect.top;
              if (y < rect.height * 0.25) setDragPosition('before');
              else if (y > rect.height * 0.75) setDragPosition('after');
              else setDragPosition('inside');
              setDragOverId(page.id);
            }}
            onDragLeave={() => {
              if (dragOverId === page.id) setDragOverId(null);
            }}
            onDrop={(e) => handleDropOnPage(page, e)}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group relative flex items-center gap-1 pr-1.5 py-[5px] rounded-[5px] text-[13.5px] transition-colors cursor-pointer select-none ${
              isSelected
                ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            } ${
              isDragOver && dragPosition === 'inside'
                ? 'ring-1 ring-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                : ''
            }`}
          >
            {isDragOver && dragPosition === 'before' && (
              <div className="absolute left-2 right-2 top-0 h-[2px] bg-[var(--accent-blue)] rounded" />
            )}
            {isDragOver && dragPosition === 'after' && (
              <div className="absolute left-2 right-2 bottom-0 h-[2px] bg-[var(--accent-blue)] rounded" />
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(page.id);
              }}
              aria-label={isExpanded ? `Collapse ${page.title || 'Untitled'}` : `Expand ${page.title || 'Untitled'}`}
              aria-expanded={isExpanded}
              className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] shrink-0 cursor-pointer"
            >
              {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>

            {isRenaming ? (
              <input
                type="text"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') setRenamingPageId(null);
                }}
                aria-label="Rename page"
                className="flex-1 min-w-0 px-1 py-0.5 text-[13px] rounded bg-[var(--bg-input)] border border-[var(--accent-blue)] outline-none text-[var(--text-primary)]"
              />
            ) : (
              <button
                type="button"
                onClick={() => openPage(page.id)}
                className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate cursor-pointer"
              >
                <span className="shrink-0 text-[14px] leading-none">
                  {page.icon ? (
                    page.icon
                  ) : page.pageType === 'database' ? (
                    <Database size={14} className="text-[var(--text-muted)]" />
                  ) : (
                    <FileText size={14} className="text-[var(--text-muted)]" />
                  )}
                </span>
                <span className="truncate">{page.title || 'Untitled'}</span>
              </button>
            )}

            {!isRenaming && (
              <div className="hidden group-hover:flex group-focus-within:flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuPageId(isMenuOpen ? null : page.id);
                  }}
                  aria-label={`Actions for ${page.title || 'Untitled'}`}
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
                >
                  <MoreHorizontal size={13} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    createPage({ parentId: page.id, section: page.section });
                    setExpandedIds((prev) => new Set(prev).add(page.id));
                  }}
                  aria-label={`Add subpage inside ${page.title || 'Untitled'}`}
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
                >
                  <Plus size={13} />
                </button>
              </div>
            )}
          </div>

          {isMenuOpen && (
            <div
              className="notion-menu-surface absolute right-1 top-full z-40 mt-0.5 w-48 py-1 border border-[var(--border-hairline)] text-[13px]"
              onMouseLeave={() => setOpenMenuPageId(null)}
            >
              <button
                type="button"
                onClick={() => {
                  updatePage(page.id, { isFavorite: !page.isFavorite }, { immediate: true });
                  setOpenMenuPageId(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <Star size={14} className={page.isFavorite ? 'fill-amber-500 text-amber-500' : 'text-[var(--text-muted)]'} />
                {page.isFavorite ? 'Remove favorite' : 'Add to favorites'}
              </button>
              <button
                type="button"
                onClick={() => startRename(page)}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <FileText size={14} className="text-[var(--text-muted)]" />
                Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  createPage({ parentId: page.id, section: page.section });
                  setExpandedIds((prev) => new Set(prev).add(page.id));
                  setOpenMenuPageId(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <FilePlus2 size={14} className="text-[var(--text-muted)]" />
                Add subpage
              </button>
              <button
                type="button"
                onClick={() => {
                  duplicatePage(page.id);
                  setOpenMenuPageId(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <Copy size={14} className="text-[var(--text-muted)]" />
                Duplicate
              </button>
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                onClick={() => {
                  setOpenMenuPageId(null);
                  setDeleteTarget(page);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--accent-red-soft)] text-[var(--accent-red)] text-left cursor-pointer"
              >
                <Trash2 size={14} />
                Move to Trash
              </button>
            </div>
          )}

          {isExpanded && (
            <div>
              {children.length > 0 ? (
                renderTreeNodes(children)
              ) : (
                <div
                  style={{ paddingLeft: `${30 + depth * 14}px` }}
                  className="py-1 text-[12px] text-[var(--text-muted)] select-none"
                >
                  No pages inside
                </div>
              )}
            </div>
          )}
        </div>
      );
    });
  };

  const renderSection = (key: PageSection, label: string, tree: PageTreeNode[]) => {
    const isCollapsed = collapsedSections.has(key);
    return (
      <div
        className="mt-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => handleDropOnSectionRoot(key, e)}
      >
        <div className="group flex items-center justify-between px-2.5 py-1 text-[11.5px] font-semibold text-[var(--text-muted)]">
          <button
            type="button"
            onClick={() => toggleSection(key)}
            className="flex items-center gap-1 hover:text-[var(--text-secondary)] cursor-pointer"
          >
            {label}
          </button>
          <button
            type="button"
            onClick={() => createPage({ section: key })}
            aria-label={`New page in ${label}`}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
          >
            <Plus size={13} />
          </button>
        </div>
        {!isCollapsed && (
          <div className="space-y-[1px]">
            {tree.length > 0 ? (
              renderTreeNodes(tree)
            ) : (
              <button
                type="button"
                onClick={() => createPage({ section: key })}
                className="w-full px-3 py-1 text-left text-[12px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] cursor-pointer"
              >
                + Add a page
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="Workspace sidebar"
      style={{ width: onCloseMobile ? '100%' : `${sidebarWidth}px` }}
      className="relative h-full shrink-0 flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-hairline)] text-[var(--text-primary)] select-none"
    >
      {/* Workspace switcher header */}
      <div className="relative flex items-center justify-between px-2.5 h-[44px] shrink-0">
        <button
          type="button"
          onClick={() => setWsMenuOpen((prev) => !prev)}
          className="flex items-center gap-2 px-1.5 py-1 rounded-[5px] hover:bg-[var(--bg-hover)] transition-colors min-w-0 flex-1 text-left cursor-pointer"
          aria-expanded={wsMenuOpen}
        >
          <span className="w-5 h-5 rounded-[4px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-[11px] font-bold flex items-center justify-center shrink-0">
            {activeWorkspace?.icon || 'N'}
          </span>
          <span className="text-[13.5px] font-semibold truncate">
            {activeWorkspace?.name || 'Workspace'}
          </span>
          <ChevronsUpDown size={13} className="text-[var(--text-muted)] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => (onCloseMobile ? onCloseMobile() : setSidebarOpen(false))}
          aria-label="Collapse sidebar"
          className="p-1.5 rounded-[5px] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0 cursor-pointer"
        >
          <ChevronsLeft size={16} />
        </button>

        {wsMenuOpen && (
          <div
            className="notion-menu-surface absolute left-2 top-[44px] z-50 w-64 p-2 border border-[var(--border-hairline)]"
            onMouseLeave={() => setWsMenuOpen(false)}
          >
            <div className="px-2 py-1 text-[11.5px] text-[var(--text-muted)] truncate">
              {profile?.email || 'Local preview'}
            </div>
            <div className="my-1 space-y-0.5">
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    switchWorkspace(ws.id);
                    setWsMenuOpen(false);
                  }}
                  className={`w-full px-2 py-1.5 rounded flex items-center gap-2 text-[13px] text-left cursor-pointer ${
                    ws.id === activeWorkspace?.id
                      ? 'bg-[var(--bg-active)] font-medium'
                      : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="w-5 h-5 rounded-[4px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-[11px] font-bold flex items-center justify-center shrink-0">
                    {ws.icon}
                  </span>
                  <span className="truncate">{ws.name}</span>
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newWsName.trim()) return;
                createWorkspace(newWsName.trim(), newWsName.trim().slice(0, 1).toUpperCase());
                setNewWsName('');
                setWsMenuOpen(false);
              }}
              className="mt-2 pt-2 border-t border-[var(--border-hairline)] flex gap-1.5"
            >
              <input
                type="text"
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                placeholder="New workspace…"
                aria-label="New workspace name"
                className="flex-1 min-w-0 px-2 py-1 text-[12px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-[12px] font-medium rounded bg-[var(--accent-blue)] text-white hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                Create
              </button>
            </form>
            <div className="mt-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => {
                  setWsMenuOpen(false);
                  void signOut();
                }}
                className="w-full px-2 py-1.5 rounded text-left text-[12.5px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Log out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Primary utility navigation */}
      <nav aria-label="Workspace utilities" className="px-2 space-y-[1px] shrink-0">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="w-full flex items-center gap-2.5 px-2 py-[5px] rounded-[5px] text-[13.5px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Search size={15} className="text-[var(--text-muted)] shrink-0" />
          <span className="flex-1 text-left truncate">Search</span>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">⌘K</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRoute({ kind: 'home' });
            onCloseMobile?.();
          }}
          className={`w-full flex items-center gap-2.5 px-2 py-[5px] rounded-[5px] text-[13.5px] transition-colors cursor-pointer ${
            route.kind === 'home'
              ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Home size={15} className="text-[var(--text-muted)] shrink-0" />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRoute({ kind: 'inbox' });
            onCloseMobile?.();
          }}
          className={`w-full flex items-center gap-2.5 px-2 py-[5px] rounded-[5px] text-[13.5px] transition-colors cursor-pointer ${
            route.kind === 'inbox'
              ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Inbox size={15} className="text-[var(--text-muted)] shrink-0" />
          <span className="flex-1 text-left">Inbox</span>
          {unreadCount > 0 && (
            <span className="text-[11px] font-medium tabular-nums text-[var(--accent-blue)]">
              {unreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            openSettings('account');
            onCloseMobile?.();
          }}
          className="w-full flex items-center gap-2.5 px-2 py-[5px] rounded-[5px] text-[13.5px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Settings size={15} className="text-[var(--text-muted)] shrink-0" />
          <span>Settings</span>
        </button>
      </nav>

      {/* Scrollable page hierarchy */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {favorites.length > 0 && (
          <div className="mt-4">
            <div className="px-2.5 py-1 text-[11.5px] font-semibold text-[var(--text-muted)]">
              Favorites
            </div>
            <div className="space-y-[1px]">
              {favorites.map((page) => {
                const isSelected = route.kind === 'page' && route.pageId === page.id;
                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => openPage(page.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-[5px] rounded-[5px] text-[13.5px] text-left truncate transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="text-[14px] leading-none shrink-0">{page.icon || '📄'}</span>
                    <span className="truncate">{page.title || 'Untitled'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {renderSection('private', 'Private', privateTree)}
        {renderSection('teamspace', 'Teamspace', teamspaceTree)}
        {renderSection('shared', 'Shared', sharedTree)}

        {/* Quick creation actions */}
        <div className="mt-5 pt-3 border-t border-[var(--border-hairline)] space-y-0.5">
          <button
            type="button"
            onClick={() => createPage({ pageType: 'doc', section: 'private' })}
            className="w-full flex items-center gap-2 px-2.5 py-[5px] rounded-[5px] text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Plus size={14} className="text-[var(--text-muted)]" />
            <span>New page</span>
          </button>
          <button
            type="button"
            onClick={() => createPage({ pageType: 'database', title: 'Untitled Database', section: 'private' })}
            className="w-full flex items-center gap-2 px-2.5 py-[5px] rounded-[5px] text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Database size={14} className="text-[var(--text-muted)]" />
            <span>New database</span>
          </button>
          <button
            type="button"
            onClick={() => openSettings('trash')}
            className="w-full flex items-center gap-2 px-2.5 py-[5px] rounded-[5px] text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Trash2 size={14} className="text-[var(--text-muted)]" />
            <span>Trash</span>
          </button>
        </div>
      </div>

      {/* Drag resize handle (desktop) */}
      {!onCloseMobile && (
        <div
          onMouseDown={startResize}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          className="absolute top-0 right-0 bottom-0 w-1 cursor-col-resize hover:bg-[var(--accent-blue)]/40 transition-colors"
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Move page to Trash?"
        description={`"${deleteTarget?.title || 'Untitled'}" and any nested subpages will be moved to Trash. You can restore them anytime from Settings → Trash.`}
        confirmLabel="Move to Trash"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) archivePage(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </aside>
  );
}
