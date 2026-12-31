import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPageTree,
  canMovePage,
  computeReorderedSortOrders,
  getBreadcrumbs,
  getDescendantIds,
} from './hierarchy';
import {
  buildMonthGrid,
  computeColumnSummary,
  filterAndSortRows,
} from './databaseLogic';
import {
  buildSearchSnippet,
  extractHeadings,
  extractPlainText,
  formatEmbedVideoUrl,
  stripUndefinedDeep,
} from './editorText';
import {
  compareFractionalKeys,
  generateKeyBetween,
  generateNKeysBetween,
} from './fractionalIndex';
import { computeRollup, evaluateFormula } from './formulaEngine';
import {
  exportDatabaseToCsv,
  markdownToProseMirror,
  parseCsvToRowInputs,
  proseMirrorToMarkdown,
} from './csvAndMarkdown';
import type { DatabaseProperty, DatabaseRowRecord, PageRecord } from '../types/workspace';

const basePage = (overrides: Partial<PageRecord>): PageRecord => ({
  id: 'p1',
  workspaceId: 'ws',
  ownerId: 'u1',
  title: 'Untitled',
  icon: '📄',
  coverUrl: '',
  coverPosition: 50,
  parentId: '',
  section: 'private',
  sortOrder: 100,
  isFavorite: false,
  isArchived: false,
  isLocked: false,
  fullWidth: false,
  smallText: false,
  fontStyle: 'sans',
  pageType: 'doc',
  plainText: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

test('hierarchy prevents circular parenting and self-parenting', () => {
  const pages = [
    basePage({ id: 'root', title: 'Root' }),
    basePage({ id: 'child', parentId: 'root', title: 'Child' }),
    basePage({ id: 'grand', parentId: 'child', title: 'Grandchild' }),
    basePage({ id: 'other', title: 'Other' }),
  ];

  assert.equal(canMovePage(pages, 'root', 'root'), false);
  assert.equal(canMovePage(pages, 'root', 'child'), false);
  assert.equal(canMovePage(pages, 'root', 'grand'), false);
  assert.equal(canMovePage(pages, 'root', 'other'), true);
  assert.equal(canMovePage(pages, 'grand', ''), true);

  const descendants = getDescendantIds(pages, 'root');
  assert.deepEqual([...descendants].sort(), ['child', 'grand']);
});

test('breadcrumbs and tree build properly ordered hierarchy', () => {
  const pages = [
    basePage({ id: 'a', sortOrder: 200, title: 'Second' }),
    basePage({ id: 'b', sortOrder: 100, title: 'First' }),
    basePage({ id: 'c', parentId: 'b', sortOrder: 100, title: 'Nested' }),
  ];

  const tree = buildPageTree(pages, 'private');
  assert.equal(tree.length, 2);
  assert.equal(tree[0].page.id, 'b');
  assert.equal(tree[0].children[0].page.id, 'c');

  const crumbs = getBreadcrumbs(pages, 'c');
  assert.deepEqual(crumbs.map((p) => p.id), ['b', 'c']);
});

test('computeReorderedSortOrders reorders sibling cleanly', () => {
  const pages = [
    basePage({ id: 'a', sortOrder: 100 }),
    basePage({ id: 'b', sortOrder: 200 }),
    basePage({ id: 'c', sortOrder: 300 }),
  ];
  const updates = computeReorderedSortOrders(pages, 'c', '', 'a', 'before');
  assert.deepEqual(updates.map((u) => u.id), ['c', 'a', 'b']);
  assert.deepEqual(updates.map((u) => u.sortOrder), [100, 200, 300]);
});

test('database filter, sort, calendar grid, and summary work deterministically', () => {
  const props: DatabaseProperty[] = [
    { id: 't', name: 'Name', type: 'title' },
    { id: 's', name: 'Status', type: 'status' },
    { id: 'n', name: 'Points', type: 'number' },
    { id: 'c', name: 'Done', type: 'checkbox' },
  ];
  const rows: DatabaseRowRecord[] = [
    {
      id: 'r1', workspaceId: 'ws', databaseId: 'db', ownerId: 'u',
      title: 'Beta Task', coverUrl: '', values: { s: 'Done', n: 8, c: true },
      notes: '', sortOrder: 100, createdAt: '', updatedAt: '',
    },
    {
      id: 'r2', workspaceId: 'ws', databaseId: 'db', ownerId: 'u',
      title: 'Alpha Task', coverUrl: '', values: { s: 'In progress', n: 3, c: false },
      notes: '', sortOrder: 200, createdAt: '', updatedAt: '',
    },
    {
      id: 'r3', workspaceId: 'ws', databaseId: 'db', ownerId: 'u',
      title: 'Gamma Item', coverUrl: '', values: { s: 'Done', n: 5, c: true },
      notes: '', sortOrder: 300, createdAt: '', updatedAt: '',
    },
  ];

  const filtered = filterAndSortRows(
    rows,
    props,
    [{ id: 'f1', propertyId: 's', operator: 'equals', value: 'Done' }],
    [{ id: 'so1', propertyId: 'n', direction: 'asc' }],
  );
  assert.deepEqual(filtered.map((r) => r.id), ['r3', 'r1']);

  assert.equal(computeColumnSummary(rows, props[2]), 'Sum 16');
  assert.equal(computeColumnSummary(rows, props[3]), '2/3 checked');

  const grid = buildMonthGrid(2026, 0, '2026-01-15');
  assert.equal(grid.length, 42);
  assert.equal(grid.filter((c) => c.isToday).length, 1);
  assert.equal(grid.find((c) => c.isToday)?.dateKey, '2026-01-15');
});

test('editor text extraction, TOC, snippet, and safe video embed URLs', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Title One' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Hello modular block editor world.' }] },
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Section Two' }] },
    ],
  };

  assert.equal(extractPlainText(doc), 'Title One Hello modular block editor world. Section Two');
  assert.deepEqual(
    extractHeadings(doc).map((h) => ({ level: h.level, text: h.text })),
    [
      { level: 1, text: 'Title One' },
      { level: 2, text: 'Section Two' },
    ],
  );
  assert.ok(buildSearchSnippet('Alpha beta gamma delta epsilon', 'gamma', 6).includes('gamma'));
  assert.equal(
    formatEmbedVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  );
  assert.equal(formatEmbedVideoUrl('javascript:alert(1)'), null);
});

