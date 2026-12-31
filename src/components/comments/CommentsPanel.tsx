import { useMemo, useState } from 'react';
import { Check, MessageSquare, Trash2, X } from 'lucide-react';
import { formatRelativeTime } from '../../lib/editorText';
import { useWorkspace } from '../../stores/WorkspaceContext';

interface CommentsPanelProps {
  pageId: string;
}

export function CommentsPanel({ pageId }: CommentsPanelProps) {
  const {
    comments,
    commentsOpen,
    setCommentsOpen,
    addComment,
    toggleCommentResolved,
    deleteComment,
    profile,
  } = useWorkspace();

  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');

  const pageComments = useMemo(
    () =>
      comments
        .filter((c) => c.pageId === pageId && (filter === 'resolved' ? c.resolved : !c.resolved))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [comments, pageId, filter],
  );

  if (!commentsOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    addComment(pageId, draft.trim());
    setDraft('');
    setFilter('open');
  };

  return (
    <aside
      aria-label="Page comments"
      className="w-full sm:w-[320px] shrink-0 h-full border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex flex-col z-20"
    >
      <div className="h-[44px] px-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <MessageSquare size={14} />
          Comments
        </div>
        <button
          type="button"
          onClick={() => setCommentsOpen(false)}
          aria-label="Close comments"
          className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="p-3 border-b border-[var(--border-hairline)]">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          placeholder={`Comment as ${profile?.displayName || 'you'}…`}
          aria-label="Add comment"
          className="w-full p-2 text-[13px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)] resize-none"
        />
        <div className="flex justify-end mt-1.5">
          <button
            type="submit"
            disabled={!draft.trim()}
            className="px-3 py-1 text-[12px] font-medium rounded bg-[var(--accent-blue)] text-white disabled:opacity-40 hover:opacity-90 cursor-pointer"
          >
            Post
          </button>
        </div>
      </form>

      {/* Filter toggle */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-[var(--border-hairline)] text-[12px]">
        <button
          type="button"
          onClick={() => setFilter('open')}
          className={`px-2 py-0.5 rounded cursor-pointer ${
            filter === 'open'
              ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Open
        </button>
        <button
          type="button"
          onClick={() => setFilter('resolved')}
          className={`px-2 py-0.5 rounded cursor-pointer ${
            filter === 'resolved'
              ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Resolved
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {pageComments.length === 0 ? (
          <div className="py-12 text-center text-[12.5px] text-[var(--text-muted)]">
            {filter === 'open' ? 'No open comments on this page.' : 'No resolved comments yet.'}
          </div>
        ) : (
          pageComments.map((c) => (
            <div
              key={c.id}
              className="notion-card-surface p-3 text-[13px] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium truncate">{c.authorName}</span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleCommentResolved(c.id)}
                    aria-label={c.resolved ? 'Reopen comment' : 'Resolve comment'}
                    className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--accent-green)] cursor-pointer"
                  >
                    <Check size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteComment(c.id)}
                    aria-label="Delete comment"
                    className="p-1 rounded hover:bg-[var(--accent-red-soft)] text-[var(--text-muted)] hover:text-[var(--accent-red)] cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed break-words">
                {c.body}
              </p>
              <div className="text-[11px] text-[var(--text-muted)]">
                {formatRelativeTime(c.createdAt)}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
