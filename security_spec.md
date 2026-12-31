# Notion Mirror — Security Specification (Phase 0 TDD)

## Data Invariants
1. User profiles (`/users/{userId}`) contain PII (`email`) and are strictly readable and writable only by the authenticated owner (`request.auth.uid == userId`).
2. Workspaces (`/workspaces/{workspaceId}`) require `ownerId == request.auth.uid` on create, read, list, update, and delete.
3. Subcollections (`pages`, `rows`, `comments`, `activity`) enforce the Master Gate: the caller must be verified (`email_verified == true`), `ownerId` must equal `request.auth.uid`, and the parent workspace must exist and belong to the caller.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128 characters.
5. `ownerId`, `workspaceId`, `id`, and `createdAt` are immutable after document creation.
6. All `createdAt` values on create and `updatedAt` values on create/update must equal `request.time`.
7. All string fields enforce explicit `.size()` boundaries; update paths enforce `affectedKeys().hasOnly(...)` allowlists.
8. Blanket `allow list: if isSignedIn()` is forbidden — every `list` rule validates `resource.data.ownerId == request.auth.uid`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Workspace Read**: Request `/workspaces/ws1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-Tenant PII Read**: Authenticated user B reads `/users/userA` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/workspaces/ws1` -> `PERMISSION_DENIED`.
4. **Owner Spoofing on Create**: User A creates `/workspaces/ws1/pages/p1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A creates `/workspaces/ws1/pages/p1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: User A writes `/workspaces/ws1/pages/` with 200-char ID or spaces -> `PERMISSION_DENIED`.
7. **Immutable Owner Rewrite**: User A updates `/workspaces/ws1/pages/p1` changing `ownerId` -> `PERMISSION_DENIED`.
8. **Timestamp Forgery**: User A creates `/workspaces/ws1/comments/c1` with client `createdAt` != `request.time` -> `PERMISSION_DENIED`.
9. **Oversized Payload**: User A creates `/workspaces/ws1/comments/c1` with `body` length 5000 (> 4000) -> `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: User A updates page `title` to integer `12345` -> `PERMISSION_DENIED`.
11. **Unscoped List Query**: User A executes `collection('workspaces')` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
12. **Orphaned Subcollection Record**: User A creates `/workspaces/nonexistent/pages/p1` -> `PERMISSION_DENIED`.
