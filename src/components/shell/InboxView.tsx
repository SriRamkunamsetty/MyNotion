import { useMemo, useState } from 'react';
import { CheckCheck, Inbox } from 'lucide-react';
import { formatRelativeTime } from '../../lib/editorText';
import { useWorkspace } from '../../stores/WorkspaceContext';

export function InboxView() {
  const { activity, markActivityRead, markAllActivityRead, openPage } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(() => {
    const sorted = [...activity].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return filter === 'unread' ? sorted.filter((a) => !a.read) : sorted;
  }, [activity, filter]);

  const unreadCount = activity.filter((a) => !a.read).length;

  return (
    <div className="max-w-[760px] mx-auto px-6 md:px-10 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight">Inbox</h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Comments and updates across your workspace
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 p-0.5 rounded bg-[var(--bg-hover)]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 text-[12.5px] font-medium rounded transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-2.5 py-1 text-[12.5px] font-medium rounded transition-colors cursor-pointer ${
                filter === 'unread'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllActivityRead}
              className="flex items-center gap-1.5 px-2.5 py-1 text-[12.5px] font-medium rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap"
            >
              <CheckCheck size={14} />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-20 text-center">
          <Inbox size={28} className="mx-auto text-[var(--text-muted)] mb-3" />
          <div className="text-[15px] font-medium mb-1">You are all caught up</div>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {filter === 'unread'
              ? 'No unread updates right now.'
              : 'New comments and page activity will appear here.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)]">
          {items.map((item) => (
            <div
              key={item.id}
              className="py-3.5 flex items-start justify-between gap-4 hover:bg-[var(--bg-hover)] px-3 -mx-3 rounded transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  markActivityRead(item.id);
                  if (item.pageId) openPage(item.pageId);
                }}
                className="flex-1 text-left cursor-pointer min-w-0"
              >
                <div className="text-[13.5px]">
                  <span className="font-medium">{item.actorName}</span>{' '}
                  <span className="text-[var(--text-secondary)]">{item.message}</span>
                </div>
                <div className="text-[12px] text-[var(--text-muted)] mt-1">
                  {item.pageTitle} · {formatRelativeTime(item.createdAt)}
                  {!item.read && ' · Unread'}
                </div>
              </button>
              {!item.read && (
                <button
                  type="button"
                  onClick={() => markActivityRead(item.id)}
                  className="text-[12px] text-[var(--accent-blue)] hover:underline shrink-0 cursor-pointer"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
