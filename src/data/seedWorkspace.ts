import { GENERATED_COVERS } from '../constants/assets';
import { formatDateKey } from '../lib/databaseLogic';
import { extractPlainText } from '../lib/editorText';
import type {
  ActivityRecord,
  CommentRecord,
  DatabaseConfig,
  DatabaseRowRecord,
  PageRecord,
  ProseMirrorNode,
  WorkspaceRecord,
} from '../types/workspace';

export interface SeedBundle {
  workspace: WorkspaceRecord;
  pages: PageRecord[];
  rows: DatabaseRowRecord[];
  comments: CommentRecord[];
  activity: ActivityRecord[];
}

function addDaysIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatDateKey(d);
}

export function createDefaultDatabaseConfig(title = 'Items'): DatabaseConfig {
  return {
    activeViewId: 'view_table',
    properties: [
      { id: 'prop_title', name: 'Name', type: 'title', width: 290, visible: true },
      {
        id: 'prop_status',
        name: 'Status',
        type: 'status',
        width: 160,
        visible: true,
        options: [
          { id: 'opt_not_started', label: 'Not started', color: 'gray' },
          { id: 'opt_in_progress', label: 'In progress', color: 'blue' },
          { id: 'opt_review', label: 'In review', color: 'yellow' },
          { id: 'opt_done', label: 'Done', color: 'green' },
        ],
      },
      {
        id: 'prop_priority',
        name: 'Priority',
        type: 'select',
        width: 120,
        visible: true,
        options: [
          { id: 'opt_high', label: 'High', color: 'red' },
          { id: 'opt_med', label: 'Medium', color: 'orange' },
          { id: 'opt_low', label: 'Low', color: 'gray' },
        ],
      },
      {
        id: 'prop_tags',
        name: 'Tags',
        type: 'multi_select',
        width: 170,
        visible: true,
        options: [
          { id: 'tag_design', label: 'Design', color: 'purple' },
          { id: 'tag_eng', label: 'Engineering', color: 'blue' },
          { id: 'tag_docs', label: 'Docs', color: 'brown' },
          { id: 'tag_research', label: 'Research', color: 'green' },
        ],
      },
      { id: 'prop_due', name: 'Due date', type: 'date', width: 140, visible: true },
      { id: 'prop_owner', name: 'Assignee', type: 'person', width: 150, visible: true },
      { id: 'prop_points', name: 'Estimate', type: 'number', width: 110, visible: true },
      { id: 'prop_ready', name: 'Reviewed', type: 'checkbox', width: 100, visible: true },
    ],
    views: [
      { id: 'view_table', name: `All ${title}`, type: 'table', filters: [], sorts: [] },
      {
        id: 'view_board',
        name: 'Board',
        type: 'board',
        groupByPropertyId: 'prop_status',
        filters: [],
        sorts: [],
      },
      {
        id: 'view_gallery',
        name: 'Gallery',
        type: 'gallery',
        galleryCardSize: 'medium',
        filters: [],
        sorts: [],
      },
      {
        id: 'view_calendar',
        name: 'Calendar',
        type: 'calendar',
        datePropertyId: 'prop_due',
        filters: [],
        sorts: [],
      },
      { id: 'view_list', name: 'List', type: 'list', filters: [], sorts: [] },
    ],
  };
}