test('stripUndefinedDeep preserves non-plain sentinel instances and removes undefined fields', () => {
  class FakeFieldValue {
    _methodName = 'serverTimestamp';
  }
  const sentinel = new FakeFieldValue();
  const date = new Date('2026-01-01T00:00:00.000Z');
  const cleaned = stripUndefinedDeep({
    title: 'Doc',
    empty: undefined,
    nested: { keep: 1, drop: undefined, arr: [{ a: 2, b: undefined }] },
    createdAt: sentinel,
    when: date,
  });

  assert.equal(cleaned.createdAt, sentinel);
  assert.ok(cleaned.createdAt instanceof FakeFieldValue);
  assert.equal(cleaned.when, date);
  assert.equal('empty' in cleaned, false);
  assert.deepEqual(cleaned.nested, { keep: 1, arr: [{ a: 2 }] });
});

test('fractional indexing maintains strict lexicographical order in O(1)', () => {
  const first = generateKeyBetween(null, null);
  const before = generateKeyBetween(null, first);
  const after = generateKeyBetween(first, null);
  const middle = generateKeyBetween(first, after);

  assert.ok(compareFractionalKeys(before, first) < 0);
  assert.ok(compareFractionalKeys(first, middle) < 0);
  assert.ok(compareFractionalKeys(middle, after) < 0);

  const batch = generateNKeysBetween(before, after, 5);
  assert.equal(batch.length, 5);
  for (let i = 1; i < batch.length; i++) {
    assert.ok(compareFractionalKeys(batch[i - 1], batch[i]) < 0);
  }
});

