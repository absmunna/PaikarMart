# Content Permissions & Security Enforcement

Security and ownership rules are defined in `packages/shared/src/contentPublishing.ts`, enforced server-side in `apps/backend/modules/content-permissions/permissionService.ts`, and backed by Supabase RLS in `supabase/migrations/20261202_universal_content_publishing.sql`.

---

## 1. Permission Keys (`ContentPermissionKey`)

| Permission Key | Description | Default Holders |
| :--- | :--- | :--- |
| `content.create` | Create new content drafts or posts | All authenticated users |
| `content.publish` | Publish personal posts, stories, reviews, demands | All authenticated users |
| `content.schedule` | Schedule content for future UTC publication | All authenticated users |
| `content.archive` | Archive own content | All authenticated users |
| `content.delete` | Soft-delete own content | All authenticated users |
| `content.publish.product` | Publish product listings | All authenticated users |
| `content.publish.service` | Publish service listings | All authenticated users |
| `content.publish.article` | Publish blog, news, and educational articles | All authenticated users |
| `content.publish.offer` | Publish offers/discounts (with verified business context when `businessId` is set) | All authenticated users |
| `content.use_ai` | Access `composer-ai` capability endpoints | All authenticated users (subject to `ai-connect` toggle & quota) |
| `content.use_external_ai` | Share private/restricted drafts with external AI (requires explicit per-request `consentGranted`) | All authenticated users |
| `content.manage.business` | Publish and manage content under a business store context | Approved vendors & admins |
| `content.manage.jobs` | Inspect, trigger, and retry background lifecycle sweep jobs | `moderator`, `admin`, `super_admin` |
| `content.moderate` | Moderate flagged content and override visibility for review | `moderator`, `admin`, `super_admin` |

---

## 2. Server-Side Ownership & Access Rules

1. **Authentication Mandatory for Mutations**: Every create, edit, publish, schedule, archive, delete, AI, and demand-proposal route runs `requireFirebaseAuth`.
2. **Owner / Moderator Enforcement (`isContentOwnerOrModerator`)**:
   - `PATCH /api/content/:id`, `POST /api/content/:id/publish`, `POST /api/content/:id/schedule`, `POST /api/content/:id/lifecycle`, `POST /api/content/:id/archive`, `DELETE /api/content/:id`, `POST /api/demands/:contentId/complete`, and `POST /api/demands/:contentId/responses/:responseId/status` return HTTP `403` if the caller is neither `record.authorUid` nor a privileged moderator/admin.
3. **Business Context Verification (`verifyBusinessContextAccess`)**:
   - Ordinary personal posts do not require a business ID.
   - When `businessId` is supplied, the backend verifies store ownership (`stores.owner_id = profileId`) or an `active` row in `vendor_memberships` (plus in-memory membership map in test/fallback mode).
   - Scheduled business posts re-run `verifyBusinessContextAccess` inside `runContentLifecycleSweep` when the scheduled time arrives; if membership was revoked/suspended, publishing halts, the record transitions to `paused`, and the author is notified.
4. **Viewer Visibility Enforcement (`isContentVisibleToViewer`)**:
   - `deleted` records are never returned (`404`).
   - Non-approved moderation statuses, non-active lifecycle statuses (`draft`, `scheduled`, `expired`, `archived`, `paused`, `cancelled`), and past `expiresAt` items are hidden from all non-owner/non-moderator callers.
   - `visibility === 'private'` is accessible only to the owner (and privileged moderators/admins), preventing leakage across `/api/content/feed`, `/api/content/surface/:surface`, `/api/feed`, and `/api/demands/open`.
   - `visibility === 'business_only'` restricts viewing to vendor/business-authorized accounts and the owner.
5. **Upload & External URL Hygiene**:
   - All `mediaUrl` / `mediaUrls` and avatars pass `isSafeMediaUrl` before persistence.
   - External video links pass strict YouTube hostname allowlist parsing (`youtube.com`, `youtu.be`, `youtube-nocookie.com`).
   - `verifiedPurchase` is never accepted from request bodies; it is derived exclusively on the server via `verifyUserPurchasedProduct`.
