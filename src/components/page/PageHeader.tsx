import { useEffect, useRef, useState } from 'react';
import { ImageIcon, Lock, MessageSquare, Smile, Trash2 } from 'lucide-react';
import { COVER_PRESETS, EMOJI_GROUPS, isValidSafeUrl } from '../../constants/assets';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type { PageRecord } from '../../types/workspace';

interface PageHeaderProps {
  page: PageRecord;
}

export function PageHeader({ page }: PageHeaderProps) {
  const { updatePage, setCommentsOpen } = useWorkspace();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [customCoverUrl, setCustomCoverUrl] = useState('');
  const [repositioning, setRepositioning] = useState(false);
  const [coverError, setCoverError] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCoverError(false);
  }, [page.coverUrl]);

  const hasCover = Boolean(page.coverUrl);
  const isCssCover = page.coverUrl.startsWith('css:');

  const applyCustomCover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidSafeUrl(customCoverUrl.trim())) return;
    updatePage(page.id, { coverUrl: customCoverUrl.trim(), coverPosition: 50 }, { immediate: true });
    setCustomCoverUrl('');
    setCoverOpen(false);
  };

  return (
    <div className="relative">
      {/* Cover banner */}
      {hasCover && (
        <div className="group relative w-full h-[180px] sm:h-[220px] overflow-hidden bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)]">
          {isCssCover || coverError ? (
            <div
              className="w-full h-full"
              style={{
                background: isCssCover
                  ? page.coverUrl.slice(4)
                  : 'linear-gradient(135deg, var(--bg-elevated) 0%, var(--bg-callout) 100%)',
              }}
            />
          ) : (
            <img
              src={page.coverUrl}
              alt={`${page.title || 'Page'} cover`}
              referrerPolicy="no-referrer"
              onError={() => setCoverError(true)}
              style={{ objectPosition: `center ${page.coverPosition}%` }}
              className="w-full h-full object-cover select-none"
            />
          )}

          {!page.isLocked && (
            <div className="absolute right-4 bottom-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => setCoverOpen((p) => !p)}
                className="px-2.5 py-1 text-[12px] font-medium rounded bg-[var(--bg-surface)]/95 text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                Change cover
              </button>
              <button
                type="button"
                onClick={() => setRepositioning((p) => !p)}
                className="px-2.5 py-1 text-[12px] font-medium rounded bg-[var(--bg-surface)]/95 text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                {repositioning ? 'Done' : 'Reposition'}
              </button>
            </div>
          )}

          {repositioning && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-3 notion-menu-surface px-3 py-1.5 flex items-center gap-3 text-[12px] border border-[var(--border-hairline)]">
              <span className="text-[var(--text-secondary)]">Vertical focus</span>
              <input
                type="range"
                min={0}
                max={100}
                value={page.coverPosition}
                onChange={(e) =>
                  updatePage(page.id, { coverPosition: Number(e.target.value) })
                }
                aria-label="Cover image vertical position"
                className="w-32"
              />
            </div>
          )}
        </div>
      )}

      {/* Cover gallery popover */}
      {coverOpen && (
        <div
          className="notion-menu-surface absolute right-6 top-[188px] sm:top-[228px] z-40 w-[340px] max-w-[calc(100vw-2rem)] p-3 border border-[var(--border-hairline)]"
          onMouseLeave={() => setCoverOpen(false)}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-semibold">Gallery</span>
            <button
              type="button"
              onClick={() => {
                updatePage(page.id, { coverUrl: '' }, { immediate: true });
                setCoverOpen(false);
              }}
              className="flex items-center gap-1 text-[12px] text-[var(--text-muted)] hover:text-[var(--accent-red)] cursor-pointer"
            >
              <Trash2 size={12} />
              Remove
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-3">
            {COVER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  updatePage(page.id, { coverUrl: preset.url, coverPosition: 50 }, { immediate: true });
                  setCoverOpen(false);
                }}
                className="group h-14 rounded overflow-hidden border border-[var(--border-hairline)] hover:border-[var(--accent-blue)] transition-colors cursor-pointer relative"
                title={preset.label}
              >
                {preset.cssBackground ? (
                  <div className="w-full h-full" style={{ background: preset.cssBackground }} />
                ) : (
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </button>
            ))}
          </div>
          <form onSubmit={applyCustomCover} className="flex gap-1.5">
            <input
              type="url"
              value={customCoverUrl}
              onChange={(e) => setCustomCoverUrl(e.target.value)}
              placeholder="Paste image URL…"
              aria-label="Custom cover image URL"
              className="flex-1 min-w-0 px-2 py-1 text-[12px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
            />
            <button
              type="submit"
              className="px-2.5 py-1 text-[12px] font-medium rounded bg-[var(--accent-blue)] text-white hover:opacity-90 cursor-pointer"
            >
              Apply
            </button>
          </form>
        </div>
      )}

      {/* Icon + Title container */}
      <div
        className={`mx-auto px-6 md:px-14 transition-none ${
          page.fullWidth ? 'max-w-full' : 'max-w-[820px]'
        } ${hasCover ? (page.icon ? 'pt-0' : 'pt-5') : 'pt-14'}`}
      >
        {/* Emoji icon + picker (overlaps cover edge like Notion when cover is visible) */}
        {page.icon && (
          <div className={`relative inline-block ${hasCover ? '-mt-9 mb-1 z-10' : 'mb-2'}`}>
            <button
              type="button"
              disabled={page.isLocked}
              onClick={() => setEmojiOpen((p) => !p)}
              aria-label="Change page icon"
              className={`text-[54px] leading-none rounded p-1 -ml-1 transition-colors ${
                page.isLocked ? 'cursor-default' : 'hover:bg-[var(--bg-hover)] cursor-pointer'
              }`}
            >
              {page.icon}
            </button>
          </div>
        )}

        {/* Subtle hover controls */}
        {!page.isLocked && (
          <div className="flex flex-wrap items-center gap-1 mb-2 text-[12.5px] text-[var(--text-muted)]">
            {!page.icon && (
              <button
                type="button"
                onClick={() => setEmojiOpen((p) => !p)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Smile size={14} />
                Add icon
              </button>
            )}
            {!hasCover && (
              <button
                type="button"
                onClick={() => setCoverOpen((p) => !p)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ImageIcon size={14} />
                Add cover
              </button>
            )}
            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <MessageSquare size={14} />
              Add comment
            </button>
          </div>
        )}

        {emojiOpen && (
          <div
            className="notion-menu-surface absolute z-40 mt-1 w-72 p-3 border border-[var(--border-hairline)]"
            onMouseLeave={() => setEmojiOpen(false)}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold">Select icon</span>
              <button
                type="button"
                onClick={() => {
                  updatePage(page.id, { icon: '' }, { immediate: true });
                  setEmojiOpen(false);
                }}
                className="text-[12px] text-[var(--text-muted)] hover:text-[var(--accent-red)] cursor-pointer"
              >
                Remove
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-2.5">
              {EMOJI_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="text-[11px] text-[var(--text-muted)] mb-1">{group.label}</div>
                  <div className="grid grid-cols-6 gap-1">
                    {group.emojis.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          updatePage(page.id, { icon: emoji }, { immediate: true });
                          setEmojiOpen(false);
                        }}
                        className="h-8 rounded flex items-center justify-center text-[18px] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Locked notice */}
        {page.isLocked && (
          <div className="inline-flex items-center gap-1.5 mb-2 text-[12px] text-[var(--text-muted)]">
            <Lock size={12} />
            Page is locked
          </div>
        )}

        {/* Editable page title */}
        <input
          ref={titleRef}
          type="text"
          value={page.title}
          readOnly={page.isLocked}
          placeholder="Untitled"
          aria-label="Page title"
          onChange={(e) => updatePage(page.id, { title: e.target.value })}
          style={{
            fontFamily:
              page.fontStyle === 'serif'
                ? 'var(--font-serif)'
                : page.fontStyle === 'mono'
                  ? 'var(--font-mono)'
                  : 'var(--font-ui)',
          }}
          className="w-full bg-transparent text-[clamp(1.9rem,3vw,2.5rem)] font-bold tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] outline-none mb-5"
        />
      </div>
    </div>
  );
}
