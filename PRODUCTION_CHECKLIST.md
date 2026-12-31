# Notion Mirror — Production-Grade Readiness Checklist

Audit updated after production hardening pass.  
Legend: `[x]` implemented & verified in codebase · `[ ]` requires external service, account setup, or backend infrastructure.

---

## 1. Core Workspace & Navigation
- [x] **Multi-workspace switching & creation** (`WorkspaceContext.tsx`, `Sidebar.tsx`)
- [x] **Hierarchical nested pages & subpages** with Favorites, Private, Teamspace, and Shared sections
- [x] **Sidebar drag-and-drop reparenting & reordering** with cycle detection (`canMovePage`, `computeReorderedSortOrders`)
- [x] **O(1) Fractional Indexing engine** (`src/lib/fractionalIndex.ts` — `generateKeyBetween`, `generateNKeysBetween`, unit-tested)
- [x] **Resizable desktop sidebar & responsive mobile drawer**
- [x] **Breadcrumbs, page locking, full-width toggle, small text, and Sans/Serif/Mono typography controls**
- [x] **Live deep-linked page URLs** (`#/home`, `#/inbox`, `#/page/<id>` + `?page=<id>` query support synced with browser hash history)
- [x] **Undo toast for destructive page archival** (restores archived page & descendants with original `parentId` and `isFavorite`)
- [x] **Page icons, cover images, cover repositioning, and Trash (archive/restore/delete)**
- [x] **Global Quick Search (`Ctrl/Cmd+K`)** with contextual snippet extraction
- [x] **Home View & Activity Inbox** with unread badges and mark-as-read

## 2. Block-Based Rich-Text Editor
- [x] **TipTap v3 / ProseMirror AST editor** with persistent structured JSON (`contentDoc`)
- [x] **21 slash-command blocks** across Basic (11), Advanced (6), and Media & Embeds (4)
- [x] **Real KaTeX mathematical equation rendering** (`EquationNode` using `katex.render` with `trust: false` & `katex/dist/katex.min.css`)
- [x] **Clickable Table of Contents jump links** scrolling headings smoothly into view
- [x] **Live Breadcrumb block** rendering real clickable parent hierarchy
- [x] **Custom React NodeViews**: Callout, Toggle, Equation, Bookmark, Video Embed (YouTube/Vimeo allowlist), File Attachment, Table of Contents, Synced Block container, Breadcrumb
- [x] **Drag-and-drop block reordering** inside `NotionEditor.tsx`
- [x] **Safe URL validation** preventing `javascript:` embeds and links
- [x] **Full ProseMirror ↔ Markdown import & export** (`TopBar.tsx` + `src/lib/csvAndMarkdown.ts`)
- [x] **Plain-text extraction & heading indexing** for search and TOC
- [ ] **Real binary file & image uploads** (requires provisioning Cloud Storage/CDN bucket + signed upload rules)
- [ ] **True cross-page live Synced Blocks** (requires backend reference store / shared live listeners across pages)
- [ ] **Live OpenGraph bookmark metadata fetching** (requires a server-side proxy endpoint to bypass CORS securely)

## 3. Multi-View Database Engine
- [x] **5 views from one canonical data source**: Table, Board (Kanban), Gallery, Calendar (42-cell month grid), List
- [x] **13 strongly typed property definitions**: `title`, `text`, `number`, `select`, `multi_select`, `status`, `date`, `person`, `checkbox`, `url`, `email`, `phone`, `relation`
- [x] **Filtering (7 operators), multi-rule sorting, per-view search, and column summaries** (`Sum`, `x/y checked`)
- [x] **Drag-and-drop in Board (status change) & Calendar (date rescheduling)**
- [x] **Database Row Drawer** for editing cover, properties, and notes
- [x] **Sandboxed Formula & Rollup engine** (`src/lib/formulaEngine.ts` — recursive-descent parser/evaluator with zero `eval()`, plus `count`, `sum`, `avg`, `min`, `max`, `percent_checked`, `unique` rollups)
- [x] **RFC-4180 CSV export & import** directly in the database toolbar (`DatabaseWorkspace.tsx` + `src/lib/csvAndMarkdown.ts`)
- [ ] **Two-way relation UI auto-sync** (requires wiring cross-database relation writes inside `DatabaseRowDrawer` + `WorkspaceContext`)
- [ ] **Viewport virtualization** (e.g., TanStack Virtual) for ultra-large databases (10k–100k+ rows)

