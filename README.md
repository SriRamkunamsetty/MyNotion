# Notion Mirror

A minimalist, block-based productivity workspace built with React, TypeScript, TipTap (ProseMirror), Tailwind CSS v4, and Firebase (Authentication + Cloud Firestore). It organizes hierarchical pages and subpages, supports structured rich-text editing with slash commands, and provides multi-view databases with light and dark themes.

---

## Table of Contents

- [Features](#features)
  - [Workspace & Navigation](#workspace--navigation)
  - [Block-Based Rich-Text Editor](#block-based-rich-text-editor)
  - [Slash Command Blocks](#slash-command-blocks)
  - [Multi-View Databases](#multi-view-databases)
  - [Search & Quick Navigation](#search--quick-navigation)
  - [Page Customization](#page-customization)
  - [Comments & Activity Inbox](#comments--activity-inbox)
  - [Settings, Export & Trash](#settings-export--trash)
  - [Themes & Responsive Design](#themes--responsive-design)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running Locally](#running-locally)
  - [Local Preview Mode](#local-preview-mode)
- [Environment & Configuration](#environment--configuration)
- [Available Scripts & Checks](#available-scripts--checks)
- [Authentication & Persistence](#authentication--persistence)
- [Firestore Data Model & Security Rules](#firestore-data-model--security-rules)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)

---

## Features

### Workspace & Navigation
- **Multiple workspaces**: Switch between workspaces, rename the active workspace, or create new ones.
- **Hierarchical sidebar**: Organized into **Favorites**, **Private**, **Teamspaces**, and **Shared** sections with nested subpages and expand/collapse toggles.
- **Page management**: Create doc or database pages, rename, duplicate, favorite/unfavorite, archive (move to Trash), restore, permanently delete, and reorder/re-parent pages with circular-parenting protection.
- **Resizable & collapsible sidebar**: Adjust sidebar width, toggle collapse (`Ctrl/Cmd + \`), and use a slide-over drawer on mobile viewports.
- **Home & Inbox views**: Dedicated Home overview with recent pages and an Inbox view for activity items and read/unread tracking.
- **Breadcrumbs**: Displays the current page hierarchy inside the top bar and via the inline breadcrumb block.

### Block-Based Rich-Text Editor
Built with **TipTap v3 / ProseMirror**:
- Structured JSON document storage (`contentDoc`) with automatic plain-text extraction (`plainText`) for fast search indexing.
- Inline text formatting toolbar (bold, italic, underline, strikethrough, inline code, links, text color, and highlights).
- Drag-and-drop block reordering and contextual block actions.
- Placeholder hints, nested lists, task checkboxes, resizable inline tables, and undo/redo history.
- Debounced autosave with save status tracking (`saving`, `saved`, `error`).

### Slash Command Blocks
Type `/` in any document page to filter and insert from 21 blocks across three categories:

| Category | Block | Description |
| --- | --- | --- |
| **Basic blocks** | Text | Plain paragraph writing block |
| | Heading 1 / 2 / 3 | Large, medium, and small section headings |
| | Bulleted list | Unordered bulleted list |
| | Numbered list | Ordered numbered list |
| | To-do list | Interactive task checklist with checkboxes |
| | Toggle list | Collapsible section containing nested content |
| | Quote | Styled blockquote or citation |
| | Divider | Horizontal rule separator |
| | Callout | Highlighted note box with emoji and tone |
| **Advanced blocks** | Code block | Formatted code block |
| | Table | Inline 3×3 table with header row |
| | Block equation | Math/LaTeX display block |
| | Table of contents | Live outline generated from page headings |
| | Synced block | Reusable content container |
| | Breadcrumb | Inline current page hierarchy path |
| **Media & embeds** | Image | Editorial image block |
| | Web bookmark | Link preview card with URL, title, and description |
| | Video embed | Safe YouTube and Vimeo embed card |
| | File attachment | Document attachment reference block |

### Multi-View Databases
Every database page supports five switchable views stored in `databaseConfig`:
- **Table**: Editable cells, column widths, property visibility, and column summaries (e.g., sum of numbers, checked ratio).
- **Board**: Kanban grouping by status/select property (`groupByPropertyId`).
- **Gallery**: Card grid with configurable card sizes (`small`, `medium`, `large`) and optional cover images.
- **Calendar**: 42-cell monthly grid mapped to a date property (`datePropertyId`).
- **List**: Compact scannable row list.

**Supported property types (13)**:
`title`, `text`, `number`, `select`, `multi_select`, `status`, `date`, `person`, `checkbox`, `url`, `email`, `phone`, `relation`.

**Filtering & sorting**:
- Filter operators: `contains`, `equals`, `not_equals`, `is_empty`, `is_not_empty`, `gt`, `lt`.
- Multi-rule ascending/descending sorting and per-view search query.
- **Row detail drawer**: Edit title, cover image, all property values, and free-form row notes, or duplicate/delete rows.

### Search & Quick Navigation
- Global command palette (`Ctrl/Cmd + K`) to jump across pages, inspect search snippets around matched terms, and run quick workspace actions.

### Page Customization
- Page **icon** (emoji) and **cover image** (bundled editorial covers plus adjustable vertical focal position `0–100`).
- **Font styles**: `sans` (Plus Jakarta Sans / Public Sans), `serif` (Source Serif 4), and `mono` (JetBrains Mono).
- Layout toggles: **Small text**, **Full width**, and **Lock page**.

### Comments & Activity Inbox
- Attach comment threads to pages with resolve/reopen and delete controls.
- Automatically logs workspace activity entries (e.g., new comments) in the **Inbox**, with individual and bulk "mark as read" actions.

### Settings, Export & Trash
Tabbed settings modal (`SettingsModal.tsx`) covering:
- **My account**: Display name, email, and sign-out controls.
- **Appearance**: Theme mode (`light`, `dark`, `system`), default font style, and compact sidebar toggle.
- **Notifications**: Notification preferences.
- **Language**: Workspace language preference.
- **Workspace**: Rename active workspace.
- **Members**: Current workspace owner overview.
- **Security**: Account & session security details.
- **Data & privacy**: Full JSON workspace export and local preview reset (in local preview mode).
- **Trash**: View archived pages, restore them, or delete them permanently.

### Themes & Responsive Design
- Centralized CSS design tokens in `src/index.css` using Tailwind CSS v4 with `@custom-variant dark (&:where(.dark, .dark *));`.
- Supports **Light**, **Dark**, and **System** themes persisted per user profile and in `localStorage`.
- Adapts cleanly across desktop, tablet, and mobile screens.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React icons
- **Editor**: TipTap v3 (`@tiptap/react`, `@tiptap/pm`, StarterKit, Underline, TextStyle, Color, Highlight, Link, Image, TaskList, TaskItem, Table suite, Placeholder) + custom React NodeViews (`CustomBlocks.tsx`)
- **Backend / Persistence**: Firebase SDK v13 (Google Auth + Cloud Firestore Enterprise Edition)
- **Testing & Linting**: Node built-in test runner (`node:test`) via `tsx`, TypeScript (`tsc --noEmit`), ESLint 10 with `@firebase/eslint-plugin-security-rules`

---

## Getting Started

### Prerequisites
- **Node.js** 20+ (or compatible runtime supporting `node:test`)
- **npm** (or Bun)
- A configured **Firebase project** with Google Sign-In and Cloud Firestore enabled (config stored in `firebase-applet-config.json`)

### Installation

```bash
npm install
```

### Running Locally

```bash
npm run dev
```

The Vite dev server runs on `http://localhost:3000` (`--host=0.0.0.0`).

### Local Preview Mode
If you want to explore the app without signing in with Google:
- Click **Try local preview** (or **Open workspace**) on the welcome screen, **or**
- Navigate directly to `http://localhost:3000/?autostart=1`.

Local preview seeds starter pages (`Getting Started`, `Project Tracker`, `Q2 Product Specification`, `Weekly Design Sync`, `Engineering Handbook`, and `Editorial Style Guide`) and persists all changes in browser `localStorage`. You can reset starter data at any time from **Settings → Data & privacy**.

---

## Environment & Configuration

Copy `.env.example` if configuring environment variables locally:

```env
# Used if server-side AI features are configured in the hosting environment
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# Hosted application base URL
APP_URL="MY_APP_URL"
```

Firebase client initialization reads directly from `firebase-applet-config.json` and explicitly passes `firestoreDatabaseId` to `getFirestore(app, firebaseConfig.firestoreDatabaseId)`. Do **not** commit private server secrets or service-account keys.

---

## Available Scripts & Checks

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Build production bundle to `dist/` (copies `src/assets/` for static cover images) |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Remove `dist` and `server.js` |
| `npx tsx --test src/lib/workspace.test.ts` | Run unit tests for hierarchy, database filtering/sorting/calendar, text extraction, and Firestore payload sanitization |
| `npx eslint firestore.rules` | Audit Firestore security rules with `@firebase/eslint-plugin-security-rules` |

---

## Authentication & Persistence

- **Google Sign-In**: Implemented via Firebase Auth `signInWithPopup` with `prompt: 'select_account'`. Concurrent sign-in clicks are guarded both at the UI level (`isSigningIn` disables the button with a `"Signing in…"` label) and at the SDK wrapper level (`activePopupSignIn` promise deduplication) to prevent `auth/cancelled-popup-request` errors. Closed, cancelled, and blocked popups are surfaced via non-fatal toast messages.
- **First sign-in workspace seeding**: Creates the user's `/users/{uid}` profile and seeds a starter workspace under `/workspaces/ws_<uidPrefix>` with sample pages, rows, comments, and activity items using a Firestore write batch.
- **Sanitization & server timestamps**: `stripUndefinedDeep()` removes nested `undefined` keys prior to Firestore writes while preserving non-plain object prototypes (such as Firestore `FieldValue` sentinels and `Date` instances). All write helpers attach `createdAt: serverTimestamp()` and `updatedAt: serverTimestamp()` outside the sanitizer so Firestore timestamp security checks always match `request.time`.
- **Error reporting**: `handleFirestoreError()` logs structured JSON diagnostics (`error`, `operationType`, `path`, and non-sensitive `authInfo`) for debugging permission issues, wrapped by a React `ErrorBoundary`.

---

## Firestore Data Model & Security Rules

Defined in `firebase-blueprint.json` and enforced by `firestore.rules` (default-deny global catch-all with verified-email owner checks, strict ID regex validation, field allowlists via `hasAll`/`hasOnly`, immutable ownership/creation fields, and `affectedKeys()` restrictions on updates):

| Collection Path | Entity | Purpose |
| --- | --- | --- |
| `/users/{userId}` | `UserProfile` | Owner-isolated profile and preferences (list disabled) |
| `/workspaces/{workspaceId}` | `Workspace` | Top-level workspace containers owned by `ownerId` |
| `/workspaces/{workspaceId}/pages/{pageId}` | `Page` | Hierarchical doc and database pages |
| `/workspaces/{workspaceId}/rows/{rowId}` | `DatabaseRow` | Records belonging to a database page |
| `/workspaces/{workspaceId}/comments/{commentId}` | `Comment` | Comment threads attached to pages |
| `/workspaces/{workspaceId}/activity/{activityId}` | `ActivityItem` | Inbox notifications and activity logs |

> Review and re-verify `firestore.rules` (including multi-user/collaborator rules if sharing is added later) before deploying broadly to production.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + K` | Open/close global Search & Command Palette |
| `Ctrl/Cmd + \` | Toggle sidebar |
| `Escape` | Close search palette, settings modal, or mobile drawer |
| `/` (inside editor) | Open slash command menu |
| `Ctrl/Cmd + B / I / U` | Bold, italic, underline text |
| `Ctrl/Cmd + Z` | Undo / redo editor history |

---

## Project Structure

```text
├── index.html                          # HTML shell, metadata, Google Fonts
├── metadata.json                       # App metadata
├── vite.config.ts                      # Vite build config (copies src/assets into dist/)
├── tsconfig.json                       # TypeScript configuration
├── eslint.config.js                    # ESLint config including Firestore rules plugin
├── firebase-applet-config.json         # Firebase web client config (includes database ID)
├── firebase-blueprint.json             # Canonical entity & collection JSON schema
├── firestore.rules                     # Hardened Firestore security rules
├── security_spec.md                    # Security specification notes
├── .env.example                        # Environment variable template
└── src/
    ├── main.tsx                        # React entry point
    ├── App.tsx                         # Root layout, auth gate & shell routing
    ├── index.css                       # Tailwind v4 + light/dark design tokens + editor styles
    ├── constants/
    │   └── assets.ts                   # Bundled editorial cover image registry
    ├── assets/images/                  # Local cover images (architecture, alpine, botanical, studio)
    ├── types/
    │   └── workspace.ts                # Core domain types
    ├── data/
    │   └── seedWorkspace.ts            # Starter workspace, doc blocks & sample database records
    ├── stores/
    │   └── WorkspaceContext.tsx        # Central state, auth flow, autosave & shortcuts
    ├── lib/
    │   ├── firebase.ts                 # Firebase initialization, popup guard & error handler
    │   ├── firestoreStore.ts           # Firestore CRUD & batch seeding helpers
    │   ├── hierarchy.ts                # Tree builder, breadcrumbs, cycle guard & sort reordering
    │   ├── databaseLogic.ts            # Filter, sort, summary & calendar grid helpers
    │   ├── editorText.ts               # Plain-text, TOC, snippet, embed URL & stripUndefinedDeep
    │   └── workspace.test.ts           # Unit tests (node:test)
    └── components/
        ├── shell/                      # AuthScreen, TopBar, HomeView, InboxView
        ├── sidebar/                    # Sidebar (sections, nested tree, workspace switcher)
        ├── page/                       # PageHeader (icon, cover, position, title)
        ├── editor/                     # NotionEditor, slashCommands, extensions/CustomBlocks
        ├── database/                   # DatabaseWorkspace, DatabaseViews, DatabaseRowDrawer
        ├── search/                     # SearchPalette (Ctrl/Cmd + K)
        ├── comments/                   # CommentsPanel
        ├── settings/                   # SettingsModal
        └── shared/                     # ErrorBoundary, Toast, ConfirmDialog
```

---

## Troubleshooting

- **Google sign-in popup closed or blocked**: Allow pop-ups for the app origin and click **Continue with Google** once; wait for the `"Signing in…"` state to finish. Alternatively, use **Try local preview**.
- **Firestore `Missing or insufficient permissions`**: Verify you are signed in with a verified Google email, confirm `firestore.rules` is deployed, and ensure `firebase-applet-config.json` specifies the correct `firestoreDatabaseId`.
- **Empty workspace after an earlier interrupted sign-in**: If initial workspace seeding was interrupted after creating the workspace document, simply create a new page or database from the sidebar (it will save normally).
- **Changes not reflected during development**: Restart the dev server if hot module replacement is disabled in your hosting environment.
