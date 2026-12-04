-- ==============================================================================
-- PaikarMart — Clean Database Reset Script (supabase/reset.sql)
-- ==============================================================================
-- কখন চালাবেন:
--   Supabase-এ পুরোনো/অব্যবহৃত PascalCase টেবিল (User, Order, Product ইত্যাদি)
--   এবং আগের সব টেবিল পুরোপুরি মুছে ফ্রেশভাবে supabase/schema.sql রান করার আগে
--   এই স্ক্রিপ্টটি SQL Editor-এ একবার চালাবেন।
--
-- সতর্কতা:
--   - এটি সব টেবিলের ডেটা মুছে ফেলবে (নতুন ফ্রেশ সেটআপের জন্য)।
--   - Storage Buckets (paikarmart-avatars, paikarmart-kyc-docs) ও আপলোড করা ফাইল
--     নিরাপদ রাখতে এখানে ডিলিট করা হয়নি।
-- ==============================================================================

begin;

-- 1. Drop views first
drop view if exists public.public_handle_profiles cascade;

-- 2. Drop legacy unused PascalCase tables (seen as UNRESTRICTED in Supabase)
drop table if exists public."ChatMessage" cascade;
drop table if exists public."Comment" cascade;
drop table if exists public."Demand" cascade;
drop table if exists public."Notification" cascade;
drop table if exists public."Order" cascade;
drop table if exists public."OrderItem" cascade;
drop table if exists public."Post" cascade;
drop table if exists public."Product" cascade;
drop table if exists public."Story" cascade;
drop table if exists public."Transaction" cascade;
drop table if exists public."User" cascade;
drop table if exists public."VendorProfile" cascade;
drop table if exists public."Wallet" cascade;

-- 3. Drop unused future-portal tables (will be added cleanly in Release 3+)
drop table if exists public.service_bookings cascade;
drop table if exists public.provider_service_offers cascade;
drop table if exists public.master_services cascade;
drop table if exists public.retail_vouchers cascade;
drop table if exists public.social_comments cascade;

-- 4. Drop Universal Content Publishing & AI Connect tables (reverse dependency order)
drop table if exists public.content_analytics_events cascade;
drop table if exists public.content_jobs cascade;
drop table if exists public.content_offers cascade;
drop table if exists public.demand_responses cascade;
drop table if exists public.content_activity_logs cascade;
drop table if exists public.content_distributions cascade;
drop table if exists public.content_media cascade;
drop table if exists public.contents cascade;
drop table if exists public.content_lifecycle_policies cascade;

drop table if exists public.ai_portal_permissions cascade;
drop table if exists public.ai_audit_logs cascade;
drop table if exists public.ai_budget_policies cascade;
drop table if exists public.ai_usage_ledger cascade;
drop table if exists public.ai_connection_secrets cascade;
drop table if exists public.ai_provider_connections cascade;
drop table if exists public.ai_provider_capabilities cascade;
drop table if exists public.ai_providers cascade;

-- 5. Drop existing PaikarMart snake_case tables (reverse dependency order)
drop table if exists public.messages cascade;
drop table if exists public.conversations cascade;
drop table if exists public.wholesale_samples cascade;
drop table if exists public.paikarmart_rfqs cascade;
drop table if exists public.flagged_posts cascade;
drop table if exists public.social_posts cascade;
drop table if exists public.file_assets cascade;
drop table if exists public.analytics cascade;
drop table if exists public.notifications cascade;
drop table if exists public.prescription_uploads cascade;
drop table if exists public.return_pickups cascade;
drop table if exists public.shipment_waybills cascade;
drop table if exists public.escrow_records cascade;
drop table if exists public.wallet_transactions cascade;
drop table if exists public.payment_sessions cascade;
drop table if exists public.orders cascade;
drop table if exists public.product_questions cascade;
drop table if exists public.product_reviews cascade;
drop table if exists public.products cascade;
drop table if exists public.catalog_submissions cascade;
drop table if exists public.seller_listings cascade;
drop table if exists public.master_products cascade;
drop table if exists public.vendor_memberships cascade;
drop table if exists public.stores cascade;
drop table if exists public.saved_addresses cascade;
drop table if exists public.identity_documents cascade;
drop table if exists public.identity_verifications cascade;
drop table if exists public.private_user_details cascade;
drop table if exists public.profiles cascade;

-- 6. Drop helper & atomic RPC functions
drop function if exists public.apply_wallet_ledger_atomic(uuid, text, numeric, text, text, int) cascade;
drop function if exists public.redeem_wallet_coins_atomic(uuid, int, text) cascade;
drop function if exists public.create_escrow_hold_atomic(uuid, uuid, uuid, numeric, text) cascade;
drop function if exists public.release_escrow_atomic(uuid) cascade;
drop function if exists public.has_role(text) cascade;
drop function if exists public.current_profile_security_state() cascade;
drop function if exists public.current_profile_id() cascade;

commit;

