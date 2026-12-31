import { Clock, Database, FilePlus2, FileText, NotebookPen } from 'lucide-react';
import { formatRelativeTime } from '../../lib/editorText';
import { useWorkspace } from '../../stores/WorkspaceContext';

export function HomeView() {
  const { profile, activePages, recentPageIds, openPage, createPage } = useWorkspace();

  const recentPages = (() => {
    const map = new Map(activePages.map((p) => [p.id, p]));
    const ordered = recentPageIds
      .map((id) => map.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const remaining = activePages
      .filter((p) => !recentPageIds.includes(p.id))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return [...ordered, ...remaining].slice(0, 6);
  })();

  const firstName = profile?.displayName.split(' ')[0] || 'there';

  return (
    <div className="max-w-[920px] mx-auto px-6 md:px-12 py-12 md:py-16">
      <div className="mb-10">
        <p className="text-[13px] text-[var(--text-muted)] mb-1">Home</p>
        <h1 className="text-[30px] font-bold tracking-tight">Welcome back, {firstName}</h1>
      </div>

      {/* Recently visited */}
      <section className="mb-12">
        <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-secondary)] mb-4">
          <Clock size={14} className="text-[var(--text-muted)]" />
          <span>Recently visited</span>
        </div>

        {recentPages.length === 0 ? (
          <div className="border border-[var(--border-hairline)] rounded-md p-8 text-center">
            <p className="text-[14px] text-[var(--text-secondary)] mb-3">
              No pages yet. Create your first document or database to get started.
            </p>
            <button
              type="button"
              onClick={() => createPage({ pageType: 'doc' })}
              className="px-4 py-2 text-[13px] font-medium rounded bg-[var(--accent-blue)] text-white hover:opacity-90 cursor-pointer"
            >
              Create first page
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentPages.map((page) => (
              <button
                key={page.id}
                type="button"
                onClick={() => openPage(page.id)}
                className="group text-left border border-[var(--border-hairline)] rounded-lg overflow-hidden bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <div className="h-[52px] w-full bg-[var(--bg-elevated)] overflow-hidden">
                  {page.coverUrl && !page.coverUrl.startsWith('css:') ? (
                    <img
                      src={page.coverUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : page.coverUrl.startsWith('css:') ? (
                    <div
                      className="w-full h-full"
                      style={{ background: page.coverUrl.slice(4) }}
                    />
                  ) : null}
                </div>
                <div className="p-3.5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[16px] leading-none">{page.icon || '📄'}</span>
                    <span className="text-[14px] font-medium truncate">
                      {page.title || 'Untitled'}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    {page.pageType === 'database' ? 'Database' : 'Page'} · {formatRelativeTime(page.updatedAt)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Quick actions */}
      <section>
        <div className="text-[12.5px] font-medium text-[var(--text-secondary)] mb-3">
          Start something new
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => createPage({ pageType: 'doc', title: '' })}
            className="flex items-start gap-3 p-4 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-left transition-colors cursor-pointer"
          >
            <FilePlus2 size={18} className="text-[var(--text-secondary)] mt-0.5 shrink-0" />
            <div>
              <div className="text-[13.5px] font-medium">Blank page</div>
              <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                Start writing with blocks
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              createPage({
                pageType: 'database',
                title: 'Task Tracker',
                icon: '📊',
              })
            }
            className="flex items-start gap-3 p-4 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-left transition-colors cursor-pointer"
          >
            <Database size={18} className="text-[var(--text-secondary)] mt-0.5 shrink-0" />
            <div>
              <div className="text-[13.5px] font-medium">Database</div>
              <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                Table, board, calendar &amp; gallery
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              createPage({
                pageType: 'doc',
                title: 'Meeting Notes',
                icon: '🗒️',
                contentDoc: {
                  type: 'doc',
                  content: [
                    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Agenda' }] },
                    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Key updates' }] }] }] },
                    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Action items' }] },
                    { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Follow up with team' }] }] }] },
                  ],
                },
              })
            }
            className="flex items-start gap-3 p-4 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-left transition-colors cursor-pointer"
          >
            <NotebookPen size={18} className="text-[var(--text-secondary)] mt-0.5 shrink-0" />
            <div>
              <div className="text-[13.5px] font-medium">Meeting notes</div>
              <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                Structured agenda &amp; checklist
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Quiet link index */}
      {activePages.length > 0 && (
        <section className="mt-12 pt-8 border-t border-[var(--border-hairline)]">
          <div className="text-[12.5px] font-medium text-[var(--text-secondary)] mb-2">
            All pages ({activePages.length})
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {activePages.slice(0, 12).map((page) => (
              <button
                key={page.id}
                type="button"
                onClick={() => openPage(page.id)}
                className="w-full py-2 flex items-center justify-between gap-4 hover:bg-[var(--bg-hover)] px-2 -mx-2 rounded text-left cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0 text-[13.5px]">
                  <span className="shrink-0">{page.icon || <FileText size={14} />}</span>
                  <span className="truncate">{page.title || 'Untitled'}</span>
                </span>
                <span className="text-[12px] text-[var(--text-muted)] capitalize shrink-0">
                  {page.section} · {formatRelativeTime(page.updatedAt)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