## 4. Collaboration, Sync & Persistence
- [x] **Page-anchored Comments panel** with create, resolve/reopen, and delete
- [x] **Activity log generation** feeding the Inbox view
- [x] **Dual-mode persistence**: Firebase Cloud Firestore + `localStorage` preview/demo mode
- [x] **Optimistic UI updates & debounced autosave coalescing**
- [x] **Workspace JSON export AND validated JSON import** (`SettingsModal.tsx` → remaps page/row IDs safely, preserves parent hierarchy)
- [ ] **Real-time multi-user collaboration & live cursors** (requires Yjs/Hocuspocus WebSocket server or Firestore `onSnapshot` shared rooms)
- [ ] **Workspace sharing, invites & granular RBAC** (requires `members/{uid}` Firestore collection, invite emails, and updated `firestore.rules`)
- [ ] **Offline-first IndexedDB replica** (full local write queue syncing seamlessly on reconnect)
- [ ] **Page version history & revision restore** (requires `revisions` subcollection & diff UI)
- [ ] **External email/push notifications** (requires email/FCM provider credentials)

## 5. Authentication, Security & Reliability
- [x] **Firebase Google OAuth 2.0 Sign-In** with popup deduplication and safe cancellation handling
- [x] **8-pillar fail-closed `firestore.rules`** (default-deny, verified email check, owner isolation, ID regex hardening, immutability, server timestamp enforcement, allowlisted updates, scoped list queries)
- [x] **Static security rules linting** (`@firebase/eslint-plugin-security-rules` in `eslint.config.js`)
- [x] **Security spec & adversarial test vectors** documented in `security_spec.md`
- [x] **Sentinel-safe deep payload sanitizer** (`stripUndefinedDeep` preserves Firestore `serverTimestamp()` sentinels)
- [x] **Firestore long-polling resilience** (`experimentalForceLongPolling: true`) + bounded offline retry
- [x] **React root `ErrorBoundary` & structured `handleFirestoreError` logging**
- [x] **Popup-safe Vercel security headers** (`COOP: same-origin-allow-popups`, `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`)
- [ ] **Revoke previously exposed GitHub Personal Access Token** *(manual step: GitHub Settings → Developer settings → Personal access tokens)*
- [ ] **Automated Firestore Rules emulator suite** (requires Java + Firebase Local Emulator Suite in CI)
- [ ] **Additional auth providers & account deletion** (Email/Password, Magic Link, GitHub OAuth)
- [ ] **External error monitoring & uptime alerting** (e.g., Sentry DSN)

## 6. Design System, Accessibility & PWA
- [x] **Light, Dark, and System theme modes** with centralized CSS custom properties (`@import "tailwindcss"`)
- [x] **Editorial typography pairing** (`Plus Jakarta Sans`, `Source Serif 4`, `JetBrains Mono`)
- [x] **Responsive desktop, tablet, and mobile drawer layouts**
- [x] **Settings modal** (Account, Profile, Appearance, Notifications, Language, Workspace, Members, Security, Privacy, Trash)
- [x] **Custom SVG favicon & Web App Manifest** (`/public/favicon.svg`, `/public/manifest.webmanifest`, linked in `index.html`)
- [x] **HTML metadata synced** (`<title>`, description, OpenGraph, Twitter card, `theme-color`)
- [ ] **Full multi-language i18n translation bundles** (language preference is persisted; UI strings currently English)
- [ ] **Service worker offline app-shell caching** (for full offline installability beyond manifest)
- [ ] **Automated WCAG AA contrast & screen-reader regression audit**

## 7. Build, Testing, CI & Vercel Deployment
- [x] **Vercel deployment config** (`/vercel.json` + `/.vercelignore`)
- [x] **Code splitting via `React.lazy` + `Suspense`** for Editor, Database, Comments, Search, and Settings bundles
- [x] **Pure-logic unit test suite** (`src/lib/workspace.test.ts` — 9 tests covering hierarchy, DB logic, editor text, sentinel sanitizer, fractional indexing, formulas/rollups, CSV & Markdown roundtrips)
- [x] **Test & combined check npm scripts** (`npm test`, `npm run check`)
- [x] **GitHub Actions CI workflow** (`/.github/workflows/ci.yml` — type check, unit tests, production build)
- [x] **Production Vite asset copy plugin** (`copy-unbundled-src-assets` ensures cover images resolve in `dist/`)
- [ ] **Push updated files to `SriRamkunamsetty/MyNotion` and import into Vercel** *(manual step — use fresh Git credentials or GitHub web/desktop)*
- [ ] **Add Vercel domain to Firebase Authorized Domains** *(required after first deploy: Firebase Console → Authentication → Settings → Authorized domains)*
- [ ] **Add React/TypeScript ESLint plugin config** (currently `eslint.config.js` lints Firestore rules only)
- [ ] **Playwright E2E regression suite in CI**
- [ ] **Optional: migrate `firebase-applet-config.json` to `VITE_FIREBASE_*` env vars** if maintaining separate staging & production Firebase projects
- [ ] **Optional: remove unused template deps** (`@google/genai`, `express`, `dotenv`, `@types/express`) when moving permanently outside AI Studio
