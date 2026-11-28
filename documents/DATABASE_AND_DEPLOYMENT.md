# PaikarMart Database, Security Rules & Multi-Cloud Deployment Blueprint

This document defines the authoritative **Data Persistence**, **Security / Access Control Rules**, **Environment Contract**, and **Multi-Cloud Build & Deployment Pipeline** for PaikarMart.

---

## 1. Hybrid Data Authority & Free-Tier Quota Protection

PaikarMart uses a multi-layer persistence architecture designed to combine strict relational integrity with real-time UX and zero-cost scalability:

| Layer | Technology | Authoritative Responsibility | Quota / Guardrails |
| :--- | :--- | :--- | :--- |
| **Identity & Session** | **Firebase Authentication** | Sign-up/login (Email, Google, Phone OTP), JWT `idToken` issuance, user `uid` anchor | Client never trusts UI-stored roles; verify `idToken` or authenticated session on server |
| **Core Relational Truth** | **PostgreSQL (Supabase + Prisma ORM)** | `profiles`, `private_user_details` (PII), `stores`, `master_products`, `seller_listings`, `orders`, `wallet_transactions`, `escrow_records`, `shipments` | Connect via Transaction Pooler (port `6543`); **Do NOT enable Supabase Realtime** (saves connection pool) |
| **Realtime Sync & Media** | **Firebase Firestore & Storage** | Live notifications, chat thread snapshots, KYC/product file uploads | Firestore and Storage rules use default-deny plus UID ownership; private documents are owner-only |
| **Local / Offline Dev** | **Express In-Memory + `localStorage` Adapter** | Instant preview inside AI Studio sandbox when external DB credentials are absent | Never overrides production API truth when DB/backend is live |

---

## 2. Database Schema & Security Isolation (`supabase/schema.sql` & `packages/database`)

### A. Canonical Tables & PII Separation (`29 Active Tables + 1 Public View`)
1. **`public.profiles` & `public.public_handle_profiles` (View):** `id`, `auth_uid` (Firebase UID), `email`, `phone`, `name`, `handle`, `avatar_url`, `role`, `active_roles[]`, `trust_level` (0–7), `wallet_balance`, `reward_points`, `is_verified`. Public handle lookups use the zero-PII view `public_handle_profiles`.
2. **`public.private_user_details` (Strict PII Isolation):** `profile_id` (FK), `nid_passport_number`, `emergency_phone`, `full_delivery_address`, `tax_identification_no`, `payout_bank_name`, `payout_account_no`, `payout_routing_no`. Viewable **ONLY** by owner or `admin`/`super_admin`.
3. **`public.stores` & `public.vendor_memberships` (Multi-Vendor + Scoped Team Access):** `stores` holds legal/hyperlocal store entity data; `vendor_memberships` scopes per-store access via `team_role` (`owner | store_admin | manager | order_manager | inventory_manager | accountant | marketing_manager`), `permissions` (JSONB), `invited_by`, and `revoked_at` (instant revocation).
4. **`public.master_products`, `public.seller_listings`, `public.catalog_submissions`, `public.products`, `product_reviews`, `product_questions`:** `1:N` PMIN catalog + Buy-Box pricing + AI pre-audit (`catalog_submissions`) + verified reviews & Q&A.
5. **`public.orders`, `payment_sessions`, `wallet_transactions`, `escrow_records`, `shipment_waybills`, `return_pickups`:** Idempotent order placement (`idempotency_key`, `public_order_id`), 4-digit `delivery_otp`, courier assignment (`assigned_courier_profile_id`), and atomic PostgreSQL RPCs restricted to `service_role`:
   * `apply_wallet_ledger_atomic`
   * `redeem_wallet_coins_atomic`
   * `create_escrow_hold_atomic`
   * `release_escrow_atomic`
6. **Community, B2B, Governance & Compliance Tables:** `saved_addresses`, `identity_verifications`, `identity_documents`, `paikarmart_rfqs`, `wholesale_samples`, `social_posts`, `flagged_posts`, `prescription_uploads`, `conversations`, `messages`, `notifications`, `analytics`, `file_assets`.
7. **Deferred Tables (Add in Release 3+):** `master_services`, `provider_service_offers`, `service_bookings`, `retail_vouchers`, and `social_comments` were excluded from the clean `supabase/schema.sql` baseline until their respective releases are activated.

