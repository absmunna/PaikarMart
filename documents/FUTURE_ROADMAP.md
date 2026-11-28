# PaikarMart Hub & Portal Roadmap (Post-Blueprint Status)

This roadmap tracks completed milestones and upcoming production expansions aligned with `/documents/MASTER_SPECIFICATION.md`, `/documents/ARCHITECTURE_AND_MODULARITY.md`, `/documents/LOGISTICS_ECOSYSTEM_BLUEPRINT.md`, `/documents/DEVELOPMENT_STANDARDS.md`, and `/documents/DATABASE_AND_DEPLOYMENT.md`.

---

## Completed Blueprint Milestones (Phases 1 – 8C)

### Foundation & Core Hubs (`Phases 1 – 6`)
- [x] **Messaging & Gemini AI Bridge:** Live buyer–vendor chat + AI Co-Pilot (`/api/ai`, `/api/messages`, `portals/messages`).
- [x] **B2B Wholesale, Wallet & Escrow (`Option 1`):** Tiered MOQ slabs, RFQ quoting (`features/b2b`), BDT (`৳`) Wallet & PK Coins, Escrow hold/release ledger, and `WalletModal`.
- [x] **Logistics Ecosystem 4-Sub-Portal Redesign (`Phase 3A–3C`):** 4 clean Logistics Sub-Portals (`Instant Ride`, `Parcel & Waybill`, `Cargo & Rentals`, `Role-Gated Fleet Console`) in `portals/transit-logistics`, backed by server-side tariff, surge & Haversine geofence math (`apps/backend/modules/logistics`).
- [x] **Interactive User & Vendor Handbook:** `/portal/guide` synced with `/documents/USER_AND_VENDOR_GUIDE.md`.
- [x] **Seller Central, Real KYC & Guarded Profiles (`Phase 4`):** Shared RBAC & Trust Levels (0–7) in `packages/shared`, `RoleGuard` enforcement on `/portal/seller`, 5-step KYC pipeline (`/api/vendors/register`), `ProfilePortal`, and `PublicStorefrontPage`.
- [x] **Hyperlocal Geofence & Unified `@handle` Profile (`Phase 5`):** Single zero-PII public `@handle` storefront (`/u/:handle`, `/store/:storeId`) + live `1–20 km` Haversine geofence radar.
- [x] **Database Sync, RLS & Deployment Configs (`Phase 6`):** Synced `packages/database/prisma/schema.prisma` with `supabase/schema.sql`, zero-trust RLS + `firestore.rules`, and `vercel.json` / `firebase.json` / `render.yaml`.

### Hub-First Modularity & Live Production Hardening (`Phases 7A – 8C`)
- [x] **API-First PMIN Master Catalog (`Phase 7A`):** Server-authoritative `GET /api/catalog/products` projecting verified `master_products` + `seller_listings` + verified `stores` with offline fallback when Supabase is unconfigured.
- [x] **Security Hardening & Modular Blueprint (`Phase 7B`):** Server-priced orders (`X-Idempotency-Key`), conversation & analytics ACLs, PII stripping on public responses, and `src/{app,design-system,hubs,shared}` + `apps/backend/{config,modules}` isolation.
- [x] **Pure Infrastructure `src/lib/` & Registry Consolidation (`Phase 8A`):** Domain utilities isolated in `features/{marketplace,logistics,auth}`, `CategoryBar` unified with `portalRegistry.ts`, and strict `apps/backend/tsconfig.json`.
- [x] **Live Supabase DB & Signed Payment/Courier Webhooks (`Phase 8B`):** Persistent PostgreSQL adapters for `wallet_transactions`, `escrow_records`, and `shipment_waybills`; HMAC/secret-verified `POST /api/wallet/webhooks/payment` & `POST /api/logistics/webhooks/:partner` (`Steadfast`, `Pathao`, `RedX`, `PaikarForce`).
- [x] **4-Hub Registry, Portal Naming & Canonical Page Structure (`Phase 8C`):**
  - Completed all 4 canonical hubs in `src/hubs/` (`marketplace-hub`, `services-hub`, `community-hub`, `utility-hub`) registered in `src/hubs/shared/portalRegistry.ts`.
  - Standardized portal routes & labels across `ExplorePortal`, `CategoryBar`, `BottomNav`, `UnifiedSidebar`, `routeManifest.tsx`, and EN/BN locales.
  - Added dedicated `src/portals/messages/` (`MessagesPortal`) and standardized every `src/portals/*/pages/*.tsx` filename (`SocialPortal`, `MarketplacePortal`, `ServicesPortal`, `TransitPortal`, `CreatorPortal`, `OrdersPortal`, `SettingsPortal`, `NotificationsPortal`, `ProfilePortal`).
