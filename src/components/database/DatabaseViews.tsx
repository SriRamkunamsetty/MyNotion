import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Maximize2,
  Plus,
  Trash2,
} from 'lucide-react';
import { SELECT_COLOR_MAP } from '../../constants/assets';
import { buildMonthGrid, cellToString, computeColumnSummary, formatDateKey } from '../../lib/databaseLogic';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type {
  CellValue,
  DatabaseProperty,
  DatabaseRowRecord,
  DatabaseViewConfig,
} from '../../types/workspace';

interface SharedViewProps {
  rows: DatabaseRowRecord[];
  properties: DatabaseProperty[];
  view: DatabaseViewConfig;
  allPages: Array<{ id: string; title: string }>;
  onOpenRow: (row: DatabaseRowRecord) => void;
  onCreateRow: (partial?: Partial<Pick<DatabaseRowRecord, 'title' | 'values'>>) => void;
  onUpdateRow: (rowId: string, patch: Partial<Pick<DatabaseRowRecord, 'title' | 'values'>>) => void;
  onDuplicateRow: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
  onUpdateProperty: (propId: string, patch: Partial<DatabaseProperty>) => void;
  onReorderProperty: (propId: string, direction: 'left' | 'right') => void;
  onDeleteProperty: (propId: string) => void;
  onAddColumnOption?: (propId: string, label: string) => void;
}

function StatusLabel({ value, prop }: { value: string; prop?: DatabaseProperty }) {
  const { resolvedTheme } = useWorkspace();
  if (!value) return <span className="text-[var(--text-placeholder)]">—</span>;
  const opt = prop?.options?.find((o) => o.label === value);
  const palette = SELECT_COLOR_MAP[opt?.color || 'gray'] || SELECT_COLOR_MAP.gray;
  return (
    <span
      style={{
        backgroundColor: resolvedTheme === 'dark' ? palette.darkBg : palette.bg,
        color: resolvedTheme === 'dark' ? palette.darkText : palette.text,
      }}
      className="inline-block px-2 py-0.5 rounded-[4px] text-[12px] font-medium whitespace-nowrap"
    >
      {value}
    </span>
  );
}

