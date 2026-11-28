# PaikarMart Development Standards, Build Guidelines & AI Agent SOP

All engineers and AI coding agents MUST follow this workflow when auditing, modifying, or extending PaikarMart.

**Architecture mode:** HUB-FIRST. Marketplace and Services are persistent hub shells; child portals are registered modules inside those shells.

---

## 1. Mandatory Pre-Work Rules for AI Agents

1. **Read the Canonical Blueprint Suite First:** Before planning or editing code, inspect:
   * `/PaikarMart_Master_Architecture_Workflow_and_Release_Plan.docx` (Staged Release Plan, Team Access, Governance)
   * `/documents/MASTER_SPECIFICATION.md` (Goals, Canonical Portals, Scoped Team Roles & Trust Levels 0–7)
   * `/documents/ARCHITECTURE_AND_MODULARITY.md` (Root-to-Leaf Directory, Routes, Entity Relationships, Monorepo Isolation)
   * `/documents/DESIGN_SYSTEM_AND_UI.md` & `/documents/CTA_DESIGN_SYSTEM.md` (Adaptive Light/Dark UI, Zero-Pill, BDT `৳` rules)
   * `/documents/DATABASE_AND_DEPLOYMENT.md` (Schema, RLS/Firestore rules, Env Vars, Vercel/Render/Supabase/Firebase Spark setup)
   * Feature-specific blueprints (`/documents/LOGISTICS_ECOSYSTEM_BLUEPRINT.md`, `/documents/USER_AND_VENDOR_GUIDE.md`)
2. **Audit Before Creating (`grep` Rule):**
   * Never create duplicate Zustand stores, duplicate API clients, duplicate storefront/address components, empty directories, or conflicting architecture docs.
   * Search `apps/frontend/src/features/`, `apps/frontend/src/portals/`, and `apps/frontend/src/shared/` first; extend existing modules cleanly on feature branches (`feature/<portal-or-capability>`).
3. **Additive Delivery & Schema Evolution (`expand -> migrate/backfill -> verify -> contract`):**
   * Preserve working routes, APIs, UI, auth, and deployment configs. Ship one portal/release slice at a time behind feature flags/gates.
   * Never push directly to `main` or run destructive production migrations without backup, staging verification, and explicit approval.
4. **Hub-First Extension Rule:**
   * Register new marketplace/service experiences inside `src/hubs/shared/portalRegistry.ts` (`marketplacePortals` / `servicePortals`) and keep full page components cleanly in `src/portals/`.
   * Do not add a new Bottom Navigation item for a child portal.
   * Do not create a second CategoryBar containing hub entry buttons; hub switching belongs to Bottom Navigation or Explore.
   * Child portal selection must preserve the hub shell and update only the active portal, feed query, and category chips.

---

## 2. Hard Code, Security & Architectural Constraints

1. **Backend-Authority API Rule (No Client-Side Privileged Writes):**
   * Financial balances, escrow holds/releases, server-calculated order totals, KYC status transitions, vendor analytics ownership checks, conversation ACLs, and tariff/geofence math MUST execute inside `apps/backend/modules/<domain>/` — never trust client-submitted order prices, KYC auto-approve flags, or raw profile IDs.
2. **Route Guard Enforcement:**
   * Protected user portals (`/portal/orders`, `/portal/wallet`, `/portal/messages`, `/portal/profile` self-cockpit) MUST wrap with `AuthGuard` (`@/app/guards/AuthGuard`).
   * Merchant & Governance portals (`/portal/seller`, `/portal/seller/inventory`, `SuperAdminControlModal`) MUST enforce `RoleGuard` (`@/app/guards/RoleGuard`) and server-verified permissions.
3. **Zero Cross-App Boundary Imports & Dependency Direction:**
   * `apps/backend` and `apps/frontend` MUST communicate strictly over HTTP (`/api/*`) and share static types/role configs via `packages/shared`. Backend files MUST NEVER import from `apps/frontend/src/`.
   * Frontend `features/*`, `design-system/*`, and `shared/*` MUST NEVER import from `portals/*` or `app/*`.
4. **Absolute Path Aliasing (`@/` & `@firebase-config`):**
   * Always import cross-directory modules inside `apps/frontend/src/` using `@/` (e.g., `import { useLogisticsStore } from '@/features/logistics';`) and root Firebase config via `@firebase-config`. Never write `../../../` parent chains.
5. **Secrets & Environment Hygiene:**
   * Never store `GEMINI_API_KEY`, DB connection strings, or service-role tokens in `VITE_*` variables.
   * Backend reads runtime config through `apps/backend/config/env.ts` and Supabase clients through `apps/backend/config/supabaseAdmin.ts`.
   * Never render API-key input UI; route all AI calls cleanly via `/api/ai/*` or `/api/catalog/verify-product`.
6. **Clean Production UI & No Browser Dialogs:**
   * Replace `alert()`, `confirm()`, and `prompt()` with accessible React modals/drawers and toast feedback.
   * Never render internal telemetry, console dumps, or raw stack traces in UI views.
7. **Mixed Feed Contract:**
   * Hub feeds must render typed `HubFeedCard` variants and support explicit loading, empty, error, and offline fallback states.
   * Product/service category chips must be driven by the active portal registry entry (`src/hubs/shared/portalRegistry.ts`), never by duplicated hardcoded lists in page components.
8. **Catalog Source-of-Truth Rule:**
   * Public marketplace cards must read from `GET /api/catalog/products`, which projects active `seller_listings` joined strictly with verified `master_products` (`is_verified = true`) and verified `stores` (`is_verified = true`).
   * Local mock catalog data remains an explicit offline/dev fallback only when Supabase is unconfigured or returns an empty catalog. It must never override a non-empty API response.

---

## 3. Master Build & Release Status

See [`/documents/FUTURE_ROADMAP.md`](./FUTURE_ROADMAP.md) for the staged `Release 0 – Release 8+` rollout plan and [`/docs/architecture/IMPLEMENTATION_LOG.md`](../docs/architecture/IMPLEMENTATION_LOG.md) for chronological audit & implementation history.

---

## 4. Mandatory Verification Gates (Before Completing Any Code Change)

1. **Frontend & Backend Production Build:**
   ```bash
   npm run build
   ```
2. **Frontend TypeScript Check:**
   ```bash
   npm run lint
   ```
3. **Backend Strict TypeScript Check:**
   ```bash
   npx tsc --noEmit --project apps/backend/tsconfig.json
   ```
4. **Security & Frontend Regression Tests + Firestore Rules Lint:**
   ```bash
   npm test
   npx eslint firestore.rules
   ```
