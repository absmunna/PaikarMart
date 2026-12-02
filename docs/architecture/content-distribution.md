# Content Distribution Architecture

## 1. Canonical Storage + Multi-Surface Projection

PaikarMart creates **one canonical content record** in `public.contents` alongside distribution rows in `public.content_distributions` (`(content_id, surface_type)` unique key). Content is **never** duplicated across portal tables for every surface.

### Supported Distribution Surfaces (`DistributionSurface`)
- `social_feed` — Community Social Feed (`SocialPortal`, `/api/content/feed`, merged into `/api/feed`)
- `profile_timeline` — Author's personal profile timeline (`ProfilePortal`)
- `marketplace` — Product catalog & retail/wholesale discovery (`MarketplaceHub`)
- `services_hub` — Services directory & booking surface (`ServicesHub`)
- `demand_board` — Open buyer & service requirements board (`DemandBoardPortal`, `GET /api/demands/open`)
- `offers_hub` — Active deals, discounts & promo campaigns
- `creator_hub` — Creator & editorial media surface (articles, tutorials, YouTube reviews)
- `explore_feed` — Cross-portal discovery & trending feed

---

## 2. Policy-Based Surface Resolution (`resolveEligibleSurfacesForContent`)

Implemented in `packages/shared/src/contentPublishing.ts` and enforced on the server in `contentRoutes.ts`, `socialRoutes.ts`, and `demandRoutes.ts`:

1. **Moderation Gate**: If `moderationStatus !== 'approved'`, eligible surfaces = `[]`.
2. **Lifecycle Gate**: `lifecycleStatus` must be in `ACTIVE_VISIBLE_STATUSES` (`published`, `active`, `upcoming`, `open`, `responses_received`, `under_negotiation`, `partially_fulfilled`). Drafts, scheduled posts, expired items, paused, cancelled, archived, and deleted items return `[]`.
3. **UTC Expiry Gate**: If `expiresAt` is set and `Date.parse(expiresAt) <= nowMs`, eligible surfaces = `[]` immediately—even before the background sweep marks the row `expired`.
4. **Audience Visibility Gate**:
   - `private` → `[]` (never distributed to any public or shared feed)
   - `followers` / `business_only` → restricted to `['profile_timeline', 'social_feed']` (with viewer permission checks)
   - `unlisted` → restricted to `['profile_timeline']`
   - `public` → returns `[...def.eligibleSurfaces]` for the registered `ContentTypeDefinition`

---

## 3. Portal Surface Synchronization

- **Social Feed Merge (`/api/feed` & `SocialPortal.tsx`)**: `socialRoutes.ts` merges active canonical records (`visibility: 'public' | 'followers'`) with legacy `social_posts`, excluding any legacy post whose linked canonical record (`legacySocialPostId`) has expired, been archived, or been soft-deleted. On the client, `SocialPortal` also filters `expiresAt` and non-active statuses and syncs owner `Archive` / `Delete` actions immediately via `handleContentLifecycleChanged`.
- **Demand Board (`GET /api/demands/open`)**: Automatically excludes closed/fulfilled/expired/cancelled/archived demands. When an owner marks a demand `fulfilled` or `completed`, it disappears from `GET /api/demands/open` while remaining visible on the owner's `ProfilePortal` history according to visibility settings.
- **Offer Checkout Validation (`retailRoutes.ts`)**: `evaluateDynamicContentOfferPromo` checks active status and `startsAt <= now <= expiresAt` on `special_offer`, `discount_campaign`, `wholesale_offer`, and `service_promotion` records so expired or upcoming offers cannot be redeemed at checkout.