/* =========================== TABLE VIEW =========================== */
export function DatabaseTableView({
  rows,
  properties,
  allPages,
  onOpenRow,
  onCreateRow,
  onUpdateRow,
  onDuplicateRow,
  onDeleteRow,
  onUpdateProperty,
  onReorderProperty,
  onDeleteProperty,
}: SharedViewProps) {
  const visibleProps = properties.filter((p) => p.visible !== false);

  const startResize = (prop: DatabaseProperty, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = prop.width || 150;
    const onMove = (me: MouseEvent) => {
      const next = Math.max(90, Math.min(480, startW + (me.clientX - startX)));
      onUpdateProperty(prop.id, { width: next });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const setCell = (row: DatabaseRowRecord, propId: string, val: CellValue) => {
    onUpdateRow(row.id, { values: { ...row.values, [propId]: val } });
  };

  return (
    <div className="overflow-x-auto border-t border-[var(--border-hairline)]">
      <table className="w-full border-collapse text-[13.5px] min-w-[960px]">
        <thead>
          <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60">
            {visibleProps.map((prop, idx) => (
              <th
                key={prop.id}
                style={{
                  minWidth: `${prop.width || (prop.type === 'title' ? 280 : prop.type === 'status' ? 156 : 120)}px`,
                }}
                className="group relative text-left font-medium text-[12.5px] text-[var(--text-secondary)] px-3 py-2 border-r border-[var(--border-hairline)] whitespace-nowrap"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate">{prop.name}</span>
                  {prop.type !== 'title' && (
                    <span className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      {idx > 1 && (
                        <button
                          type="button"
                          onClick={() => onReorderProperty(prop.id, 'left')}
                          aria-label={`Move ${prop.name} left`}
                          className="p-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <ArrowLeft size={11} />
                        </button>
                      )}
                      {idx < visibleProps.length - 1 && (
                        <button
                          type="button"
                          onClick={() => onReorderProperty(prop.id, 'right')}
                          aria-label={`Move ${prop.name} right`}
                          className="p-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <ArrowRight size={11} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteProperty(prop.id)}
                        aria-label={`Delete ${prop.name} column`}
                        className="p-0.5 rounded hover:bg-[var(--accent-red-soft)] text-[var(--accent-red)] cursor-pointer"
                      >
                        <Trash2 size={11} />
                      </button>
                    </span>
                  )}
                </div>
                <div
                  onMouseDown={(e) => startResize(prop, e)}
                  className="absolute top-0 right-0 bottom-0 w-1 cursor-col-resize hover:bg-[var(--accent-blue)]/50"
                />
              </th>
            ))}
            <th className="w-16 px-2 py-2 text-center text-[11.5px] text-[var(--text-muted)] font-normal">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="group border-b border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]/60 transition-colors"
            >
              {visibleProps.map((prop) => {
                const val = row.values[prop.id];
                return (
                  <td
                    key={prop.id}
                    className="px-2.5 py-1.5 border-r border-[var(--border-hairline)] align-middle"
                  >
                    {prop.type === 'title' ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) => onUpdateRow(row.id, { title: e.target.value })}
                          aria-label={`Title for row ${row.id}`}
                          className="flex-1 min-w-0 bg-transparent font-medium text-[var(--text-primary)] outline-none py-0.5"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenRow(row)}
                          aria-label={`Open ${row.title || 'item'}`}
                          className="px-1.5 py-0.5 text-[11px] rounded border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Maximize2 size={10} />
                          Open
                        </button>
                      </div>
                    ) : prop.type === 'status' || prop.type === 'select' ? (
                      <select
                        value={String(val ?? '')}
                        onChange={(e) => setCell(row, prop.id, e.target.value)}
                        aria-label={`${prop.name} for ${row.title}`}
                        className="w-full bg-transparent text-[13px] outline-none cursor-pointer py-0.5 pr-1 text-[var(--text-primary)]"
                      >
                        <option value="" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">—</option>
                        {(prop.options || []).map((opt) => (
                          <option
                            key={opt.id}
                            value={opt.label}
                            className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : prop.type === 'multi_select' ? (
                      <button
                        type="button"
                        onClick={() => onOpenRow(row)}
                        className="w-full text-left flex flex-wrap gap-1 min-h-[24px] cursor-pointer"
                      >
                        {Array.isArray(val) && val.length > 0 ? (
                          val.map((tag) => <StatusLabel key={tag} value={tag} prop={prop} />)
                        ) : (
                          <span className="text-[var(--text-placeholder)] text-[12px]">—</span>
                        )}
                      </button>
                    ) : prop.type === 'checkbox' ? (
                      <div className="flex justify-center">
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) => setCell(row, prop.id, e.target.checked)}
                          aria-label={`${prop.name} for ${row.title}`}
                          className="cursor-pointer"
                        />
                      </div>
                    ) : prop.type === 'number' ? (
                      <input
                        type="number"
                        value={val === null || val === undefined ? '' : String(val)}
                        onChange={(e) =>
                          setCell(row, prop.id, e.target.value === '' ? null : Number(e.target.value))
                        }
                        aria-label={`${prop.name} for ${row.title}`}
                        className="w-full bg-transparent text-right tabular-nums outline-none py-0.5"
                      />
                    ) : prop.type === 'date' ? (
                      <input
                        type="date"
                        value={String(val ?? '')}
                        onChange={(e) => setCell(row, prop.id, e.target.value)}
                        aria-label={`${prop.name} for ${row.title}`}
                        className="w-full bg-transparent text-[12.5px] tabular-nums outline-none py-0.5"
                      />
                    ) : prop.type === 'relation' ? (
                      <select
                        value={String(val ?? '')}
                        onChange={(e) => setCell(row, prop.id, e.target.value)}
                        aria-label={`${prop.name} for ${row.title}`}
                        className="w-full bg-transparent text-[13px] outline-none cursor-pointer"
                      >
                        <option value="">—</option>
                        {allPages.map((p) => (
                          <option key={p.id} value={p.title || 'Untitled'}>
                            {p.title || 'Untitled'}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={String(val ?? '')}
                        onChange={(e) => setCell(row, prop.id, e.target.value)}
                        aria-label={`${prop.name} for ${row.title}`}
                        className="w-full bg-transparent outline-none py-0.5"
                      />
                    )}
                  </td>
                );
              })}
              <td className="px-2 py-1 text-center">
                <div className="flex items-center justify-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onDuplicateRow(row.id)}
                    aria-label={`Duplicate ${row.title}`}
                    className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRow(row.id)}
                    aria-label={`Delete ${row.title}`}
                    className="p-1 rounded hover:bg-[var(--accent-red-soft)] text-[var(--accent-red)] cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-b border-[var(--border-hairline)] text-[12px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/30">
            {visibleProps.map((prop) => (
              <td
                key={prop.id}
                className={`px-3 py-1.5 tabular-nums border-r border-[var(--border-hairline)] ${
                  prop.type === 'number' ? 'text-right' : ''
                }`}
              >
                {computeColumnSummary(rows, prop)}
              </td>
            ))}
            <td />
          </tr>
        </tfoot>
      </table>

      <button
        type="button"
        onClick={() => onCreateRow()}
        className="w-full px-3 py-2 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] border-b border-[var(--border-hairline)] cursor-pointer"
      >
        <Plus size={14} />
        New item
      </button>
    </div>
  );
}

/* =========================== BOARD VIEW =========================== */
export function DatabaseBoardView({
  rows,
  properties,
  view,
  onOpenRow,
  onCreateRow,
  onUpdateRow,
  onAddColumnOption,
}: SharedViewProps) {
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [newColDraft, setNewColDraft] = useState('');

  const groupProp =
    properties.find((p) => p.id === view.groupByPropertyId) ||
    properties.find((p) => p.type === 'status' || p.type === 'select');

  const columns = useMemo(() => {
    if (!groupProp?.options) return ['No status'];
    return groupProp.options.map((o) => o.label);
  }, [groupProp]);

  const handleDropOnColumn = (colLabel: string, e: React.DragEvent) => {
    e.preventDefault();
    const rowId = e.dataTransfer.getData('text/notion-row-id') || draggingRowId;
    setDragOverCol(null);
    setDraggingRowId(null);
    if (!rowId || !groupProp) return;
    const row = rows.find((r) => r.id === rowId);
    if (!row) return;
    onUpdateRow(rowId, {
      values: { ...row.values, [groupProp.id]: colLabel },
    });
  };

  if (!groupProp) {
    return (
      <div className="p-8 text-center text-[13.5px] text-[var(--text-secondary)]">
        Add a Status or Select property to group items into board columns.
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 overflow-x-auto pt-4 pb-6">
      {columns.map((col) => {
        const colRows = rows.filter(
          (r) => String(r.values[groupProp.id] ?? '') === col,
        );
        const isOver = dragOverCol === col;
        return (
          <div
            key={col}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCol(col);
            }}
            onDragLeave={() => {
              if (dragOverCol === col) setDragOverCol(null);
            }}
            onDrop={(e) => handleDropOnColumn(col, e)}
            className={`w-[244px] shrink-0 rounded-md p-2 transition-colors ${
              isOver ? 'bg-[var(--accent-blue-soft)] ring-1 ring-[var(--accent-blue)]' : 'bg-[var(--bg-elevated)]/70'
            }`}
          >
            <div className="flex items-center justify-between px-1 mb-2.5">
              <StatusLabel value={col} prop={groupProp} />
              <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                {colRows.length}
              </span>
            </div>

            <div className="space-y-2">
              {colRows.map((row) => {
                const due = properties.find((p) => p.type === 'date');
                const pri = properties.find((p) => p.id === 'prop_priority');
                return (
                  <div
                    key={row.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggingRowId(row.id);
                      e.dataTransfer.setData('text/notion-row-id', row.id);
                    }}
                    onClick={() => onOpenRow(row)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onOpenRow(row);
                    }}
                    className="notion-card-surface p-3 cursor-grab active:cursor-grabbing hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div className="text-[13.5px] font-medium leading-snug mb-1.5">
                      {row.title || 'Untitled'}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[var(--text-muted)]">
                      {pri && row.values[pri.id] && (
                        <span>{cellToString(row.values[pri.id])}</span>
                      )}
                      {due && row.values[due.id] && (
                        <span className="tabular-nums">{cellToString(row.values[due.id])}</span>
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  onCreateRow({
                    title: 'New item',
                    values: { [groupProp.id]: col },
                  })
                }
                className="w-full px-2 py-1.5 rounded flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Plus size={13} />
                New
              </button>
            </div>
          </div>
        );
      })}

      {/* Add new column option */}
      {onAddColumnOption && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newColDraft.trim()) return;
            onAddColumnOption(groupProp.id, newColDraft.trim());
            setNewColDraft('');
          }}
          className="w-[220px] shrink-0 p-2 rounded-md border border-dashed border-[var(--border-strong)] flex flex-col gap-2"
        >
          <input
            type="text"
            value={newColDraft}
            onChange={(e) => setNewColDraft(e.target.value)}
            placeholder="Add column…"
            aria-label="New board column name"
            className="w-full px-2 py-1 text-[12.5px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
          />
          <button
            type="submit"
            className="py-1 text-[12px] font-medium rounded bg-[var(--bg-hover)] hover:bg-[var(--bg-active)] cursor-pointer"
          >
            + Add group
          </button>
        </form>
      )}
    </div>
  );
}

/* =========================== GALLERY VIEW =========================== */
export function DatabaseGalleryView({
  rows,
  properties,
  view,
  onOpenRow,
  onCreateRow,
}: SharedViewProps) {
  const size = view.galleryCardSize || 'medium';
  const gridCls =
    size === 'small'
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
      : size === 'large'
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const statusProp = properties.find((p) => p.type === 'status' || p.type === 'select');
  const dueProp = properties.find((p) => p.type === 'date');

  return (
    <div className="pt-4 pb-8">
      <div className={`grid gap-3.5 ${gridCls}`}>
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => onOpenRow(row)}
            className="notion-card-surface text-left overflow-hidden flex flex-col hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <div className="h-[140px] w-full bg-[var(--bg-elevated)] overflow-hidden border-b border-[var(--border-hairline)]">
              {row.coverUrl && !row.coverUrl.startsWith('css:') ? (
                <img
                  src={row.coverUrl}
                  alt={row.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full p-4 flex items-end text-[12px] text-[var(--text-muted)]"
                  style={
                    row.coverUrl.startsWith('css:')
                      ? { background: row.coverUrl.slice(4) }
                      : undefined
                  }
                >
                  <span className="line-clamp-3">{row.notes || 'No preview'}</span>
                </div>
              )}
            </div>
            <div className="p-3.5 flex-1">
              <div className="text-[14px] font-medium mb-1.5 truncate">
                {row.title || 'Untitled'}
              </div>
              <div className="text-[12px] text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                {statusProp && row.values[statusProp.id] && (
                  <span>{cellToString(row.values[statusProp.id])}</span>
                )}
                {dueProp && row.values[dueProp.id] && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{cellToString(row.values[dueProp.id])}</span>
                  </>
                )}
              </div>
            </div>
          </button>
        ))}

        <button
          type="button"
          onClick={() => onCreateRow()}
          className="min-h-[196px] rounded-[6px] border border-dashed border-[var(--border-strong)] flex flex-col items-center justify-center gap-1.5 text-[13px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Plus size={18} />
          <span>New item</span>
        </button>
      </div>
    </div>
  );
}