export function createSeedWorkspace(ownerId: string, ownerName = 'Workspace Owner'): SeedBundle {
  const now = new Date().toISOString();
  const wsId = 'ws_main';

  const welcomeDoc: ProseMirrorNode = {
    type: 'doc',
    content: [
      {
        type: 'callout',
        attrs: { emoji: '📘', tone: 'default' },
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Welcome to your workspace. Type ' },
              { type: 'text', marks: [{ type: 'code' }], text: '/' },
              { type: 'text', text: ' anywhere to insert headings, to-dos, callouts, toggles, tables, code blocks, equations, or bookmarks.' },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Getting oriented' }],
      },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Explore the hierarchical sidebar and nested subpages' }] }],
          },
          {
            type: 'taskItem',
            attrs: { checked: false },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Select any text to open the inline formatting toolbar' }] }],
          },
          {
            type: 'taskItem',
            attrs: { checked: false },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Open Project Tracker to switch between Table, Board, Gallery, Calendar, and List views' }] }],
          },
          {
            type: 'taskItem',
            attrs: { checked: false },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Press Ctrl/Cmd + K to jump to any page or run quick actions' }] }],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Workspace principles' }],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Every document is structured around calm typography, clear hierarchy, and direct manipulation. Use the handle on the left of any block to drag, reorder, duplicate, or turn it into another block type.' },
        ],
      },
      {
        type: 'toggle',
        attrs: { summary: 'Keyboard shortcuts reference', open: false },
        content: [
          {
            type: 'bulletList',
            content: [
              { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: '/' }, { type: 'text', text: ' — Open slash command menu' }] }] },
              { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'Ctrl/Cmd + K' }, { type: 'text', text: ' — Quick search & command palette' }] }] },
              { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'Ctrl/Cmd + B / I / U' }, { type: 'text', text: ' — Bold, italic, underline' }] }] },
              { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'Ctrl/Cmd + Z' }, { type: 'text', text: ' — Undo and redo history' }] }] },
            ],
          },
        ],
      },
      {
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Clear writing is clear thinking made visible.' }],
          },
        ],
      },
      {
        type: 'tableOfContents',
      },
    ],
  };

  const specDoc: ProseMirrorNode = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Overview' }] },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'This document outlines our Q2 design and architecture priorities, pairing structured requirements with measurable editorial milestones.',
          },
        ],
      },
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Deliverables' }] },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Milestone' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Owner' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Target' }] }] },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Design token audit' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Elena R.' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Week 2' }] }] },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Block drag-and-drop polish' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Marcus T.' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Week 4' }] }] },
            ],
          },
        ],
      },
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Reference implementation' }] },
      {
        type: 'codeBlock',
        attrs: { language: 'typescript' },
        content: [
          {
            type: 'text',
            text: `export function calculateCycleTime(startedAt: string, closedAt: string): number {\n  const ms = new Date(closedAt).getTime() - new Date(startedAt).getTime();\n  return Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24)));\n}`,
          },
        ],
      },
      {
        type: 'equation',
        attrs: { latex: 'E = mc^2 \\quad \\text{or} \\quad \\text{Velocity} = \\frac{\\sum \\text{Completed Points}}{\\text{Sprint Days}}' },
      },
    ],
  };

  const notesDoc: ProseMirrorNode = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Agenda' }] },
      {
        type: 'orderedList',
        content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Review progress on editor formatting toolbar' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Walk through multi-view database filtering' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Align on mobile drawer interactions' }] }] },
        ],
      },
      { type: 'horizontalRule' },
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Action items' }] },
      {
        type: 'taskList',
        content: [
          { type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Publish updated typography spacing guide' }] }] },
          { type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Verify dark mode contrast across all database views' }] }] },
        ],
      },
    ],
  };

  const handbookDoc: ProseMirrorNode = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'How our team writes specifications, reviews proposals, and ships calm, dependable software.' }],
      },
      {
        type: 'bookmark',
        attrs: {
          url: 'https://www.notion.so/',
          title: 'Workspace Design Reference',
          description: 'Editorial hierarchy, neutral canvas tones, and direct-manipulation block workflows.',
        },
      },
      {
        type: 'syncedBlock',
        attrs: { sourceLabel: 'Shared team notice' },
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Async design reviews close every Thursday at 15:00 UTC.' }],
          },
        ],
      },
    ],
  };

  const pages: PageRecord[] = [
    {
      id: 'page_welcome',
      workspaceId: wsId,
      ownerId,
      title: 'Getting Started',
      icon: '📘',
      coverUrl: GENERATED_COVERS.architecture,
      coverPosition: 45,
      parentId: '',
      section: 'private',
      sortOrder: 100,
      isFavorite: true,
      isArchived: false,
      isLocked: false,
      fullWidth: false,
      smallText: false,
      fontStyle: 'sans',
      pageType: 'doc',
      plainText: extractPlainText(welcomeDoc),
      contentDoc: welcomeDoc,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'page_projects_db',
      workspaceId: wsId,
      ownerId,
      title: 'Project Tracker',
      icon: '📊',
      coverUrl: GENERATED_COVERS.alpine,
      coverPosition: 50,
      parentId: '',
      section: 'private',
      sortOrder: 200,
      isFavorite: true,
      isArchived: false,
      isLocked: false,
      fullWidth: true,
      smallText: false,
      fontStyle: 'sans',
      pageType: 'database',
      plainText: 'Project Tracker database tasks sprints roadmap deliverables table board gallery calendar list',
      databaseConfig: createDefaultDatabaseConfig('Projects'),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'page_spec',
      workspaceId: wsId,
      ownerId,
      title: 'Q2 Product Specification',
      icon: '🧭',
      coverUrl: GENERATED_COVERS.studio,
      coverPosition: 50,
      parentId: 'page_welcome',
      section: 'private',
      sortOrder: 100,
      isFavorite: false,
      isArchived: false,
      isLocked: false,
      fullWidth: false,
      smallText: false,
      fontStyle: 'serif',
      pageType: 'doc',
      plainText: extractPlainText(specDoc),
      contentDoc: specDoc,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'page_meeting_notes',
      workspaceId: wsId,
      ownerId,
      title: 'Weekly Design Sync',
      icon: '🗒️',
      coverUrl: '',
      coverPosition: 50,
      parentId: 'page_spec',
      section: 'private',
      sortOrder: 100,
      isFavorite: false,
      isArchived: false,
      isLocked: false,
      fullWidth: false,
      smallText: false,
      fontStyle: 'sans',
      pageType: 'doc',
      plainText: extractPlainText(notesDoc),
      contentDoc: notesDoc,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'page_handbook',
      workspaceId: wsId,
      ownerId,
      title: 'Engineering Handbook',
      icon: '📚',
      coverUrl: GENERATED_COVERS.botanical,
      coverPosition: 50,
      parentId: '',
      section: 'teamspace',
      sortOrder: 100,
      isFavorite: false,
      isArchived: false,
      isLocked: false,
      fullWidth: false,
      smallText: false,
      fontStyle: 'sans',
      pageType: 'doc',
      plainText: extractPlainText(handbookDoc),
      contentDoc: handbookDoc,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'page_shared_notes',
      workspaceId: wsId,
      ownerId,
      title: 'Editorial Style Guide',
      icon: '🌿',
      coverUrl: '',
      coverPosition: 50,
      parentId: '',
      section: 'shared',
      sortOrder: 100,
      isFavorite: false,
      isArchived: false,
      isLocked: false,
      fullWidth: false,
      smallText: false,
      fontStyle: 'serif',
      pageType: 'doc',
      plainText: 'Tone of voice, typographic clarity, and calm editorial standards across product docs.',
      contentDoc: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Use plain, concise sentences. Reserve bold emphasis for key decisions and keep tables compact with aligned numeric columns.' },
            ],
          },
        ],
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  const rows: DatabaseRowRecord[] = [
    {
      id: 'row_1',
      workspaceId: wsId,
      databaseId: 'page_projects_db',
      ownerId,
      title: 'Refine block drag-and-drop handles',
      coverUrl: GENERATED_COVERS.architecture,
      values: {
        prop_status: 'In progress',
        prop_priority: 'High',
        prop_tags: ['Engineering', 'Design'],
        prop_due: addDaysIso(2),
        prop_owner: 'Marcus T.',
        prop_points: 5,
        prop_ready: false,
      },
      notes: 'Ensure hover handle positions align cleanly on headings, callouts, and nested list items.',
      sortOrder: 100,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'row_2',
      workspaceId: wsId,
      databaseId: 'page_projects_db',
      ownerId,
      title: 'Publish dual-theme contrast audit',
      coverUrl: GENERATED_COVERS.alpine,
      values: {
        prop_status: 'Done',
        prop_priority: 'Medium',
        prop_tags: ['Design', 'Docs'],
        prop_due: addDaysIso(-2),
        prop_owner: 'Elena R.',
        prop_points: 3,
        prop_ready: true,
      },
      notes: 'Verified hairline borders and secondary ink across light and dark workspace surfaces.',
      sortOrder: 200,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'row_3',
      workspaceId: wsId,
      databaseId: 'page_projects_db',
      ownerId,
      title: 'Keyboard navigation in slash menu',
      coverUrl: GENERATED_COVERS.studio,
      values: {
        prop_status: 'In review',
        prop_priority: 'High',
        prop_tags: ['Engineering'],
        prop_due: addDaysIso(5),
        prop_owner: 'Devon K.',
        prop_points: 3,
        prop_ready: true,
      },
      notes: 'Support ArrowUp, ArrowDown, Enter, Escape, and real-time group filtering.',
      sortOrder: 300,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'row_4',
      workspaceId: wsId,
      databaseId: 'page_projects_db',
      ownerId,
      title: 'Research nested page search ranking',
      coverUrl: GENERATED_COVERS.botanical,
      values: {
        prop_status: 'Not started',
        prop_priority: 'Low',
        prop_tags: ['Research'],
        prop_due: addDaysIso(9),
        prop_owner: 'Sora L.',
        prop_points: 2,
        prop_ready: false,
      },
      notes: 'Prioritize title matches over body text matches in the command palette.',
      sortOrder: 400,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'row_5',
      workspaceId: wsId,
      databaseId: 'page_projects_db',
      ownerId,
      title: 'Mobile sidebar drawer gesture polish',
      coverUrl: '',
      values: {
        prop_status: 'Not started',
        prop_priority: 'Medium',
        prop_tags: ['Design', 'Engineering'],
        prop_due: addDaysIso(12),
        prop_owner: 'Elena R.',
        prop_points: 5,
        prop_ready: false,
      },
      notes: 'Keep top bar compact and make all controls comfortable for touch targets.',
      sortOrder: 500,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const comments: CommentRecord[] = [
    {
      id: 'comment_1',
      workspaceId: wsId,
      pageId: 'page_welcome',
      ownerId,
      authorName: ownerName,
      authorPhoto: '',
      body: 'Let us keep this guide concise so new teammates can start editing within a minute.',
      resolved: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const activity: ActivityRecord[] = [
    {
      id: 'act_1',
      workspaceId: wsId,
      ownerId,
      pageId: 'page_welcome',
      pageTitle: 'Getting Started',
      actorName: ownerName,
      message: 'commented on Getting Started',
      read: false,
      createdAt: now,
    },
    {
      id: 'act_2',
      workspaceId: wsId,
      ownerId,
      pageId: 'page_projects_db',
      pageTitle: 'Project Tracker',
      actorName: 'Elena R.',
      message: 'marked "Publish dual-theme contrast audit" as Done',
      read: false,
      createdAt: now,
    },
  ];

  return {
    workspace: {
      id: wsId,
      ownerId,
      name: 'Personal Workspace',
      icon: 'N',
      createdAt: now,
      updatedAt: now,
    },
    pages,
    rows,
    comments,
    activity,
  };
}
