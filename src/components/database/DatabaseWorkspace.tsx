import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Calendar as CalendarIcon,
  Download,
  Filter,
  Kanban,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { createDefaultDatabaseConfig } from '../../data/seedWorkspace';
import { exportDatabaseToCsv, parseCsvToRowInputs } from '../../lib/csvAndMarkdown';
import { filterAndSortRows } from '../../lib/databaseLogic';
import { generateId } from '../../lib/editorText';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type {
  DatabaseConfig,
  DatabaseProperty,
  DatabaseRowRecord,
  DatabaseViewType,
  FilterOperator,
  PageRecord,
  PropertyType,
} from '../../types/workspace';
import { DatabaseRowDrawer } from './DatabaseRowDrawer';
import {
  DatabaseBoardView,
  DatabaseCalendarView,
  DatabaseGalleryView,
  DatabaseListView,
  DatabaseTableView,
} from './DatabaseViews';

interface DatabaseWorkspaceProps {
  page: PageRecord;
}

const VIEW_ICONS: Record<DatabaseViewType, typeof Table2> = {
  table: Table2,
  board: Kanban,
  gallery: LayoutGrid,
  calendar: CalendarIcon,
  list: List,
};

const PROPERTY_TYPES: Array<{ value: PropertyType; label: string }> = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Select' },
  { value: 'multi_select', label: 'Multi-select' },
  { value: 'status', label: 'Status' },
  { value: 'date', label: 'Date' },
  { value: 'person', label: 'Person' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'url', label: 'URL' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'relation', label: 'Relation' },
];

