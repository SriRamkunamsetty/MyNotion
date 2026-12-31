/**
 * Core domain types for Notion Mirror.
 */

export type ThemeMode = 'light' | 'dark' | 'system';
export type FontStyle = 'sans' | 'serif' | 'mono';
export type PageSection = 'private' | 'shared' | 'teamspace';
export type PageType = 'doc' | 'database';
export type DatabaseViewType = 'table' | 'board' | 'gallery' | 'calendar' | 'list';

export type PropertyType =
  | 'title'
  | 'text'
  | 'number'
  | 'select'
  | 'multi_select'
  | 'status'
  | 'date'
  | 'person'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone'
  | 'relation';

export interface SelectOption {
  id: string;
  label: string;
  color: 'gray' | 'brown' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red';
}

export interface DatabaseProperty {
  id: string;
  name: string;
  type: PropertyType;
  width?: number;
  visible?: boolean;
  options?: SelectOption[];
  relationDatabaseId?: string;
}

export type FilterOperator =
  | 'contains'
  | 'equals'
  | 'not_equals'
  | 'is_empty'
  | 'is_not_empty'
  | 'gt'
  | 'lt';

export interface DatabaseFilterRule {
  id: string;
  propertyId: string;
  operator: FilterOperator;
  value: string;
}

export interface DatabaseSortRule {
  id: string;
  propertyId: string;
  direction: 'asc' | 'desc';
}

export interface DatabaseViewConfig {
  id: string;
  name: string;
  type: DatabaseViewType;
  groupByPropertyId?: string;
  datePropertyId?: string;
  galleryCardSize?: 'small' | 'medium' | 'large';
  visiblePropertyIds?: string[];
  filters: DatabaseFilterRule[];
  sorts: DatabaseSortRule[];
  searchQuery?: string;
}

export interface DatabaseConfig {
  activeViewId: string;
  properties: DatabaseProperty[];
  views: DatabaseViewConfig[];
}

export interface ProseMirrorNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseMirrorNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export interface PageRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  title: string;
  icon: string;
  coverUrl: string;
  coverPosition: number;
  parentId: string; // "" for root page
  section: PageSection;
  sortOrder: number;
  isFavorite: boolean;
  isArchived: boolean;
  isLocked: boolean;
  fullWidth: boolean;
  smallText: boolean;
  fontStyle: FontStyle;
  pageType: PageType;
  plainText: string;
  contentDoc?: ProseMirrorNode;
  databaseConfig?: DatabaseConfig;
  createdAt: string;
  updatedAt: string;
}

export type CellValue = string | number | boolean | string[] | null;

export interface DatabaseRowRecord {
  id: string;
  workspaceId: string;
  databaseId: string;
  ownerId: string;
  title: string;
  coverUrl: string;
  values: Record<string, CellValue>;
  notes: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommentRecord {
  id: string;
  workspaceId: string;
  pageId: string;
  ownerId: string;
  authorName: string;
  authorPhoto: string;
  body: string;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  pageId: string;
  pageTitle: string;
  actorName: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface WorkspaceRecord {
  id: string;
  ownerId: string;
  name: string;
  icon: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  theme: ThemeMode;
  defaultFont: FontStyle;
  language: string;
  notificationsEnabled: boolean;
  compactSidebar: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ActiveRoute =
  | { kind: 'home' }
  | { kind: 'inbox' }
  | { kind: 'page'; pageId: string };

export type AuthMode = 'loading' | 'signed-out' | 'firebase' | 'demo';

export type SaveStatus = 'saved' | 'saving' | 'error';

export type SettingsTab =
  | 'account'
  | 'profile'
  | 'appearance'
  | 'notifications'
  | 'language'
  | 'workspace'
  | 'members'
  | 'security'
  | 'privacy'
  | 'trash';
