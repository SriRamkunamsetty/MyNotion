import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Lock,
  Menu,
  MessageSquare,
  MoreHorizontal,
  PanelLeft,
  Share2,
  Star,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { markdownToProseMirror, proseMirrorToMarkdown } from '../../lib/csvAndMarkdown';
import { extractPlainText } from '../../lib/editorText';
import { getBreadcrumbs } from '../../lib/hierarchy';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type { FontStyle } from '../../types/workspace';
import { ConfirmDialog } from '../shared/ConfirmDialog';

export function TopBar() {
  const {
    pages,
    activePage,
    route,
    saveStatus,
    sidebarOpen,
    commentsOpen,
    comments,
    setSidebarOpen,
    setMobileDrawerOpen,
    setCommentsOpen,
    openPage,
    createPage,
    updatePage,
    duplicatePage,
    archivePage,
    notify,
  } = useWorkspace();

  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shareAccess, setShareAccess] = useState<'private' | 'workspace'>('private');

  const breadcrumbs = useMemo(() => {
    if (!activePage) return [];
    return getBreadcrumbs(pages, activePage.id);
  }, [activePage, pages]);

  const pageCommentCount = useMemo(() => {
    if (!activePage) return 0;
    return comments.filter((c) => c.pageId === activePage.id && !c.resolved).length;
  }, [activePage, comments]);

  const handleExportMarkdown = () => {
    if (!activePage) return;
    const md = proseMirrorToMarkdown(activePage.title || 'Untitled', activePage.contentDoc);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activePage.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
    notify('Exported page as Markdown', 'success');
  };

  const handleImportMarkdown = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? '');
      const titleMatch = raw.match(/^#\s+(.+)\s*$/m);
      const bodyMd = titleMatch ? raw.replace(titleMatch[0], '').trimStart() : raw;
      const doc = markdownToProseMirror(bodyMd);
      const title = titleMatch ? titleMatch[1].trim() : file.name.replace(/\.md$/i, '');
      const created = createPage({
        title,
        icon: '📝',
        section: activePage?.section ?? 'private',
        parentId: activePage?.parentId ?? '',
        contentDoc: doc,
      });
      if (created) {
        updatePage(created.id, { plainText: extractPlainText(doc) }, { immediate: true });
        openPage(created.id);
        notify(`Imported "${title}"`, 'success');
      }
      setMenuOpen(false);
    };
    reader.readAsText(file);
  };

  return (
    <header className="h-[44px] px-3 md:px-4 flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] shrink-0 z-20">
      {/* Left: drawer/sidebar toggle + breadcrumbs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="md:hidden p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer shrink-0"
        >
          <Menu size={17} />
        </button>

        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Expand sidebar"
            className="hidden md:flex p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer shrink-0"
          >
            <PanelLeft size={17} />
          </button>
        )}

        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[13.5px] min-w-0 overflow-hidden">
          {route.kind === 'home' && <span className="font-medium truncate">Home</span>}
          {route.kind === 'inbox' && <span className="font-medium truncate">Inbox</span>}
          {route.kind === 'page' &&
            breadcrumbs.map((crumb, idx) => (
              <div key={crumb.id} className="flex items-center gap-1 min-w-0">
                {idx > 0 && <span className="text-[var(--text-muted)] shrink-0">/</span>}
                <button
                  type="button"
                  onClick={() => openPage(crumb.id)}
                  className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] truncate max-w-[180px] cursor-pointer ${
                    idx === breadcrumbs.length - 1
                      ? 'text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {crumb.icon && <span className="text-[13px] shrink-0">{crumb.icon}</span>}
                  <span className="truncate">{crumb.title || 'Untitled'}</span>
                </button>
              </div>
            ))}
        </nav>
      </div>

      {/* Right: page actions */}
      {activePage && (
        <div className="relative flex items-center gap-1 shrink-0">
          <span
            className="hidden sm:inline text-[12px] text-[var(--text-muted)] mr-2 whitespace-nowrap"
            aria-live="polite"
          >
            {saveStatus === 'saving'
              ? 'Saving…'
              : saveStatus === 'error'
                ? 'Save failed'
                : 'Saved'}
          </span>

          {/* Share button & popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShareOpen((p) => !p);
                setMenuOpen(false);
              }}
              className="px-2 py-1 text-[13px] font-medium rounded hover:bg-[var(--bg-hover)] text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Share2 size={14} className="text-[var(--text-secondary)]" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {shareOpen && (
              <div
                className="notion-menu-surface absolute right-0 top-full mt-1.5 w-72 p-4 z-50 border border-[var(--border-hairline)]"
                onMouseLeave={() => setShareOpen(false)}
              >
                <div className="text-[13px] font-semibold mb-1">Share this page</div>
                <p className="text-[12px] text-[var(--text-secondary)] mb-3">
                  Control who can view or edit &ldquo;{activePage.title || 'Untitled'}&rdquo;.
                </p>
                <label className="block text-[11.5px] text-[var(--text-muted)] mb-1">
                  General access
                </label>
                <select
                  value={shareAccess}
                  onChange={(e) => setShareAccess(e.target.value as 'private' | 'workspace')}
                  className="w-full mb-3 px-2.5 py-1.5 text-[13px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] text-[var(--text-primary)]"
                >
                  <option value="private">Only invited people</option>
                  <option value="workspace">Everyone in workspace</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}${window.location.pathname}#/page/${encodeURIComponent(activePage.id)}`;
                    navigator.clipboard?.writeText(url).catch(() => {});
                    notify('Page link copied', 'success');
                    setShareOpen(false);
                  }}
                  className="w-full py-1.5 text-[13px] font-medium rounded bg-[var(--accent-blue)] text-white hover:opacity-90 cursor-pointer"
                >
                  Copy link
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCommentsOpen(!commentsOpen)}
            aria-label="Toggle comments panel"
            aria-expanded={commentsOpen}
            className={`px-2 py-1 rounded hover:bg-[var(--bg-hover)] flex items-center gap-1 text-[13px] cursor-pointer ${
              commentsOpen ? 'bg-[var(--bg-active)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <MessageSquare size={15} />
            {pageCommentCount > 0 && (
              <span className="text-[11.5px] tabular-nums">{pageCommentCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => updatePage(activePage.id, { isFavorite: !activePage.isFavorite }, { immediate: true })}
            aria-label={activePage.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <Star
              size={15}
              className={activePage.isFavorite ? 'fill-amber-500 text-amber-500' : ''}
            />
          </button>

          {/* Page settings menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((p) => !p);
                setShareOpen(false);
              }}
              aria-label="Page settings menu"
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <MoreHorizontal size={16} />
            </button>

            {menuOpen && (
              <div
                className="notion-menu-surface absolute right-0 top-full mt-1.5 w-60 p-2 z-50 border border-[var(--border-hairline)] text-[13px]"
                onMouseLeave={() => setMenuOpen(false)}
              >
                <div className="px-2 py-1 text-[11.5px] text-[var(--text-muted)]">Style</div>
                <div className="grid grid-cols-3 gap-1 mb-2 px-1">
                  {(['sans', 'serif', 'mono'] as FontStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => updatePage(activePage.id, { fontStyle: style }, { immediate: true })}
                      className={`py-2 rounded text-center border transition-colors cursor-pointer ${
                        activePage.fontStyle === style
                          ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                          : 'border-transparent hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div
                        className="text-[15px] font-semibold leading-none mb-0.5"
                        style={{
                          fontFamily:
                            style === 'serif'
                              ? 'var(--font-serif)'
                              : style === 'mono'
                                ? 'var(--font-mono)'
                                : 'var(--font-ui)',
                        }}
                      >
                        Ag
                      </div>
                      <div className="text-[11px] capitalize">{style === 'sans' ? 'Default' : style}</div>
                    </button>
                  ))}
                </div>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <label className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer">
                  <span>Small text</span>
                  <input
                    type="checkbox"
                    checked={activePage.smallText}
                    onChange={(e) =>
                      updatePage(activePage.id, { smallText: e.target.checked }, { immediate: true })
                    }
                  />
                </label>

                <label className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer">
                  <span>Full width</span>
                  <input
                    type="checkbox"
                    checked={activePage.fullWidth}
                    onChange={(e) =>
                      updatePage(activePage.id, { fullWidth: e.target.checked }, { immediate: true })
                    }
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    updatePage(activePage.id, { isLocked: !activePage.isLocked }, { immediate: true });
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--bg-hover)] text-left cursor-pointer"
                >
                  {activePage.isLocked ? <Unlock size={14} /> : <Lock size={14} />}
                  {activePage.isLocked ? 'Unlock page' : 'Lock page'}
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <button
                  type="button"
                  onClick={() => {
                    duplicatePage(activePage.id);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--bg-hover)] text-left cursor-pointer"
                >
                  <Copy size={14} className="text-[var(--text-muted)]" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--bg-hover)] text-left cursor-pointer"
                >
                  <Download size={14} className="text-[var(--text-muted)]" />
                  Export Markdown
                </button>
                <label className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--bg-hover)] text-left cursor-pointer">
                  <Upload size={14} className="text-[var(--text-muted)]" />
                  <span>Import Markdown</span>
                  <input
                    type="file"
                    accept=".md,.markdown,.txt"
                    onChange={handleImportMarkdown}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmDelete(true);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--accent-red-soft)] text-[var(--accent-red)] text-left cursor-pointer"
                >
                  <Trash2 size={14} />
                  Move to Trash
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Move page to Trash?"
        description={`"${activePage?.title || 'Untitled'}" and any nested subpages will be moved to Trash.`}
        confirmLabel="Move to Trash"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (activePage) archivePage(activePage.id);
          setConfirmDelete(false);
        }}
      />
    </header>
  );
}
