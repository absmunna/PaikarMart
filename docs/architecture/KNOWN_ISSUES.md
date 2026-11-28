# KNOWN ISSUES TRACKER

Maintains active architectural, infrastructure, security, and schema issues discovered during Phase 1 audit until resolved and verified.

---

## Resolved in Phase 3–8 Hardening (2026-11-26)

1. **[KI-001 / P0] Payment Sessions Persistence (`paymentRoutes.ts`, `paymentRepository.ts`)** — Resolved via `payment_sessions` SQL schema + persistent repository + fail-closed webhook ledger sync.
2. **[KI-002 / P0] Wallet/Escrow Fail-Closed & Atomic RPCs (`walletService.ts`, `walletRoutes.ts`, `escrowRoutes.ts`)** — Resolved via atomic SQL RPCs and strict `503` fail-closed responses in persistent finance mode.
3. **[KI-003 / P0] Order Status & SKU Price Integrity (`orderRoutes.ts`)** — Resolved via Supabase `orders` reads/updates and authoritative server-side SKU pricing.
4. **[KI-004 / P0] Retail Review UUID Mismatch & Q&A Authorization (`retailRoutes.ts`)** — Resolved via `resolveProfileUuidByAuthUid`, `supabaseAdmin`, merchant/admin RBAC on Q&A answers, and Supabase prescriptions persistence.
5. **[KI-005 / P0] Wholesale/RFQ & Vendor KYC Persistence (`wholesaleRoutes.ts`, `rfqRoutes.ts`, `rfqRepository.ts`, `vendorService.ts`)** — Resolved via shared `rfqRepository`, ownership/escrow validation, and Supabase-first vendor/KYC/analytics queries.
6. **[KI-006 / P0] Logistics Returns & Messaging Isolation (`logisticsService.ts`, `messagingRoutes.ts`)** — Resolved via Supabase `return_pickups`/`conversations`/`messages` persistence, persistent POD escrow release, and strict thread ACLs.
7. **[KI-007 / P0] AI Route Auth (`aiRoutes.ts`, `aiApiClient.ts`, `VoiceSearchModal.tsx`)** — Resolved (`requireFirebaseAuth` enforced on `/chat`, `/search-grounding`, `/maps-grounding`, `/transcribe`; frontend clients updated).
8. **[KI-008 / P0] Dev Server Port Alignment (`env.ts`, `vite.config.ts`)** — Verified aligned on port `3000` in development.
9. **[KI-010 / P1] Prisma Schema Column Sync (`schema.prisma`)** — Synced missing catalog, review, order, and escrow fields with SQL schemas.
10. **[KI-011 / P1] Direct Frontend DB Queries & Layer Violations** — Resolved (`shared/constants/routes.ts`, `shared/services/apiClient.ts`, `useEngagementAnalytics.ts`, `useFirebaseSupabaseSync.ts`, `AuthContext.tsx`, and portal decoupling).
11. **[KI-012 / P1] `App.tsx` Modular Decomposition & Storage Keys** — Extracted `useCartStore`, `useSocialFeedStore`, `useNotificationsStore`, migrated `nexsphere_*` keys to `paikarmart_*`, and routed `handleDeductBalance` to authenticated wallet/escrow guidance.
12. **[KI-013 / P2] Persistent AI Moderation Queue (`aiRoutes.ts`, `moderationRepository.ts`)** — Resolved via `public.flagged_posts` SQL table + RLS, `FlaggedPost` Prisma model, persistent repository, and `hardening.security.test.ts` coverage.
13. **[KI-015 / P2] Portal Category Taxonomy & Shared Client Consolidation (`M1`, `M4`, `M7`)** — Consolidated frontend API clients onto `shared/services/apiClient.ts`, deleted duplicate `contexts/AppProviders.tsx`, and tagged all portals with `businessCategory`.
14. **[KI-014 / P3] Backend Strict TypeScript, `TopNavbar.tsx` & `walletService.ts` Modular Split** — Resolved (`"strict": true` + `tests/**/*.ts` enabled in `apps/backend/tsconfig.json`; `TopNavSearchDropdown.tsx` + `TopNavMobileBar.tsx` extracted from `TopNavbar.tsx`; `walletMemoryStore.ts` extracted from `walletService.ts`; structured `logger.ts` redaction fixed and adopted in `aiRoutes.ts`).

---

## Remaining Active Operational & Risk Items (Revalidated 2026-11-28)

1. **[KI-009 / Operational] Clean Supabase Schema Applied (`PaikarMartDB`)**
   - `supabase/reset.sql` and cleaned `supabase/schema.sql` (29 active RLS tables, `public_handle_profiles` view, 4 atomic `service_role` RPCs including `assigned_courier_profile_id`, 81 policies, 2 storage buckets) have been applied on `PaikarMartDB`.
   - Next: Reconcile `packages/database/prisma/schema.prisma` (remove deferred future models `MasterService`, `ProviderServiceOffer`, `ServiceBooking`, `RetailVoucher`, `SocialComment` until Release 3+ and add `vendor_memberships` team columns) and seed live catalog data before retiring `apps/frontend/src/data/mockData.ts`.
   - Repository migrated cleanly to `https://github.com/absmunna/PaikarMart`; Render (`paikarmart-web-api`) uses `--include=dev` in `render.yaml` so `esbuild` installs under production builds.

## Deployment & First Release Slice (`Release 1: Retail Marketplace + COD`)

- **Approved no-billing stack:** Vercel Free (`paikarmart-web`) → Render Free (`paikarmart-web-api`) → Supabase Free (`PaikarMartDB`) → Firebase Spark (`gen-lang-client-0609196204`, no billing).
- **Initial scope:** Signed-in retail customers placing Cash on Delivery orders, plus existing Social Feed stability. Guest checkout and deferred top-level portals show a shared "Coming soon" gate.
- **Revalidate before Release 2+ (`Master Plan §12`):**
  1. Team Access audit (`vendor_memberships`, `vendor_delegates`, `paikarmart_delegates`, `firestore.rules`, and backend enforcement).
  2. Confirm live identity/KYC, document upload, and fail-closed AI moderation on staging before enabling vendor onboarding/Team Access pilot.
  3. Re-test Insights Recharts preview & resolve npm audit advisories before production rollout.