### B. Zero-Trust Row Level Security (`supabase/schema.sql` — 81 Policies) & `firestore.rules`
* **Default Deny:** All Firestore collections deny read/write unless explicitly matched (`allow read, write: if false;`), and all 29 Supabase tables enforce RLS (`ROW LEVEL SECURITY`).
* **Anti-Privilege Escalation:** Users can update their own profile metadata, **but RLS & `firestore.rules` block any client update that mutates `role`, `active_roles`, or `is_verified`** unless executed by `super_admin` or trusted backend service (`apps/backend/config/supabaseAdmin.ts` / `apps/backend/services/dbService.ts`).
* **Financial & Order API Authority:** Wallet, escrow, and order routes require verified Firebase ID tokens where mutating protected state. `apps/backend/modules/orders/orderRoutes.ts` recalculates line pricing against verified DB listings (`seller_listings`), taxes, and promos server-side (`calculateAuthoritativeOrderTotals`) and maps Firebase `auth.uid` to PostgreSQL `profiles.id` (`resolveProfileUuidByAuthUid`).
* **Messaging & Store Governance Isolation:** Public store projections strip KYC/tax/payout PII, store analytics require owner or governance role (`isStoreOwnedByUser`), and messaging threads enforce participant membership (`canAccessConversation`).
* **Financial Fail-Closed State:** Deposit, withdrawal, transfer, coin redemption and escrow mutations fail closed unless persistent ledger transactions and verified callbacks are active.
* **Storage Buckets:** Supabase Free Storage hosts `paikarmart-avatars` (public read) and `paikarmart-kyc-docs` (private bucket with signed URLs); `storage.rules` stays default-deny/UID-scoped in Firebase as well.
* **Clean DB Reset:** Use `/supabase/reset.sql` followed by `/supabase/schema.sql` when resetting an unseeded environment (never run `reset.sql` on populated production data).

---

## 3. Environment Variables Contract (`.env.example`)

