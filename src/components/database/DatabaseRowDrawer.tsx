import { Copy, Trash2, X } from 'lucide-react';
import { COVER_PRESETS, SELECT_COLOR_MAP } from '../../constants/assets';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type {
  CellValue,
  DatabaseProperty,
  DatabaseRowRecord,
} from '../../types/workspace';

interface DatabaseRowDrawerProps {
  row: DatabaseRowRecord;
  properties: DatabaseProperty[];
  allPages: Array<{ id: string; title: string }>;
  onClose: () => void;
  onUpdateRow: (patch: Partial<Pick<DatabaseRowRecord, 'title' | 'coverUrl' | 'values' | 'notes'>>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function DatabaseRowDrawer({
  row,
  properties,
  allPages,
  onClose,
  onUpdateRow,
  onDuplicate,
  onDelete,
}: DatabaseRowDrawerProps) {
  const { resolvedTheme } = useWorkspace();

  const updateCell = (propId: string, val: CellValue) => {
    onUpdateRow({
      values: {
        ...row.values,
        [propId]: val,
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/25"
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${row.title || 'Untitled item'}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] h-full bg-[var(--bg-canvas)] border-l border-[var(--border-hairline)] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[44px] px-4 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
          <span className="text-[12.5px] text-[var(--text-muted)]">Database item</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onDuplicate}
              aria-label="Duplicate item"
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete item"
              className="p-1.5 rounded hover:bg-[var(--accent-red-soft)] text-[var(--accent-red)] cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close item details"
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {row.coverUrl && (
            <div className="h-36 w-full bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] overflow-hidden">
              {row.coverUrl.startsWith('css:') ? (
                <div className="w-full h-full" style={{ background: row.coverUrl.slice(4) }} />
              ) : (
                <img
                  src={row.coverUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          )}

          <div className="p-6 md:p-8">
            <div className="flex flex-wrap gap-1.5 mb-3">
              {COVER_PRESETS.slice(0, 4).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateRow({ coverUrl: preset.url })}
                  className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                    row.coverUrl === preset.url
                      ? 'border-[var(--accent-blue)] text-[var(--accent-blue)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              {row.coverUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateRow({ coverUrl: '' })}
                  className="px-2 py-0.5 text-[11px] rounded border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--accent-red)] cursor-pointer"
                >
                  No cover
                </button>
              )}
            </div>

            <input
              type="text"
              value={row.title}
              onChange={(e) => onUpdateRow({ title: e.target.value })}
              placeholder="Untitled item"
              aria-label="Item title"
              className="w-full bg-transparent text-[26px] font-bold tracking-tight outline-none mb-6 text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)]"
            />

            {/* Properties table */}
            <div className="space-y-2.5 pb-6 border-b border-[var(--border-hairline)]">
              {properties
                .filter((p) => p.type !== 'title')
                .map((prop) => {
                  const val = row.values[prop.id];
                  return (
                    <div
                      key={prop.id}
                      className="grid grid-cols-[130px_1fr] items-start gap-3 text-[13px]"
                    >
                      <span className="text-[var(--text-muted)] pt-1.5 truncate">{prop.name}</span>
                      <div className="min-w-0">
                        {(prop.type === 'text' ||
                          prop.type === 'person' ||
                          prop.type === 'url' ||
                          prop.type === 'email' ||
                          prop.type === 'phone') && (
                          <input
                            type={
                              prop.type === 'url'
                                ? 'url'
                                : prop.type === 'email'
                                  ? 'email'
                                  : prop.type === 'phone'
                                    ? 'tel'
                                    : 'text'
                            }
                            value={String(val ?? '')}
                            onChange={(e) => updateCell(prop.id, e.target.value)}
                            placeholder="Empty"
                            aria-label={prop.name}
                            className="w-full px-2 py-1 rounded hover:bg-[var(--bg-hover)] focus:bg-[var(--bg-input)] border border-transparent focus:border-[var(--accent-blue)] outline-none"
                          />
                        )}

                        {prop.type === 'number' && (
                          <input
                            type="number"
                            value={val === null || val === undefined ? '' : String(val)}
                            onChange={(e) =>
                              updateCell(prop.id, e.target.value === '' ? null : Number(e.target.value))
                            }
                            placeholder="0"
                            aria-label={prop.name}
                            className="w-full px-2 py-1 rounded tabular-nums hover:bg-[var(--bg-hover)] focus:bg-[var(--bg-input)] border border-transparent focus:border-[var(--accent-blue)] outline-none"
                          />
                        )}

                        {prop.type === 'date' && (
                          <input
                            type="date"
                            value={String(val ?? '')}
                            onChange={(e) => updateCell(prop.id, e.target.value)}
                            aria-label={prop.name}
                            className="px-2 py-1 rounded tabular-nums hover:bg-[var(--bg-hover)] focus:bg-[var(--bg-input)] border border-transparent focus:border-[var(--accent-blue)] outline-none bg-transparent"
                          />
                        )}

                        {prop.type === 'checkbox' && (
                          <label className="inline-flex items-center gap-2 py-1 px-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) => updateCell(prop.id, e.target.checked)}
                            />
                            <span className="text-[var(--text-secondary)]">
                              {val ? 'Yes' : 'No'}
                            </span>
                          </label>
                        )}

                        {(prop.type === 'select' || prop.type === 'status') && (
                          <select
                            value={String(val ?? '')}
                            onChange={(e) => updateCell(prop.id, e.target.value)}
                            aria-label={prop.name}
                            className="w-full px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
                          >
                            <option value="">None</option>
                            {(prop.options || []).map((opt) => (
                              <option key={opt.id} value={opt.label}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}

                        {prop.type === 'multi_select' && (
                          <div className="flex flex-wrap gap-1.5 py-0.5">
                            {(prop.options || []).map((opt) => {
                              const current = Array.isArray(val) ? val : [];
                              const active = current.includes(opt.label);
                              const palette = SELECT_COLOR_MAP[opt.color] || SELECT_COLOR_MAP.gray;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    const next = active
                                      ? current.filter((x) => x !== opt.label)
                                      : [...current, opt.label];
                                    updateCell(prop.id, next);
                                  }}
                                  style={
                                    active
                                      ? {
                                          backgroundColor:
                                            resolvedTheme === 'dark' ? palette.darkBg : palette.bg,
                                          color:
                                            resolvedTheme === 'dark' ? palette.darkText : palette.text,
                                        }
                                      : undefined
                                  }
                                  className={`px-2 py-0.5 text-[12px] rounded border transition-colors cursor-pointer ${
                                    active
                                      ? 'border-transparent font-medium'
                                      : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {prop.type === 'relation' && (
                          <select
                            value={String(val ?? '')}
                            onChange={(e) => updateCell(prop.id, e.target.value)}
                            aria-label={prop.name}
                            className="w-full px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
                          >
                            <option value="">Link a page…</option>
                            {allPages.map((p) => (
                              <option key={p.id} value={p.title || 'Untitled'}>
                                {p.title || 'Untitled'}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Notes section */}
            <div className="mt-6">
              <label
                htmlFor="db-row-notes"
                className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-2"
              >
                Notes
              </label>
              <textarea
                id="db-row-notes"
                value={row.notes}
                onChange={(e) => onUpdateRow({ notes: e.target.value })}
                rows={7}
                placeholder="Write context, updates, or acceptance notes…"
                className="w-full p-3 text-[14px] leading-relaxed rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] outline-none focus:border-[var(--accent-blue)] resize-y"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
