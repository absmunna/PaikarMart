# Content Lifecycle Engine

## 1. Authoritative Time & Lifecycle Model

All lifecycle timestamps (`scheduled_at`, `published_at`, `starts_at`, `expires_at`, `completed_at`, `archived_at`, `deleted_at`) are stored and evaluated in **UTC** on the backend server (`Date.now()` / PostgreSQL `timezone('utc', now())`). The UI renders dates/times localized to the user's browser timezone.

Every canonical record carries a `lifecycleStatus` governed by the state machine in `packages/shared/src/contentPublishing.ts` (`canTransitionLifecycleStatus`) and enforced in `apps/backend/modules/content-lifecycle/lifecycleService.ts`.

---

## 2. Lifecycle Policies by Content Category

Each content type defines its own policy rather than sharing a single global expiry rule:

| Content Type / Category | Default Publish Status | Default Duration | Auto-Expire? | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `text_post`, `photo_post`, `photo_album`, `video_post`, `blog_article`, `product_listing`, `service_listing` | `published` or `active` | `null` (permanent) | No | Ordinary permanent posts remain active indefinitely unless edited, archived, or deleted by owner/moderator. |
| `temporary_photo` (24h Story) | `active` | `24 hours` | Yes (`expiresAt = publishedAt + 24h`) | Disappears from active public feeds and profile timeline upon expiry; owner may inspect or archive before expiry. |
| `service_availability` | `active` | `24 hours` | Yes | Temporary provider availability status. |
| `special_offer`, `discount_campaign`, `wholesale_offer`, `service_promotion` | `active` (or `upcoming` if `startsAt` > now + 15s) | `72h`–`168h` (configurable) | Yes | Promo codes in `retailRoutes.ts` (`evaluateDynamicContentOfferPromo`) fail closed outside `[startsAt, expiresAt]` or when status is not `active`/`published`. |
| `product_demand`, `service_demand`, `looking_for`, `wholesale_requirement`, `job_post` | `open` | `48h`–`336h` | Yes | Transitions to `responses_received` → `under_negotiation` → `partially_fulfilled` → `fulfilled`/`completed`. |
| `event` | `upcoming` | `168h` | Yes | Automatically activates when `startsAt` arrives. |

---

## 3. State Machine & Allowed Transitions

`transitionContentLifecycle` rejects invalid state jumps and records every change in `public.content_activity_logs`:

- `draft` → `scheduled`, `published`, `active`, `upcoming`, `open`, `archived`, `deleted`
- `scheduled` → `published`, `active`, `upcoming`, `open`, `draft`, `paused`, `cancelled`, `archived`, `deleted`
- `upcoming` → `active`, `published`, `paused`, `cancelled`, `expired`, `archived`, `deleted`
- `published` / `active` → `paused`, `expired`, `archived`, `completed`, `deleted`
- `open` → `responses_received`, `under_negotiation`, `partially_fulfilled`, `fulfilled`, `completed`, `expired`, `cancelled`, `archived`, `deleted`
- `responses_received` → `under_negotiation`, `partially_fulfilled`, `fulfilled`, `completed`, `expired`, `cancelled`, `archived`, `deleted`
- `under_negotiation` → `partially_fulfilled`, `fulfilled`, `completed`, `open`, `expired`, `cancelled`, `archived`, `deleted`
- `partially_fulfilled` → `fulfilled`, `completed`, `expired`, `cancelled`, `archived`, `deleted`
- `fulfilled` / `completed` → `open` (explicit owner reopen), `archived`, `deleted`
- `expired` → `open` (deadline extension/reopen), `active` (re-activation), `archived`, `deleted`
- `paused` → `active`, `published`, `open`, `cancelled`, `archived`, `deleted`
- `cancelled` / `archived` → `draft`, `active`, `open`, `deleted`
- `deleted` → terminal state (`[]`, soft-deleted with `deletedAt` and orphaned media flagged for cleanup)

### Demand Completion Guarantees
1. Submitting a comment ("available") **never** completes a demand.
2. Only `POST /api/demands/:contentId/complete` or `POST /api/demands/:contentId/responses/:responseId/status` (with `status: 'accepted'` and `markFulfilled: true`) performed by the owner or moderator transitions the demand to `fulfilled` / `completed`.
3. Once a demand is `fulfilled`, `completed`, `expired`, `cancelled`, `archived`, or `deleted`, both `demandRoutes.ts` (`409 Conflict`) and `contentRepository.createDemandResponse` reject new quote submissions.

---

## 4. Background Job Engine (`apps/backend/modules/content-jobs/`)

`lifecycleJobService.ts` runs `runContentLifecycleSweep(nowMs)` on a 60-second interval (`startContentLifecycleScheduler`) and via admin endpoints (`/api/jobs/content-lifecycle/*`):

1. **Publish Scheduled Content** (`publish_scheduled`) — Re-validates `businessId` membership at publish time; if revoked, transitions content to `paused` and notifies the author.
2. **Activate Upcoming Offers/Events** (`activate_offer`) — Moves `upcoming` → `active` when `startsAt <= nowMs`.
3. **Expire Temporary Content** (`expire_temporary`) — Moves `temporary_photo` / `service_availability` → `expired` when `expiresAt <= nowMs`.
4. **Expire Offers** (`expire_offer`) — Marks `special_offer`, `discount_campaign`, `wholesale_offer`, `service_promotion` → `expired` so promos stop validating at checkout.
5. **Expire Open Demands** (`expire_demand`) — Expires open demands past their deadline without touching already `fulfilled` or `completed` records.
6. **Auto-Archive Expired Content** (`auto_archive`) — Archives expired items after a 7-day (`AUTO_ARCHIVE_GRACE_MS`) grace period.
7. **Cleanup Orphaned Media** (`cleanup_orphaned_media`) — Cleans media references orphaned for >24 hours (`ORPHAN_MEDIA_RETENTION_MS`) after soft deletion.

### Idempotency & Retry Safety
Every sweep step calls `createOrGetIdempotentJob({ jobType, contentId, idempotencyKey })`. Re-running a sweep with the same timestamp/window detects `completed` / `skipped` keys and increments `skippedDuplicates` without repeating transitions or notifications. Failed jobs record `lastError` and can be re-queued via `POST /api/jobs/content-lifecycle/:id/retry`.
