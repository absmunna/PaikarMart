# Universal Content Publishing Architecture

## 1. Overview

PaikarMart's Universal Content Publishing System unifies social posts, commerce listings, offers, service listings, buyer/service demands, articles, jobs, events, and YouTube review embeds under one canonical publishing pipeline:

```text
One Account → One Universal Composer → Dynamic Content-Type Registry → AI Connect Gateway → Smart Lifecycle Engine → Policy-Based Surface Distribution
```

Rather than building separate composers per portal or duplicating records per feed, PaikarMart stores one canonical content record (`public.contents`) and projects it dynamically to authorized portals (`social_feed`, `profile_timeline`, `marketplace`, `services_hub`, `demand_board`, `offers_hub`, `creator_hub`, `explore_feed`).

---

## 2. Entry Points & UI Restrictions

- **Primary Default Entry Point**: `apps/frontend/src/portals/community/social-feed/components/PostComposer.tsx` at the top of `SocialPortal.tsx`. Clicking the prompt bar, quick action chips (`Photo`, `Video`, `Product`, `Service`, `Offer`, `Demand`, `YouTube`, `24h Story`), or `More` opens `UniversalComposerModal.tsx` pre-focused on the requested content type.
- **No Duplicate Composers**: `ProfilePortal.tsx` does **not** render a permanent Composer. Instead, it renders published posts plus a `Published` / `Drafts & Archive` owner management toggle backed by `GET /api/content/mine` and `FeedPostCard` lifecycle controls (`Publish now`, `Archive content`, `Delete content`).
- **Preserved Navigation**: Existing `BottomNav` tabs (`Home`, `Shop`, `Explore`, `Services`, `Transit`) and all existing routes (`/account`, `/settings`, `/portal/profile`, etc.) remain unchanged.

---

## 3. Shared Single Source of Truth (`@paikarmart/shared`)

`packages/shared/src/contentPublishing.ts` (re-exported via `packages/shared/src/index.ts`) serves both backend and frontend:

| Export | Purpose |
| :--- | :--- |
| `CONTENT_TYPE_REGISTRY` / `listContentTypeDefinitions()` | Extensible registry of 45+ content type definitions across 6 categories (`social`, `commerce`, `services`, `demand`, `media`, `other`). |
| `CONTENT_CATEGORY_LABELS` | Bilingual (`en` / `bn`) category labels for UI selectors and filtering. |
| `canTransitionLifecycleStatus(from, to)` | Authoritative finite-state transition table preventing illegal lifecycle jumps. |
| `resolveEligibleSurfacesForContent(...)` | Pure policy resolver deciding which portal surfaces may display a record given its type, visibility, moderation status, lifecycle status, and UTC `expiresAt`. |
| `parseAndValidateYouTubeUrl(rawUrl)` | Strict allowlist parser (`youtube.com`, `youtu.be`, `youtube-nocookie.com`) returning canonical `watch`/`shorts`, `youtube-nocookie.com/embed/...`, and `i.ytimg.com` thumbnail URLs. |
| `validateUniversalContentInput(input, nowMs)` | Shared validation used by both the modal client pre-check and `POST /api/content`. |

### Content Categories in `CONTENT_TYPE_REGISTRY`

- **Social (`social`)**: `text_post`, `photo_post`, `photo_album`, `temporary_photo`, `video_post`, `reels_short_video`, `poll`, `personal_update`, `announcement` (plus legacy alias `story_moment`)
- **Commerce (`commerce`)**: `product_listing`, `product_collection`, `shop_update`, `special_offer`, `discount_campaign`, `wholesale_offer`, `product_review`, `availability_update` (plus legacy aliases `offer_promo`, `product_wholesale`)
- **Services (`services`)**: `service_listing`, `local_service`, `booking_service`, `service_request`, `service_availability`, `service_promotion`
- **Demand & Requirements (`demand`)**: `product_demand`, `service_demand`, `looking_for`, `wholesale_requirement`, `rental_requirement`, `job_requirement`, `community_request`, `recommendation_request` (plus legacy alias `demand_bulk`)
- **Media & Publishing (`media`)**: `blog_article`, `news_article`, `educational_article`, `youtube_review`, `youtube_video`, `video_review`, `tutorial`, `document_file`
- **Other (`other`)**: `job_post`, `event`, `public_announcement`, `community_poll`

New content types are added solely by registering an entry in `CONTENT_TYPE_REGISTRY` without rewriting the Composer.

---

## 4. Module Layout

### Backend (`apps/backend/modules/`)
- `content/` — `contentTypes.ts`, `contentRepository.ts`, `contentRoutes.ts` (CRUD, `/feed`, `/surface/:surface`, `/mine`, `/user/:userId`, `/analytics`, dual sync to legacy `social_posts` on immediate public publish)
- `content-types/` — `contentTypeRoutes.ts` (permission-filtered content types for authenticated users)
- `content-lifecycle/` — `lifecycleService.ts` (`computeInitialLifecycleTiming`, `transitionContentLifecycle`, UTC timestamps, activity audit logs)
- `content-jobs/` — `lifecycleJobService.ts`, `jobRoutes.ts` (idempotent scheduled sweep + admin trigger/retry)
- `content-permissions/` — `permissionService.ts` (RBAC permissions, business store ownership/membership verification, viewer visibility rules)
- `content-demand/` — `demandRoutes.ts` (open demand board, supplier proposals, shortlisting/acceptance, demand fulfillment closure)
- `youtube/` — `youtubeService.ts`, `youtubeRoutes.ts` (strict YouTube URL validation, safe oEmbed fetch, real order-backed `verifiedPurchase` check)
- `composer-ai/` — `composerAiRoutes.ts` (status + grounded AI authoring actions routed through `ai-connect/gateway/aiGatewayService.ts`)

### Frontend (`apps/frontend/src/features/content-publishing/`)
- `components/UniversalComposerModal.tsx` — responsive mobile bottom-sheet / desktop modal supporting creation, drafts, scheduling, and in-place editing (`editingPost` → `PATCH /api/content/:id`) with progressive disclosure, visibility selector (`public`, `followers`, `business_only`, `unlisted`, `private`), media uploads, and optional business context selector (only requested for business-scoped content)
- `components/ContentTypeSelector.tsx` — searchable, categorized type picker
- `components/DynamicContentFormFields.tsx` — renders progressive-disclosure structured fields (`priceBdt`, `discountType`, `discountValue`, `promoCode`, `budgetMinBdt`/`budgetMaxBdt`, `baseRateBdt`, `externalUrl`, etc.)
- `components/ComposerAiAssistantPanel.tsx` — compact "Ask PaikarMart AI" drawer with context-aware actions, provider status, private-content external sharing consent gate, and Review / Compare / Apply / Undo controls
- `components/YouTubeEmbedPlayer.tsx` — thumbnail preview card + click-to-load official `youtube-nocookie.com` iframe embed + external YouTube attribution + verified-purchase badge (only when backend order proves transaction) + product tag chip
- `components/DemandResponsesDrawer.tsx` — supplier quote submission and owner review/accept/fulfill workflow
- `services/contentPublishingApiClient.ts` — typed API client using shared `apiRequest` + Firebase Bearer auth