test('sandboxed formula engine and rollups compute safely without eval', () => {
  const props: DatabaseProperty[] = [
    { id: 't', name: 'Name', type: 'title' },
    { id: 'pts', name: 'Points', type: 'number' },
    { id: 'done', name: 'Done', type: 'checkbox' },
  ];
  const row: DatabaseRowRecord = {
    id: 'r1',
    workspaceId: 'ws',
    databaseId: 'db',
    ownerId: 'u',
    title: 'Ship v2',
    coverUrl: '',
    values: { pts: 8, done: true },
    notes: '',
    sortOrder: 100,
    createdAt: '',
    updatedAt: '',
  };
  const row2: DatabaseRowRecord = {
    ...row,
    id: 'r2',
    title: 'Audit',
    values: { pts: 4, done: false },
  };

  assert.equal(evaluateFormula('prop("Points") * 2 + 1', row, props).value, 17);
  assert.equal(evaluateFormula('if(prop("Done"), "Ready", "Open")', row, props).value, 'Ready');
  assert.equal(evaluateFormula('concat(upper(prop("Name")), "!")', row, props).value, 'SHIP V2!');
  assert.equal(evaluateFormula('10 / 0', row, props).value, 0);
  assert.ok(evaluateFormula('unknownFn(1)', row, props).error);

  assert.equal(computeRollup(['r1', 'r2'], [row, row2], 'pts', 'sum'), 12);
  assert.equal(computeRollup(['r1', 'r2'], [row, row2], 'pts', 'avg'), 6);
  assert.equal(computeRollup(['r1', 'r2'], [row, row2], 'done', 'percent_checked'), '50%');
  assert.equal(computeRollup(['r1', 'r2'], [row, row2], 'pts', 'count'), 2);
});

test('CSV export/import and ProseMirror-Markdown conversion roundtrip cleanly', () => {
  const props: DatabaseProperty[] = [
    { id: 't', name: 'Name', type: 'title' },
    { id: 'pts', name: 'Points', type: 'number' },
    { id: 'done', name: 'Done', type: 'checkbox' },
    { id: 'tags', name: 'Tags', type: 'multi_select' },
  ];
  const rows: DatabaseRowRecord[] = [
    {
      id: 'r1',
      workspaceId: 'ws',
      databaseId: 'db',
      ownerId: 'u',
      title: 'Plan, "Launch"',
      coverUrl: '',
      values: { pts: 13, done: true, tags: ['Core', 'Docs'] },
      notes: '',
      sortOrder: 100,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const csv = exportDatabaseToCsv(rows, props);
  const parsed = parseCsvToRowInputs(csv, props);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Plan, "Launch"');
  assert.equal(parsed[0].values.pts, 13);
  assert.equal(parsed[0].values.done, true);
  assert.deepEqual(parsed[0].values.tags, ['Core', 'Docs']);

  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Overview' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Hello ', marks: [] }, { type: 'text', text: 'world', marks: [{ type: 'bold' }] }] },
      { type: 'equation', attrs: { latex: 'E = mc^2' } },
    ],
  };
  const md = proseMirrorToMarkdown('Doc Title', doc);
  assert.ok(md.includes('# Doc Title'));
  assert.ok(md.includes('## Overview'));
  assert.ok(md.includes('**world**'));
  assert.ok(md.includes('E = mc^2'));

  const reimported = markdownToProseMirror('## Sub\n\n- [x] Ship\n\n$$\nE = mc^2\n$$');
  assert.equal(reimported.content?.[0].type, 'heading');
  assert.equal(reimported.content?.[1].type, 'taskList');
  assert.equal(reimported.content?.[2].type, 'equation');
});
