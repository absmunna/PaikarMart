# Content Publishing API Reference

All routes are mounted under both `/api/...` and `/api/v1/...` in `apps/backend/server.ts`. Authenticated routes require a valid Firebase ID token in `Authorization: Bearer <token>`.

---

## 1. Content Types (`apps/backend/modules/content-types/contentTypeRoutes.ts`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/content-types` | Optional | Lists categories (`social`, `commerce`, `services`, `demand`, `media`, `other`) and `CONTENT_TYPE_REGISTRY` definitions filtered by user permissions when authenticated. Optional `?category=` query filter. |
| `GET` | `/api/content-types/:type` | Optional | Returns a single `ContentTypeDefinition` or `404`. |

---

## 2. Canonical Content CRUD & Feeds (`apps/backend/modules/content/contentRoutes.ts`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/content/feed` | Optional | Lists active, visible content projections for `?surface=social_feed` (default). Supports `?contentType=`, `?category=`, `?limit=` (1–100). |
| `GET` | `/api/content/surface/:surface` | Optional | Returns active records distributed to `:surface` (`marketplace`, `services_hub`, `demand_board`, `offers_hub`, `creator_hub`, `explore_feed`, etc.). |
| `GET` | `/api/content/mine` | Required | Lists all non-deleted content authored by the authenticated user (including `draft`, `scheduled`, `expired`, `archived`). Supports `?status=`. |
| `GET` | `/api/content/user/:userId` | Optional | Lists visible content authored by `:userId` respecting viewer visibility rules. |
| `GET` | `/api/content/:id` | Optional | Returns a single content record. Enforces visibility (`403` if private/unauthorized, `404` if deleted). Includes `activityLogs` for owner/moderator. |
| `POST` | `/api/content` | Required | Validates input (`validateUniversalContentInput`), checks permissions + `businessId` membership, enriches YouTube URLs if present, checks real orders for `verifiedPurchase`, computes UTC lifecycle timings, and creates canonical record (`mode: 'publish' \| 'draft' \| 'schedule'`). |
| `POST` | `/api/content/draft` | Required | Shorthand for `POST /api/content` forced into `mode: 'draft'`. |
| `PATCH` | `/api/content/:id` | Required (Owner/Mod) | Updates title, summary, body, visibility, `structuredPayload`, `mediaUrls`, `businessId`, `expiresAt`, or `surfaces`. Appends audit entry. |
| `POST` | `/api/content/:id/publish` | Required (Owner/Mod) | Transitions a draft or scheduled item into its active publish status (`published`, `active`, `open`, or `upcoming`), re-checking business authorization. |
| `POST` | `/api/content/:id/schedule` | Required (Owner/Mod) | Transitions content to `scheduled` with future UTC `scheduledAt`. |
| `POST` | `/api/content/:id/lifecycle` | Required (Owner/Mod) | Transitions `lifecycleStatus` using `canTransitionLifecycleStatus` state machine (`paused`, `open`, `expired`, etc.). |
| `POST` | `/api/content/:id/archive` | Required (Owner/Mod) | Transitions content to `archived` (`archivedAt = nowUTC`). |
| `DELETE` | `/api/content/:id` | Required (Owner/Mod) | Soft-deletes content (`lifecycleStatus = 'deleted'`, `deletedAt = nowUTC`) and marks linked media for deferred orphan cleanup. |
| `POST` | `/api/content/:id/analytics` | Optional | Records engagement event (`paikarmart_view`, `youtube_embed_play`, `youtube_external_click`, `product_click`, `demand_response`, `offer_apply`). |
| `GET` | `/api/content/:id/analytics` | Optional | Returns aggregated PaikarMart engagement summary for `:id`. |

---

## 3. Demand Proposals & Fulfillment (`apps/backend/modules/content-demand/demandRoutes.ts`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/demands/open` | Optional | Lists active, non-fulfilled, non-expired demands. Optional `?domain=all \| services \| products`. |
| `POST` | `/api/demands/:contentId/responses` | Required | Submits supplier/provider quote (`message`, optional `proposedPriceBdt`, `deliveryEta`, `taggedProductId`). Rejects self-responses (`400`) and closed/fulfilled/expired demands (`409`). |
| `GET` | `/api/demands/:contentId/responses` | Required | Owner/moderator sees all quotes; responder sees only their own submitted quote. |
| `POST` | `/api/demands/:contentId/responses/:responseId/status` | Required (Owner/Mod) | Updates quote to `shortlisted`, `accepted`, or `rejected`. Accepted quotes move demand to `under_negotiation` (or `fulfilled` if `markFulfilled: true`). |
| `POST` | `/api/demands/:contentId/complete` | Required (Owner/Mod) | Marks demand `fulfilled` (default) or `completed`, stopping further proposals and removing it from `/api/demands/open`. |

---

## 4. Composer AI Endpoints (`apps/backend/modules/composer-ai/composerAiRoutes.ts`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/composer-ai/status` | Required | Returns `portalAllowed`, `preferredProvider`, connected providers (redacted hints only), `hasUsableAiProvider`, and daily token usage/quota status. |
| `POST` | `/api/composer-ai/generate` | Required | Executes `generate_draft`, `generate_title`, `summarize`, `suggest_tags`, `generate_offer_cta`, `extract_demand_requirements`. |
| `POST` | `/api/composer-ai/improve` | Required | Executes `improve_clarity` or `improve_persuasion` (`mode`). |
| `POST` | `/api/composer-ai/translate` | Required | Executes `translate_bn` or `translate_en` (`targetLanguage`). |
| `POST` | `/api/composer-ai/suggest-category` | Required | Recommends `suggestedContentType` from `CONTENT_TYPE_REGISTRY` + tags. |
| `POST` | `/api/composer-ai/analyze-content` | Required | Returns `completenessScore` and `missingFields` advice. |

---

## 5. Lifecycle Background Jobs (`apps/backend/modules/content-jobs/jobRoutes.ts`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/jobs/content-lifecycle/status` | Moderator / Admin | Lists recent idempotent job records and aggregate counts (`total`, `completed`, `failed`, `pending`). |
| `POST` | `/api/jobs/content-lifecycle/run` | Moderator / Admin | Executes `runContentLifecycleSweep(nowMs)` on demand. Accepts optional `nowIso` for controlled verification sweeps. |
| `POST` | `/api/jobs/content-lifecycle/:id/retry` | Moderator / Admin | Resets a failed job to `pending` and re-runs the lifecycle sweep. |
