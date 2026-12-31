import type {
  CellValue,
  DatabaseFilterRule,
  DatabaseProperty,
  DatabaseRowRecord,
  DatabaseSortRule,
} from '../types/workspace';

export function cellToString(value: CellValue | undefined): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

export function getRowPropertyValue(
  row: DatabaseRowRecord,
  property: DatabaseProperty,
): CellValue {
  if (property.type === 'title') return row.title;
  return row.values[property.id] ?? null;
}

export function matchesFilterRule(
  row: DatabaseRowRecord,
  rule: DatabaseFilterRule,
  propertiesById: Map<string, DatabaseProperty>,
): boolean {
  const prop = propertiesById.get(rule.propertyId);
  if (!prop) return true;

  const raw = getRowPropertyValue(row, prop);
  const str = cellToString(raw).trim().toLowerCase();
  const target = rule.value.trim().toLowerCase();

  switch (rule.operator) {
    case 'is_empty':
      return str === '' || (Array.isArray(raw) && raw.length === 0);
    case 'is_not_empty':
      return str !== '' && !(Array.isArray(raw) && raw.length === 0);
    case 'equals':
      if (Array.isArray(raw)) {
        return raw.some((item) => item.toLowerCase() === target);
      }
      return str === target;
    case 'not_equals':
      if (Array.isArray(raw)) {
        return !raw.some((item) => item.toLowerCase() === target);
      }
      return str !== target;
    case 'contains':
      return str.includes(target);
    case 'gt': {
      const n1 = Number(raw);
      const n2 = Number(rule.value);
      return Number.isFinite(n1) && Number.isFinite(n2) && n1 > n2;
    }
    case 'lt': {
      const n1 = Number(raw);
      const n2 = Number(rule.value);
      return Number.isFinite(n1) && Number.isFinite(n2) && n1 < n2;
    }
    default:
      return true;
  }
}

export function filterAndSortRows(
  rows: DatabaseRowRecord[],
  properties: DatabaseProperty[],
  filters: DatabaseFilterRule[],
  sorts: DatabaseSortRule[],
  searchQuery = '',
): DatabaseRowRecord[] {
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const needle = searchQuery.trim().toLowerCase();

  const filtered = rows.filter((row) => {
    if (needle) {
      const inTitle = row.title.toLowerCase().includes(needle);
      const inNotes = row.notes.toLowerCase().includes(needle);
      const inValues = Object.values(row.values).some((v) =>
        cellToString(v).toLowerCase().includes(needle),
      );
      if (!inTitle && !inNotes && !inValues) return false;
    }
    return filters.every((rule) => matchesFilterRule(row, rule, propMap));
  });

  if (sorts.length === 0) {
    return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  return [...filtered].sort((a, b) => {
    for (const sort of sorts) {
      const prop = propMap.get(sort.propertyId);
      if (!prop) continue;
      const av = getRowPropertyValue(a, prop);
      const bv = getRowPropertyValue(b, prop);
      const dir = sort.direction === 'asc' ? 1 : -1;

      if (prop.type === 'number') {
        const na = av === null || av === '' ? Number.NEGATIVE_INFINITY : Number(av);
        const nb = bv === null || bv === '' ? Number.NEGATIVE_INFINITY : Number(bv);
        if (na !== nb) return (na - nb) * dir;
      } else if (prop.type === 'checkbox') {
        const ba = av ? 1 : 0;
        const bb = bv ? 1 : 0;
        if (ba !== bb) return (ba - bb) * dir;
      } else {
        const sa = cellToString(av).toLowerCase();
        const sb = cellToString(bv).toLowerCase();
        if (sa !== sb) return sa.localeCompare(sb) * dir;
      }
    }
    return a.sortOrder - b.sortOrder;
  });
}

export interface CalendarCell {
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildMonthGrid(year: number, monthIndex: number, todayKey = formatDateKey(new Date())): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const startDate = new Date(year, monthIndex, 1 - startWeekday);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const key = formatDateKey(d);
    cells.push({
      dateKey: key,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: key === todayKey,
    });
  }
  return cells;
}

export function computeColumnSummary(
  rows: DatabaseRowRecord[],
  property: DatabaseProperty,
): string {
  if (rows.length === 0) return '—';
  if (property.type === 'title') return `Count ${rows.length}`;
  if (property.type === 'number') {
    const nums = rows
      .map((r) => Number(r.values[property.id]))
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) return '—';
    const sum = nums.reduce((acc, n) => acc + n, 0);
    return `Sum ${sum.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  if (property.type === 'checkbox') {
    const checked = rows.filter((r) => Boolean(r.values[property.id])).length;
    return `${checked}/${rows.length} checked`;
  }
  const filled = rows.filter((r) => cellToString(r.values[property.id]).trim() !== '').length;
  return `${filled} filled`;
}