/* =========================== CALENDAR VIEW =========================== */
export function DatabaseCalendarView({
  rows,
  properties,
  view,
  onOpenRow,
  onCreateRow,
  onUpdateRow,
}: SharedViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  const dateProp =
    properties.find((p) => p.id === view.datePropertyId) ||
    properties.find((p) => p.type === 'date');

  const cells = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  if (!dateProp) {
    return (
      <div className="p-8 text-center text-[13.5px] text-[var(--text-secondary)]">
        Add a Date property to display records on the calendar.
      </div>
    );
  }

  return (
    <div className="pt-4 pb-8">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[15px] font-semibold">{monthLabel}</div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="px-2.5 py-1 text-[12.5px] rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-t border-l border-[var(--border-hairline)] overflow-x-auto">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div
            key={d}
            className="px-2 py-1.5 text-[11.5px] font-medium text-[var(--text-muted)] border-r border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60"
          >
            {d}
          </div>
        ))}
        {cells.map((cell) => {
          const dayRows = rows.filter(
            (r) => String(r.values[dateProp.id] ?? '') === cell.dateKey,
          );
          const isOver = dragOverDate === cell.dateKey;
          return (
            <div
              key={cell.dateKey}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDate(cell.dateKey);
              }}
              onDragLeave={() => {
                if (dragOverDate === cell.dateKey) setDragOverDate(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const rid = e.dataTransfer.getData('text/notion-row-id') || dragRowId;
                setDragOverDate(null);
                setDragRowId(null);
                if (!rid) return;
                const row = rows.find((r) => r.id === rid);
                if (!row) return;
                onUpdateRow(rid, {
                  values: { ...row.values, [dateProp.id]: cell.dateKey },
                });
              }}
              className={`group min-h-[104px] p-1.5 border-r border-b border-[var(--border-hairline)] flex flex-col gap-1 transition-colors ${
                isOver
                  ? 'bg-[var(--accent-blue-soft)]'
                  : cell.inCurrentMonth
                    ? 'bg-[var(--bg-canvas)]'
                    : 'bg-[var(--bg-elevated)]/35'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11.5px] tabular-nums w-5 h-5 flex items-center justify-center rounded-full ${
                    cell.isToday
                      ? 'bg-[var(--accent-red)] text-white font-semibold'
                      : cell.inCurrentMonth
                        ? 'text-[var(--text-secondary)]'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {cell.dayNumber}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCreateRow({
                      title: 'New scheduled item',
                      values: { [dateProp.id]: cell.dateKey },
                    })
                  }
                  aria-label={`Add item on ${cell.dateKey}`}
                  className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                >
                  <Plus size={12} />
                </button>
              </div>
              {dayRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    setDragRowId(row.id);
                    e.dataTransfer.setData('text/notion-row-id', row.id);
                  }}
                  onClick={() => onOpenRow(row)}
                  className="notion-card-surface px-1.5 py-1 text-left text-[11.5px] font-medium truncate hover:bg-[var(--bg-hover)] cursor-grab active:cursor-grabbing"
                >
                  {row.title || 'Untitled'}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div className="mt-2 text-[11.5px] text-[var(--text-muted)]">
        Tip: drag an entry onto any date cell to reschedule · Today is {formatDateKey(new Date())}
      </div>
    </div>
  );
}

/* =========================== LIST VIEW =========================== */
export function DatabaseListView({
  rows,
  properties,
  onOpenRow,
  onCreateRow,
}: SharedViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const statusProp = properties.find((p) => p.type === 'status' || p.type === 'select');
  const dueProp = properties.find((p) => p.type === 'date');

  return (
    <div className="pt-2 pb-8 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
      {rows.map((row) => {
        const isOpen = expandedId === row.id;
        return (
          <div key={row.id} className="py-1.5">
            <div className="flex items-center justify-between gap-3 px-2 py-1 rounded hover:bg-[var(--bg-hover)]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : row.id)}
                  aria-label={isOpen ? 'Collapse row' : 'Expand row'}
                  className="p-0.5 rounded hover:bg-[var(--bg-active)] text-[var(--text-muted)] cursor-pointer"
                >
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRow(row)}
                  className="text-[13.5px] font-medium truncate text-left hover:underline cursor-pointer"
                >
                  {row.title || 'Untitled'}
                </button>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-[12px] text-[var(--text-muted)]">
                {statusProp && row.values[statusProp.id] && (
                  <StatusLabel value={cellToString(row.values[statusProp.id])} prop={statusProp} />
                )}
                {dueProp && row.values[dueProp.id] && (
                  <span className="hidden sm:inline tabular-nums">
                    {cellToString(row.values[dueProp.id])}
                  </span>
                )}
              </div>
            </div>
            {isOpen && (
              <div className="pl-9 pr-3 py-2 text-[13px] text-[var(--text-secondary)]">
                {row.notes || 'No notes added yet.'}
              </div>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => onCreateRow()}
        className="w-full px-3 py-2 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <Plus size={14} />
        New item
      </button>
    </div>
  );
}