**Strict Rule:** Never place private credentials inside `VITE_*` variables (Vite bundles `VITE_*` directly into public browser JS).

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `PORT` | Server (`3000` dev / `10000` Render) | Express API & Vite dev middleware port |
| `NODE_ENV` | Server (`development \| production`) | Switches Vite middleware vs static `apps/frontend/dist` serving |
| `APP_URL` | Server | Canonical hosted origin for callbacks & self-links |
| `GEMINI_API_KEY` | **Server-Only Secret** | Server-side `@google/genai` proxy (`/api/ai/*`, `/api/catalog/verify-product`) |
| `FIREBASE_PROJECT_ID` | Server | Firebase Admin ID-token audience validation |
| Application Default Credentials | Server-only credential | Firebase Admin verification; use the hosting platform's service identity or `GOOGLE_APPLICATION_CREDENTIALS` for local development |
| `CORS_ORIGINS` | Server | Comma-separated exact production frontend origins; local loopback origins are allowed in development |
| `DATABASE_URL` | **Server-Only Secret** | Prisma PostgreSQL Transaction Pooler URI (port `6543`) |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Server / Client (Safe Public) | Supabase REST adapter guarded by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only Secret** | Backend privileged DB adapter (`apps/backend/config/supabaseAdmin.ts`) |
| `PAYMENT_WEBHOOK_SECRET` | **Server-Only Secret** | HMAC-SHA256 / Bearer verification for `POST /api/wallet/webhooks/payment` |
| `COURIER_WEBHOOK_SECRET` | **Server-Only Secret** | HMAC-SHA256 / Bearer verification for `POST /api/logistics/webhooks/:partner` |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Client (Safe Public) | Frontend Supabase client (never Service Role key) |
| `VITE_FIREBASE_*` (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`) | Client (Public SDK Config) | Firebase Authentication & Firestore SDK initialization |

---

## 4. Build Pipeline & Multi-Cloud Deployment Architecture

The repository contains configuration and documentation for multiple deployment topologies. The approved no-billing target is:

**Approved no-billing target (2026-11-26):** Vercel Free frontend, Render Free backend, Supabase Free PostgreSQL, and Firebase Spark without a billing account. Use only Firebase capabilities that are currently available without enabling billing. Firebase Hosting and Cloud Run are not selected. Verify plan terms and current quotas before production; stop if a requested capability requires a paid plan or billing activation.

### A. Root Build & Runtime Commands (`package.json`)
```json
"scripts": {
  "dev": "tsx apps/backend/server.ts",
  "build": "vite build --config apps/frontend/vite.config.ts && esbuild apps/backend/server.ts --bundle --platform=node --packages=external --format=esm --outfile=server.js",
  "start": "node server.js",
  "lint": "tsc --noEmit --project apps/frontend/tsconfig.json"
}
```
* **Development (`npm run dev`):** Runs Express (`apps/backend/server.ts`) on port `3000` with Vite middleware (`hmr: false`, `watch: null`) so `/api/*` and React SPA share one origin with zero CORS headaches.
* **Production Build (`npm run build`):**
  1. Compiles React + Tailwind v4 SPA into `apps/frontend/dist/`.
  2. Bundles `apps/backend/server.ts` with `esbuild` into root `server.js` (ESM, external `node_modules`).
  * *(Both `npm start` and `render.yaml` run `node server.js`, and `apps/backend/server.ts` resolves `apps/frontend/dist` cleanly from both root `server.js` and `apps/backend/`.)*

### B. Deployment Topologies

1. **Render Free Web Service (`render.yaml`) — Selected backend (`https://paikarmart-web-api.onrender.com`):**
   * `buildCommand`: `npm install --include=dev --legacy-peer-deps && npm run build:server` *(uses `--include=dev` so `esbuild` is installed even when `NODE_ENV=production`)*
   * `startCommand`: `node server.js`
   * Repo source: `https://github.com/absmunna/PaikarMart` (Render/Vercel project names `paikarmart-web-api` / `paikarmart-web` preserved)
   * Configures `NODE_ENV=production`, `PORT=10000`, `SUPABASE_*`, `FIREBASE_PROJECT_ID`, `GEMINI_API_KEY`.
   * Exposes `/api/health` returning backend, database, auth, and frontend connectivity diagnostics.
2. **Vercel Free (`vercel.json`) + Render Free — Selected frontend/API topology:**
   * Builds to `apps/frontend/dist` and proxies `/api/(.*)` directly to `https://paikarmart-web-api.onrender.com/api/$1` while rewriting SPA routes `/(.*)` to `/index.html`.
3. **Firebase Spark — Identity/Firestore only (no billing):**
   * Project ID `gen-lang-client-0609196204`; keep `firestore.rules` & `storage.rules` deployed; do not enable Blaze billing or Firebase Hosting.
4. **Unselected alternatives:** Cloud Run unified hosting and Firebase Hosting are not part of the approved no-billing deployment.

---

## 5. Pre-Deployment Production Checklist

* [ ] Rotate or verify all secrets in cloud host env panel (`GEMINI_API_KEY`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENT_WEBHOOK_SECRET`, `COURIER_WEBHOOK_SECRET`).
* [ ] Reconcile `packages/database/prisma/schema.prisma` with the clean 29-table `supabase/schema.sql` before any Prisma CLI use.
* [x] Clean `supabase/schema.sql` applied on `PaikarMartDB` (29 RLS tables, 4 service-role atomic RPCs, `public_handle_profiles` view, 2 storage buckets).
* [ ] Verify `firestore.rules` ESLint clean & deployed to target Firestore database.
* [x] Align `vercel.json` (`paikarmart-web-api.onrender.com`), `render.yaml` (`--include=dev`, `node server.js`), `firebase.json` (`firestore.rules`), and `package.json`.
* [ ] Confirm frontend/backend build, security tests, and type-check gates pass in CI and staging before production rollout.