export function DatabaseWorkspace({ page }: DatabaseWorkspaceProps) {
  const {
    rows,
    activePages,
    updatePage,
    createRow,
    updateRow,
    duplicateRow,
    deleteRow,
    notify,
  } = useWorkspace();

  const config: DatabaseConfig = page.databaseConfig || createDefaultDatabaseConfig(page.title || 'Items');
  const activeView =
    config.views.find((v) => v.id === config.activeViewId) || config.views[0];

  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [propsOpen, setPropsOpen] = useState(false);
  const [searchText, setSearchText] = useState(activeView?.searchQuery || '');
  const [newPropName, setNewPropName] = useState('');
  const [newPropType, setNewPropType] = useState<PropertyType>('text');

  const dbRows = useMemo(
    () => rows.filter((r) => r.databaseId === page.id),
    [rows, page.id],
  );

  const displayedRows = useMemo(
    () =>
      filterAndSortRows(
        dbRows,
        config.properties,
        activeView?.filters || [],
        activeView?.sorts || [],
        searchText,
      ),
    [dbRows, config.properties, activeView?.filters, activeView?.sorts, searchText],
  );

  const selectedRow = useMemo(
    () => dbRows.find((r) => r.id === selectedRowId) || null,
    [dbRows, selectedRowId],
  );

  const saveConfig = (next: DatabaseConfig) => {
    updatePage(page.id, { databaseConfig: next }, { immediate: true });
  };

  const updateActiveView = (patch: Partial<typeof activeView>) => {
    saveConfig({
      ...config,
      views: config.views.map((v) =>
        v.id === activeView.id ? { ...v, ...patch } : v,
      ),
    });
  };

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPropName.trim()) return;
    const isChoice =
      newPropType === 'select' || newPropType === 'multi_select' || newPropType === 'status';
    const prop: DatabaseProperty = {
      id: generateId('prop'),
      name: newPropName.trim(),
      type: newPropType,
      width: 140,
      visible: true,
      ...(isChoice
        ? {
            options: [
              { id: generateId('opt'), label: 'Option 1', color: 'blue' },
              { id: generateId('opt'), label: 'Option 2', color: 'green' },
            ],
          }
        : {}),
    };
    saveConfig({ ...config, properties: [...config.properties, prop] });
    setNewPropName('');
  };

  const handleUpdateProperty = (propId: string, patch: Partial<DatabaseProperty>) => {
    saveConfig({
      ...config,
      properties: config.properties.map((p) => (p.id === propId ? { ...p, ...patch } : p)),
    });
  };

  const handleReorderProperty = (propId: string, direction: 'left' | 'right') => {
    const idx = config.properties.findIndex((p) => p.id === propId);
    if (idx <= 0) return;
    const target = direction === 'left' ? idx - 1 : idx + 1;
    if (target <= 0 || target >= config.properties.length) return;
    const next = [...config.properties];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    saveConfig({ ...config, properties: next });
  };

  const handleDeleteProperty = (propId: string) => {
    saveConfig({
      ...config,
      properties: config.properties.filter((p) => p.id !== propId),
    });
  };

  const handleAddColumnOption = (propId: string, label: string) => {
    saveConfig({
      ...config,
      properties: config.properties.map((p) => {
        if (p.id !== propId) return p;
        const colors = ['gray', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'red'] as const;
        const color = colors[(p.options?.length || 0) % colors.length];
        return {
          ...p,
          options: [...(p.options || []), { id: generateId('opt'), label, color }],
        };
      }),
    });
  };

  const handleCreateRow = (
    partial?: Partial<Pick<DatabaseRowRecord, 'title' | 'values'>>,
  ) => {
    const created = createRow(page.id, partial);
    if (created && !partial) {
      setSelectedRowId(created.id);
    }
  };

  const handleExportCsv = () => {
    const csv = exportDatabaseToCsv(displayedRows, config.properties);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(page.title || 'database').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${displayedRows.length} rows to CSV`, 'success');
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const inputs = parseCsvToRowInputs(String(reader.result ?? ''), config.properties);
      if (inputs.length === 0) {
        notify('No data rows found in CSV file.', 'error');
        return;
      }
      for (const item of inputs) {
        createRow(page.id, { title: item.title, values: item.values });
      }
      notify(`Imported ${inputs.length} rows from CSV`, 'success');
    };
    reader.readAsText(file);
  };

  const sharedProps = {
    rows: displayedRows,
    properties: config.properties,
    view: activeView,
    allPages: activePages.map((p) => ({ id: p.id, title: p.title })),
    onOpenRow: (row: DatabaseRowRecord) => setSelectedRowId(row.id),
    onCreateRow: handleCreateRow,
    onUpdateRow: updateRow,
    onDuplicateRow: (id: string) => {
      duplicateRow(id);
    },
    onDeleteRow: (id: string) => {
      deleteRow(id);
      if (selectedRowId === id) setSelectedRowId(null);
    },
    onUpdateProperty: handleUpdateProperty,
    onReorderProperty: handleReorderProperty,
    onDeleteProperty: handleDeleteProperty,
    onAddColumnOption: handleAddColumnOption,
  };

  return (
    <div
      className={`mx-auto px-6 md:px-14 pb-24 ${
        page.fullWidth ? 'max-w-full' : 'max-w-[960px]'
      }`}
    >
      {/* View tabs & toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-0.5 overflow-x-auto" role="tablist" aria-label="Database views">
          {config.views.map((view) => {
            const Icon = VIEW_ICONS[view.type];
            const isActive = view.id === activeView.id;
            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => saveConfig({ ...config, activeViewId: view.id })}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] rounded-t whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)] font-medium'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <Icon size={14} />
                {view.name}
              </button>
            );
          })}
        </div>

        <div className="relative flex flex-wrap items-center gap-1.5">
          {/* Search within database */}
          <div className="relative flex items-center">
            <Search size={13} className="absolute left-2 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search items…"
              aria-label="Search database items"
              className="w-36 focus:w-48 transition-[width] pl-7 pr-2 py-1 text-[12.5px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterOpen((p) => !p);
              setSortOpen(false);
              setPropsOpen(false);
            }}
            className={`px-2 py-1 text-[12.5px] rounded flex items-center gap-1 hover:bg-[var(--bg-hover)] cursor-pointer ${
              activeView.filters.length > 0 ? 'text-[var(--accent-blue)] font-medium' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Filter size={13} />
            Filter{activeView.filters.length > 0 ? ` (${activeView.filters.length})` : ''}
          </button>

          <button
            type="button"
            onClick={() => {
              setSortOpen((p) => !p);
              setFilterOpen(false);
              setPropsOpen(false);
            }}
            className={`px-2 py-1 text-[12.5px] rounded flex items-center gap-1 hover:bg-[var(--bg-hover)] cursor-pointer ${
              activeView.sorts.length > 0 ? 'text-[var(--accent-blue)] font-medium' : 'text-[var(--text-secondary)]'
            }`}
          >
            <ArrowUpDown size={13} />
            Sort{activeView.sorts.length > 0 ? ` (${activeView.sorts.length})` : ''}
          </button>

          <button
            type="button"
            onClick={() => {
              setPropsOpen((p) => !p);
              setFilterOpen(false);
              setSortOpen(false);
            }}
            className="px-2 py-1 text-[12.5px] rounded flex items-center gap-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <SlidersHorizontal size={13} />
            Properties
          </button>

          {activeView.type === 'gallery' && (
            <select
              value={activeView.galleryCardSize || 'medium'}
              onChange={(e) =>
                updateActiveView({ galleryCardSize: e.target.value as 'small' | 'medium' | 'large' })
              }
              aria-label="Gallery card size"
              className="px-2 py-1 text-[12px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            title="Export visible rows as CSV"
            aria-label="Export CSV"
            className="px-2 py-1 text-[12.5px] rounded flex items-center gap-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Download size={13} />
            <span className="hidden lg:inline">CSV</span>
          </button>

          <label
            title="Import rows from CSV"
            aria-label="Import CSV"
            className="px-2 py-1 text-[12.5px] rounded flex items-center gap-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Upload size={13} />
            <span className="hidden lg:inline">Import</span>
            <input type="file" accept=".csv,text/csv" onChange={handleImportCsv} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => handleCreateRow()}
            className="px-3 py-1 text-[12.5px] font-medium rounded bg-[var(--accent-blue)] text-white hover:bg-[var(--accent-blue-hover)] flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus size={13} />
            New
          </button>

          {/* Filter popover */}
          {filterOpen && (
            <div className="notion-menu-surface absolute right-0 top-full mt-2 w-[360px] max-w-[calc(100vw-2rem)] p-3 z-40 border border-[var(--border-hairline)] text-[12.5px]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold">Filters</span>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="Close filters"
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="space-y-2 mb-2.5">
                {activeView.filters.map((rule) => (
                  <div key={rule.id} className="grid grid-cols-[1fr_100px_1fr_auto] gap-1 items-center">
                    <select
                      value={rule.propertyId}
                      onChange={(e) =>
                        updateActiveView({
                          filters: activeView.filters.map((f) =>
                            f.id === rule.id ? { ...f, propertyId: e.target.value } : f,
                          ),
                        })
                      }
                      className="px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
                    >
                      {config.properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={rule.operator}
                      onChange={(e) =>
                        updateActiveView({
                          filters: activeView.filters.map((f) =>
                            f.id === rule.id ? { ...f, operator: e.target.value as FilterOperator } : f,
                          ),
                        })
                      }
                      className="px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
                    >
                      <option value="contains">Contains</option>
                      <option value="equals">Is</option>
                      <option value="not_equals">Is not</option>
                      <option value="is_empty">Is empty</option>
                      <option value="is_not_empty">Not empty</option>
                      <option value="gt">&gt;</option>
                      <option value="lt">&lt;</option>
                    </select>
                    <input
                      type="text"
                      value={rule.value}
                      disabled={rule.operator === 'is_empty' || rule.operator === 'is_not_empty'}
                      onChange={(e) =>
                        updateActiveView({
                          filters: activeView.filters.map((f) =>
                            f.id === rule.id ? { ...f, value: e.target.value } : f,
                          ),
                        })
                      }
                      placeholder="Value"
                      className="px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveView({
                          filters: activeView.filters.filter((f) => f.id !== rule.id),
                        })
                      }
                      aria-label="Remove filter"
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-red)] cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  updateActiveView({
                    filters: [
                      ...activeView.filters,
                      {
                        id: generateId('flt'),
                        propertyId: config.properties[1]?.id || config.properties[0].id,
                        operator: 'contains',
                        value: '',
                      },
                    ],
                  })
                }
                className="text-[var(--accent-blue)] hover:underline cursor-pointer"
              >
                + Add filter rule
              </button>
            </div>
          )}

          {/* Sort popover */}
          {sortOpen && (
            <div className="notion-menu-surface absolute right-0 top-full mt-2 w-72 p-3 z-40 border border-[var(--border-hairline)] text-[12.5px]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold">Sorts</span>
                <button
                  type="button"
                  onClick={() => setSortOpen(false)}
                  aria-label="Close sorts"
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="space-y-2 mb-2.5">
                {activeView.sorts.map((rule) => (
                  <div key={rule.id} className="flex items-center gap-1.5">
                    <select
                      value={rule.propertyId}
                      onChange={(e) =>
                        updateActiveView({
                          sorts: activeView.sorts.map((s) =>
                            s.id === rule.id ? { ...s, propertyId: e.target.value } : s,
                          ),
                        })
                      }
                      className="flex-1 px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
                    >
                      {config.properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={rule.direction}
                      onChange={(e) =>
                        updateActiveView({
                          sorts: activeView.sorts.map((s) =>
                            s.id === rule.id ? { ...s, direction: e.target.value as 'asc' | 'desc' } : s,
                          ),
                        })
                      }
                      className="px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
                    >
                      <option value="asc">Asc</option>
                      <option value="desc">Desc</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveView({
                          sorts: activeView.sorts.filter((s) => s.id !== rule.id),
                        })
                      }
                      aria-label="Remove sort"
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-red)] cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  updateActiveView({
                    sorts: [
                      ...activeView.sorts,
                      {
                        id: generateId('srt'),
                        propertyId: config.properties[0].id,
                        direction: 'asc',
                      },
                    ],
                  })
                }
                className="text-[var(--accent-blue)] hover:underline cursor-pointer"
              >
                + Add sort rule
              </button>
            </div>
          )}

          {/* Properties visibility & Add property popover */}
          {propsOpen && (
            <div className="notion-menu-surface absolute right-0 top-full mt-2 w-72 p-3 z-40 border border-[var(--border-hairline)] text-[12.5px]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold">Properties</span>
                <button
                  type="button"
                  onClick={() => setPropsOpen(false)}
                  aria-label="Close properties"
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto mb-3">
                {config.properties.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center justify-between px-1.5 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <span className="truncate">{p.name}</span>
                    <input
                      type="checkbox"
                      disabled={p.type === 'title'}
                      checked={p.visible !== false}
                      onChange={(e) => handleUpdateProperty(p.id, { visible: e.target.checked })}
                    />
                  </label>
                ))}
              </div>
              <form onSubmit={handleAddProperty} className="pt-2.5 border-t border-[var(--border-hairline)] space-y-1.5">
                <div className="text-[11.5px] font-medium text-[var(--text-muted)]">Add property</div>
                <input
                  type="text"
                  value={newPropName}
                  onChange={(e) => setNewPropName(e.target.value)}
                  placeholder="Property name"
                  aria-label="New property name"
                  className="w-full px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newPropType}
                    onChange={(e) => setNewPropType(e.target.value as PropertyType)}
                    aria-label="New property type"
                    className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
                  >
                    {PROPERTY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-[var(--accent-blue)] text-white font-medium cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Active view content */}
      {activeView.type === 'table' && <DatabaseTableView {...sharedProps} />}
      {activeView.type === 'board' && <DatabaseBoardView {...sharedProps} />}
      {activeView.type === 'gallery' && <DatabaseGalleryView {...sharedProps} />}
      {activeView.type === 'calendar' && <DatabaseCalendarView {...sharedProps} />}
      {activeView.type === 'list' && <DatabaseListView {...sharedProps} />}

      {/* Item detail peek drawer */}
      {selectedRow && (
        <DatabaseRowDrawer
          row={selectedRow}
          properties={config.properties}
          allPages={activePages.map((p) => ({ id: p.id, title: p.title }))}
          onClose={() => setSelectedRowId(null)}
          onUpdateRow={(patch) => updateRow(selectedRow.id, patch)}
          onDuplicate={() => duplicateRow(selectedRow.id)}
          onDelete={() => {
            deleteRow(selectedRow.id);
            setSelectedRowId(null);
          }}
        />
      )}
    </div>
  );
}