- [x] **Dynamic Context-Aware Portals (`Phase 8D`):**
  - Built dedicated `DemandBoardPortal` (`/portal/demand`) and `NearbyRadarPortal` (`/portal/nearby`) in `src/portals/` powered by modular `src/features/demand` and `src/features/logistics`.
  - Implemented dynamic context-aware domain filtering (`?hub=marketplace|services|logistics` or tab switches) for live buyer RFQ demands and hyperlocal GPS vendor/rider radar (`0.5–20km`).
  - Integrated routes into `routeIds.ts`, `routeManifest.tsx`, `App.tsx`, `portalsData.ts`, and hub configurations with zero code duplication.
- [x] **Hub-Categorized Portal & 4-Hub Architecture (`Phase 8E – 8F`):**
  - Standardized all domain portals under `src/portals/{marketplaces,services,logistics,community,utilities,shared}` with central barrel exports (`index.ts`).
  - Completed all 4 canonical Hub shells & Mixed Feeds under `src/hubs/{marketplace-hub,services-hub,community-hub,utility-hub}` with registry-driven child portal dispatch (`portalRegistry.ts`), `/hub/*` routes, and 4-Hub navigation across `ExplorePortal`, `UnifiedSidebar`, `SuperAppHubModal`, and `CategoryBar`.
  - Built `ExportDutyCalculator` (`features/b2b` + `portals/marketplaces/wholesale`) supporting HS codes, FOB/CIF/EXW freight & customs estimation, BD cash incentive references, `BDT / USD / EUR` conversion, and Commercial Invoice / Packing List preview.

---

## Staged Production Release Plan (`Release 0 – Release 8+`)

Aligned with `PaikarMart_Master_Architecture_Workflow_and_Release_Plan.docx` (Section 8.3):

- **Release 0 — Identity, Membership & Permission Baseline:** Unified Firebase Auth <-> Supabase `profiles` sync, `vendor_memberships` + `firestore.rules` delegate audit, fail-closed auth/RBAC checks.
- **Release 1 — Existing Marketplace & Social Feed Stability (Current Live Slice):** Signed-in Retail checkout with **Cash on Delivery (COD)**, authoritative live catalog pricing, order tracking/idempotency, and Social Feed stability. Unactivated top-level surfaces show a clean "Coming Soon" gate.
- **Release 2 — Shop Team Access Pilot:** Facebook-page-style store team invites, scoped roles (`store_admin`, `manager`, `order_manager`, `inventory_manager`, `accountant`, `marketing_manager`), immediate revocation (`revoked_at`), and workspace switching for one pilot shop before wider rollout.
- **Release 3 — Local / Services / Business Workspace Flows:** Re-introduce `master_services`, `provider_service_offers`, and `service_bookings` tables cleanly alongside hyperlocal store scheduling and business branches.
- **Release 4 — Logistics & Ride Ecosystem:** Full route, vehicle, capacity, tariff, dispatch, tracking, and 3-step POD lifecycle validation on staging before activation.
- **Release 5 — Creator Hub (Low-Cost Launch):** YouTube channel/video URL ownership verification and embedded playback (metadata only; no raw video re-hosting).
- **Release 6 — Publishing / News Hub:** Self-service blog & publication pages; separate manual review workflow for Verified News Publishers.
- **Release 7 — Advertising & Monetization:** Platform-controlled Google Ads/AdSense compliance & sponsored product/shop/post placements with auditable ledger entries.
- **Release 8+ — Future Registry Hubs:** Affiliate, Education, Healthcare, Travel, Agriculture, Property, and Jobs—activated only after dedicated product, legal, security, and support readiness.

### Portal Completion Gate (Required Before Enabling Any Deferred Release)
1. Routes, navigation, loading/empty/error/unauthorized/offline states, and feature flag verified.
2. Backend & frontend permission checks enforced server-side (resource-scoped).
3. Additive SQL migration tested on staging with documented rollback + ERD/docs update.
4. Unit, integration, security, and mobile/desktop visual regression tests passing.
5. Seed live PostgreSQL tables before retiring `apps/frontend/src/data/mockData.ts` fallbacks per portal.
