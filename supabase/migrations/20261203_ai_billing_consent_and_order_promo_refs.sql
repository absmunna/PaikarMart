-- ==============================================================================
-- PaikarMart Migration: 20261203_ai_billing_consent_and_order_promo_refs.sql
-- Purpose:
--   1. Add persisted platform_ai_consent and platform_consent_at to ai_portal_permissions.
--   2. Add billing_owner and billing_business_id to ai_usage_ledger.
--   3. Add promo_offer_id foreign key reference on orders table.
--
-- Safety & Idempotency:
--   - All statements use IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
--   - Non-destructive and fully backwards-compatible with existing schema and code.
-- ==============================================================================

-- 1. AI Portal Permissions: Persisted server-side platform billing consent
ALTER TABLE IF EXISTS public.ai_portal_permissions
  ADD COLUMN IF NOT EXISTS platform_ai_consent BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE IF EXISTS public.ai_portal_permissions
  ADD COLUMN IF NOT EXISTS platform_consent_at TIMESTAMPTZ;

-- 2. AI Usage Ledger: Billing Owner and Business Context attribution
ALTER TABLE IF EXISTS public.ai_usage_ledger
  ADD COLUMN IF NOT EXISTS billing_owner TEXT NOT NULL DEFAULT 'user_byok'
  CHECK (billing_owner IN ('user_byok', 'business_byok', 'platform'));

ALTER TABLE IF EXISTS public.ai_usage_ledger
  ADD COLUMN IF NOT EXISTS billing_business_id TEXT;

CREATE INDEX IF NOT EXISTS idx_ai_usage_billing_owner
  ON public.ai_usage_ledger(billing_owner, created_at);

-- 3. Orders: Authoritative promotional offer reference
ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS promo_offer_id UUID REFERENCES public.content_offers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_promo_offer_id
  ON public.orders(promo_offer_id);

