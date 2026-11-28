-- ==============================================================================
-- PaikarMart — Clean Master PostgreSQL Schema (Single Source of Truth)
-- ==============================================================================
-- Architecture:
--   One Account -> Multiple Roles -> Multi-Business -> Multi-Portal
--   Auth Truth: Firebase Spark (auth_uid) | Backend Proxy: Render (service_role)
--   Active Tables: 29 Core Tables + 1 Public View + 4 Atomic RPCs + 2 Storage Buckets
--
-- Organization (4 Clean Sections):
--   Section 1: Accounts, Privacy (PII), Addresses & Citizen KYC (5 tables + 1 view)
--   Section 2: Stores, Team Access (Multi-Role) & Product Catalog (8 tables)
--   Section 3: Orders, Payments, Wallet, Escrow & Delivery Logistics (6 tables + 4 RPCs)
--   Section 4: B2B, Social, Pharmacy, Messaging, Analytics & Files (10 tables + 2 buckets)
-- ==============================================================================

-- 0. Required Extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";


-- ==============================================================================
-- SECTION 1: ACCOUNTS, PRIVACY (PII), ADDRESSES & CITIZEN KYC
-- ==============================================================================

-- 1.1 Public User Profiles (One canonical account per user via Firebase auth_uid)
create table if not exists public.profiles (
  id uuid primary key default uuid_generate_v4(),
  auth_uid text unique not null,
  email text unique not null,
  phone text unique,
  name text not null,
  handle text unique not null,
  avatar_url text,
  role text not null default 'consumer'
    check (role in ('consumer', 'vendor', 'moderator', 'admin', 'super_admin')),
  active_roles text[] not null default array['consumer']::text[],
  location text default 'Dhaka, Bangladesh',
  trust_level int default 1 check (trust_level >= 0 and trust_level <= 7),
  wallet_balance numeric(12,2) default 0.00 check (wallet_balance >= 0.00),
  reward_points int default 0 check (reward_points >= 0),
  is_verified boolean default false,
  profession text,
  education text,
  skills text[],
  citizen_verification_status text default 'unverified'
    check (citizen_verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  citizen_doc_type text,
  citizen_doc_number text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 1.2 Private User Details (Strictly isolated NID, emergency phone, bank/payout info)
create table if not exists public.private_user_details (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid references public.profiles(id) on delete cascade unique not null,
  nid_passport_number text,
  emergency_phone text,
  full_delivery_address text,
  tax_identification_no text,
  payout_bank_name text,
  payout_account_no text,
  payout_routing_no text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 1.3 Saved Delivery Addresses (Division/District/Upazila/Thana hierarchy)
create table if not exists public.saved_addresses (
  id uuid primary key default uuid_generate_v4(),
  profile_id uuid references public.profiles(id) on delete cascade not null,
  label text not null,
  recipient_name text not null,
  phone text not null,
  street_address text not null,
  apartment text,
  city text not null,
  division text,
  district text,
  upazila text,
  thana text,
  postal_code text,
  tag text not null default 'home' check (tag in ('home', 'office', 'other')),
  is_default boolean not null default false,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 1.4 Citizen KYC Verifications (Separate from Business KYC)
create table if not exists public.identity_verifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  document_type text not null check (document_type in ('NID', 'Passport', 'Birth Certificate', 'Student ID')),
  document_number text not null,
  document_front_url text,
  document_back_url text,
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'verified', 'rejected')),
  rejection_reason text,
  verified_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 1.5 Citizen KYC Private Document Paths (Stored in private bucket; served via signed URL)
create table if not exists public.identity_documents (
  id uuid primary key default uuid_generate_v4(),
  verification_id uuid references public.identity_verifications(id) on delete cascade not null,
  doc_type text not null,
  storage_path text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);


-- ==============================================================================
-- SECTION 2: STORES, TEAM ACCESS (MULTI-ROLE) & PRODUCT CATALOG
-- ==============================================================================

-- 2.1 Vendor Stores (One owner can operate multiple independent stores/branches)
create table if not exists public.stores (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references public.profiles(id) on delete cascade not null,
  handle text unique not null,
  store_name text not null,
  legal_entity_name text not null,
  business_reg_no text not null,
  tax_id text not null,
  seller_tier text not null default 'retail_seller',
  kyc_status text not null default 'submitted',
  category text not null check (category in ('wholesale', 'retail', 'restaurant', 'services', 'rideshare', 'grocery')),
  is_verified boolean default false,
  status text default 'pending' check (status in ('active', 'pending', 'suspended')),
  commission_tier text default 'Standard 8%',
  rating numeric(3,2) default 5.00 check (rating >= 0.00 and rating <= 5.00),
  total_sales numeric(12,2) default 0.00,
  banner_url text,
  store_address text,
  service_area jsonb not null default '{}'::jsonb,
  lat numeric(9,6),
  lng numeric(9,6),
  service_radius_km numeric(4,1) default 5.0 check (service_radius_km >= 1.0 and service_radius_km <= 20.0),
  is_open boolean default true,
  opening_hours_label text default '9:00 AM - 9:00 PM',
  prep_minutes int default 12 check (prep_minutes >= 0),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.2 Business Memberships & Scoped Team Access (Owner, Manager, Order/Inventory Staff)
create table if not exists public.vendor_memberships (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade not null,
  profile_id uuid references public.profiles(id) on delete cascade not null,
  team_role text not null default 'owner'
    check (team_role in ('owner', 'store_admin', 'manager', 'order_manager', 'inventory_manager', 'accountant', 'marketing_manager', 'staff')),
  active_roles text[] not null default array['retail_merchant']::text[],
  permissions jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'revoked')),
  is_primary boolean not null default false,
  invited_by uuid references public.profiles(id) on delete set null,
  revoked_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (store_id, profile_id)
);

create unique index if not exists idx_vendor_memberships_one_primary
  on public.vendor_memberships(profile_id) where is_primary = true and status = 'active';

-- 2.3 Master Products Catalog (Canonical PMIN Source of Truth - 1:N)
create table if not exists public.master_products (
  id uuid primary key default uuid_generate_v4(),
  pmin text unique,
  barcode text unique,
  title_en text not null,
  title_bn text not null,
  brand text not null default 'Generic',
  category text not null,
  description text,
  canonical_images jsonb not null default '[]'::jsonb,
  specifications jsonb not null default '{}'::jsonb,
  variant_options jsonb not null default '[]'::jsonb,
  variant_offers jsonb not null default '[]'::jsonb,
  is_verified boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.4 Seller Listings (Multi-Vendor Offers & Buy-Box attached to Master Catalog)
create table if not exists public.seller_listings (
  id uuid primary key default uuid_generate_v4(),
  master_product_id uuid references public.master_products(id) on delete restrict not null,
  pmin text,
  store_id uuid references public.stores(id) on delete cascade not null,
  seller_id uuid references public.profiles(id) on delete cascade not null,
  price numeric(10,2) not null check (price >= 0.00),
  original_price numeric(10,2),
  shipping_fee numeric(10,2) not null default 0.00 check (shipping_fee >= 0.00),
  condition text not null default 'New',
  fulfillment_type text not null default 'seller_fulfilled',
  is_buy_box_winner boolean not null default false,
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  trade_mode text not null default 'retail' check (trade_mode in ('retail', 'wholesale')),
  min_wholesale_qty int default 1 check (min_wholesale_qty >= 1),
  wholesale_tiers jsonb default '[]'::jsonb,
  seller_real_photos jsonb default '[]'::jsonb,
  delivery_eta text default '1-2 Days',
  location text default 'Dhaka, Bangladesh',
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.5 Catalog Submissions (Moderator Approval Queue for New Master Products)
create table if not exists public.catalog_submissions (
  id uuid primary key default uuid_generate_v4(),
  seller_id uuid references public.profiles(id) on delete cascade not null,
  proposed_title text not null,
  proposed_brand text,
  proposed_category text not null,
  proposed_description text,
  proposed_images jsonb not null default '[]'::jsonb,
  proposed_price numeric(10,2) not null,
  trade_mode text default 'retail',
  status text default 'pending_review' check (status in ('pending_review', 'approved', 'rejected')),
  ai_confidence_score numeric(4,1) default 95.0,
  ai_audit_notes text,
  reviewed_by uuid references public.profiles(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.6 Store Direct Products (Custom store catalog + optional PMIN link)
create table if not exists public.products (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references public.stores(id) on delete cascade not null,
  master_product_id uuid references public.master_products(id) on delete set null,
  pmin text,
  type text not null check (type in ('wholesale', 'retail', 'food', 'service', 'rides', 'grocery')),
  title text not null,
  description text,
  price numeric(10,2) not null check (price >= 0.00),
  original_price numeric(10,2),
  min_wholesale_qty int default 1,
  wholesale_tiers jsonb default '[]'::jsonb,
  rating numeric(3,2) default 5.00,
  reviews_count int default 0,
  delivery_eta text,
  image_url text not null,
  category text not null,
  in_stock boolean default true,
  metadata jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.7 Product Reviews & Verified Ratings
create table if not exists public.product_reviews (
  id uuid primary key default uuid_generate_v4(),
  product_id uuid references public.products(id) on delete cascade,
  master_product_id uuid references public.master_products(id) on delete cascade,
  seller_listing_id uuid references public.seller_listings(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade not null,
  reviewer_name text,
  rating int not null check (rating >= 1 and rating <= 5),
  comment text not null,
  review_photos jsonb default '[]'::jsonb,
  is_verified_purchase boolean default true,
  seller_reply text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2.8 Product Q&A Threads (Buyer questions & Store owner/admin answers)
create table if not exists public.product_questions (
  id uuid primary key default uuid_generate_v4(),
  product_id text not null,
  author_id text not null,
  author_name text not null,
  question text not null,
  answer text,
  answered_by text,
  answered_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);


-- ==============================================================================
-- SECTION 3: ORDERS, PAYMENTS, WALLET, ESCROW & DELIVERY LOGISTICS
-- ==============================================================================

-- 3.1 Customer Orders (Authoritative server-computed pricing & idempotency)
create table if not exists public.orders (
  id uuid primary key default uuid_generate_v4(),
  public_order_id text unique,
  idempotency_key text unique,
  customer_id uuid references public.profiles(id) on delete cascade not null,
  store_id text,
  store_name text,
  subtotal numeric(10,2) not null check (subtotal >= 0.00),
  delivery_fee numeric(10,2) default 0.00 check (delivery_fee >= 0.00),
  tax numeric(10,2) default 0.00 check (tax >= 0.00),
  discount numeric(10,2) not null default 0.00,
  promo_code text,
  total numeric(10,2) not null check (total >= 0.00),
  status text not null default 'confirmed'
    check (status in ('confirmed', 'preparing', 'in_transit', 'delivered', 'cancelled')),
  delivery_address text not null,
  payment_method text not null,
  items jsonb not null,
  buyer_name text,
  buyer_phone text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3.2 Gateway Payment Sessions (bKash, Nagad, SSLCommerz tracking)
create table if not exists public.payment_sessions (
  id text primary key,
  uid text not null,
  provider text not null check (provider in ('bkash', 'nagad', 'sslcommerz')),
  purpose text not null check (purpose in ('wallet_deposit', 'order_checkout')),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'BDT',
  order_id text,
  customer_phone text,
  mode text not null check (mode in ('live', 'sandbox')),
  gateway_reference text not null,
  trx_id text,
  status text not null default 'initiated' check (status in ('initiated', 'completed', 'failed', 'cancelled')),
  idempotency_key text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create unique index if not exists idx_payment_sessions_uid_idem
  on public.payment_sessions(uid, idempotency_key)
  where idempotency_key is not null;

-- 3.3 Wallet Ledger Transactions (Immutable financial audit trail)
create table if not exists public.wallet_transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null
    check (type in ('deposit', 'withdrawal', 'transfer', 'purchase', 'cashback', 'escrow_hold', 'escrow_release')),
  amount numeric(12,2) not null check (amount >= 0.00),
  description text not null,
  status text not null default 'completed',
  reference_id text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create unique index if not exists idx_wallet_transactions_unique_ref
  on public.wallet_transactions(reference_id)
  where reference_id is not null;

-- 3.4 Escrow Holds & Releases
create table if not exists public.escrow_records (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade unique not null,
  buyer_id uuid references public.profiles(id) on delete cascade not null,
  vendor_id uuid references public.profiles(id) on delete cascade not null,
  amount_bdt numeric(12,2) not null check (amount_bdt >= 0.00),
  status text not null default 'held' check (status in ('held', 'released', 'refunded', 'disputed')),
  dispute_reason text,
  released_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3.5 Shipment Waybills & Courier POD OTP
create table if not exists public.shipment_waybills (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid references public.orders(id) on delete cascade unique not null,
  tracking_number text unique not null,
  courier_partner text not null default 'PaikarForce'
    check (courier_partner in ('PaikarForce', 'Steadfast', 'Pathao', 'RedX')),
  status text not null default 'PENDING',
  delivery_otp text not null,
  assigned_courier_profile_id uuid references public.profiles(id) on delete set null,
  pickup_location text not null,
  drop_location text not null,
  shipping_fee_bdt numeric(10,2) default 60.00 check (shipping_fee_bdt >= 0.00),
  pod_verified_at timestamp with time zone,
  checkpoints jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3.6 Reverse Return Pickups
create table if not exists public.return_pickups (
  id uuid primary key default uuid_generate_v4(),
  shipment_id uuid references public.shipment_waybills(id) on delete cascade not null,
  return_waybill text unique not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  reason text not null,
  pickup_address text not null,
  courier_partner text not null default 'PaikarForce',
  status text not null default 'PICKUP_SCHEDULED',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);


-- ==============================================================================
-- SECTION 4: B2B, SOCIAL, PHARMACY, MESSAGING, ANALYTICS & FILE ASSETS
-- ==============================================================================

-- 4.1 B2B Wholesale RFQs (Request for Quotation)
create table if not exists public.paikarmart_rfqs (
  id text primary key,
  "buyerId" text not null,
  "buyerName" text not null,
  "itemTitle" text not null,
  quantity int not null check (quantity > 0),
  "targetPricePerUnit" numeric(12,2) default 0.00,
  specifications text,
  "deliveryDeadline" text,
  status text not null default 'pending'
    check (status in ('pending', 'negotiating', 'quoted', 'accepted', 'rejected')),
  quotes jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.2 B2B Wholesale Sample Requests
create table if not exists public.wholesale_samples (
  id text primary key,
  requester_uid text not null,
  requester_name text not null,
  product_id text not null,
  product_title text not null,
  supplier_name text,
  quantity int not null default 1 check (quantity > 0),
  shipping_address text not null,
  notes text,
  status text not null default 'requested'
    check (status in ('requested', 'approved', 'shipped', 'delivered', 'rejected')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.3 Social Commerce Feed Posts
create table if not exists public.social_posts (
  id uuid primary key default uuid_generate_v4(),
  author_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  media_url text,
  file_asset_id uuid references public.file_assets(id) on delete set null,
  tagged_product_id uuid references public.products(id) on delete set null,
  likes_count int default 0 check (likes_count >= 0),
  shares_count int default 0 check (shares_count >= 0),
  is_sponsored boolean default false,
  ad_network text,
  post_type text not null default 'general'
    check (post_type in ('general', 'story', 'offer_promo', 'demand_post', 'reel')),
  expires_at timestamp with time zone,
  citizen_category text default 'general'
    check (citizen_category in ('general', 'homemade', 'bid', 'property_rent', 'used_goods')),
  ai_safety_status text default 'safe'
    check (ai_safety_status in ('safe', 'low_risk', 'high_risk_flagged', 'pending_human_review')),
  ai_risk_flags text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.4 Content Moderation Queue (Fail-closed AI flagged posts)
create table if not exists public.flagged_posts (
  id text primary key,
  author_uid text not null,
  content_excerpt text not null,
  flagged_keywords jsonb not null default '[]'::jsonb,
  status text not null default 'pending_human_review'
    check (status in ('pending_human_review', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.5 Pharmacy & Grocery Prescription / List Uploads
create table if not exists public.prescription_uploads (
  id uuid primary key default uuid_generate_v4(),
  reference_code text unique not null,
  order_id_ref text not null,
  order_type text not null default 'pharmacy_rx' check (order_type in ('pharmacy_rx', 'grocery_list')),
  customer_id text not null,
  contact_phone text not null,
  delivery_address text not null,
  notes text,
  file_name text,
  mime_type text,
  status text not null default 'submitted'
    check (status in ('submitted', 'pharmacist_review', 'quoted', 'dispatched')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.6 Messaging Conversations & Messages
create table if not exists public.conversations (
  id text primary key,
  owner_uid text not null,
  participant_uid text,
  participant_name text not null,
  participant_avatar text,
  participant_role text not null default 'vendor',
  store_id text,
  product_id text,
  product_title text,
  last_message text,
  unread_count int not null default 0,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id text references public.conversations(id) on delete cascade not null,
  sender_uid text not null,
  sender_name text not null,
  text text not null,
  attachments jsonb not null default '[]'::jsonb,
  is_ai_suggested boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.7 Persistent User Notifications
create table if not exists public.notifications (
  id uuid primary key default uuid_generate_v4(),
  auth_uid text not null,
  type text not null default 'system' check (type in ('order', 'booking', 'social', 'system', 'wallet')),
  title text not null,
  message text not null,
  read boolean not null default false,
  action_tab text,
  link_id text,
  avatar text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.8 Engagement Analytics Events (Merchant Insights)
create table if not exists public.analytics (
  id uuid primary key default uuid_generate_v4(),
  event_type text not null check (event_type in ('product_view', 'cart_add', 'search_query', 'buy_now')),
  session_id text not null,
  user_id text,
  product_id text,
  product_title text,
  store_id text,
  store_name text,
  category text,
  search_query text,
  quantity int not null default 1 check (quantity >= 1),
  price_bdt numeric(12,2),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4.9 Storage File Assets Registry (Signed URL & Ownership Control)
create table if not exists public.file_assets (
  id uuid primary key default uuid_generate_v4(),
  owner_uid text not null,
  profile_id uuid references public.profiles(id) on delete set null,
  purpose text not null default 'images',
  bucket text not null,
  storage_path text not null,
  public_url text,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  original_name text,
  is_private boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);


-- ==============================================================================
-- SECTION 5: ZERO-PII PUBLIC VIEW, HELPER FUNCTIONS & ATOMIC FINANCIAL RPCs
-- ==============================================================================

-- 5.1 Safe Public @handle Showcase View (No email, phone, NID, or wallet)
create or replace view public.public_handle_profiles as
select
  p.id,
  p.handle,
  p.name,
  p.avatar_url,
  p.location,
  p.trust_level,
  p.is_verified,
  s.id as store_id,
  s.store_name,
  s.category as store_category,
  s.rating as store_rating,
  s.is_open as store_is_open,
  s.opening_hours_label,
  s.service_radius_km,
  s.prep_minutes
from public.profiles p
left join public.stores s on s.owner_id = p.id and s.status = 'active';

grant select on public.public_handle_profiles to anon, authenticated;

-- 5.2 Auth / Role Helper Functions
create or replace function public.current_profile_id()
returns uuid
language sql
security definer
stable
set search_path = ''
as $$
  select p.id from public.profiles p where p.auth_uid = auth.uid()::text limit 1;
$$;

create or replace function public.current_profile_security_state()
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'role', p.role,
    'active_roles', p.active_roles,
    'trust_level', p.trust_level,
    'wallet_balance', p.wallet_balance,
    'reward_points', p.reward_points,
    'is_verified', p.is_verified
  )
  from public.profiles p
  where p.auth_uid = auth.uid()::text
  limit 1;
$$;

create or replace function public.has_role(required_role text)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  return exists (
    select 1 from public.profiles p
    where p.auth_uid = auth.uid()::text
      and (
        p.role = required_role
        or required_role = any(p.active_roles)
        or p.role = 'super_admin'
        or 'super_admin' = any(p.active_roles)
      )
  );
end;
$$;

-- 5.3 Atomic Wallet Ledger Credit/Debit RPC (Row-Level Locking + Idempotency)
create or replace function public.apply_wallet_ledger_atomic(
  p_profile_id uuid,
  p_type text,
  p_amount numeric,
  p_description text,
  p_reference_id text,
  p_coins_delta int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.wallet_transactions%rowtype;
  v_profile public.profiles%rowtype;
  v_next_balance numeric(12,2);
  v_next_coins int;
  v_delta numeric(12,2);
  v_tx public.wallet_transactions%rowtype;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  if p_reference_id is not null and btrim(p_reference_id) <> '' then
    select * into v_existing
    from public.wallet_transactions
    where reference_id = p_reference_id
    limit 1;

    if found then
      return jsonb_build_object(
        'duplicate', true,
        'transaction', to_jsonb(v_existing)
      );
    end if;
  end if;

  select * into v_profile
  from public.profiles
  where id = p_profile_id
  for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  v_delta := case when p_type in ('withdrawal', 'purchase', 'transfer', 'escrow_hold') then -p_amount else p_amount end;
  v_next_balance := round((coalesce(v_profile.wallet_balance, 0) + v_delta)::numeric, 2);
  if v_next_balance < 0 then
    raise exception 'INSUFFICIENT_BALANCE';
  end if;

  v_next_coins := greatest(0, coalesce(v_profile.reward_points, 0) + coalesce(p_coins_delta, 0));

  update public.profiles
  set wallet_balance = v_next_balance,
      reward_points = v_next_coins,
      updated_at = timezone('utc'::text, now())
  where id = p_profile_id;

  insert into public.wallet_transactions (user_id, type, amount, description, status, reference_id)
  values (p_profile_id, p_type, p_amount, p_description, 'completed', nullif(btrim(p_reference_id), ''))
  returning * into v_tx;

  return jsonb_build_object(
    'duplicate', false,
    'balance', v_next_balance,
    'coins', v_next_coins,
    'transaction', to_jsonb(v_tx)
  );
end;
$$;

-- 5.4 Atomic Reward Coins Redemption RPC
create or replace function public.redeem_wallet_coins_atomic(
  p_profile_id uuid,
  p_coins int,
  p_reference_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_bdt_value numeric(12,2);
  v_next_balance numeric(12,2);
  v_next_coins int;
  v_tx public.wallet_transactions%rowtype;
begin
  if p_coins is null or p_coins < 10 then
    raise exception 'INVALID_COINS';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_profile_id
  for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  if coalesce(v_profile.reward_points, 0) < p_coins then
    raise exception 'INSUFFICIENT_COINS';
  end if;

  v_bdt_value := floor(p_coins / 5)::numeric(12,2);
  v_next_coins := v_profile.reward_points - p_coins;
  v_next_balance := round((coalesce(v_profile.wallet_balance, 0) + v_bdt_value)::numeric, 2);

  update public.profiles
  set wallet_balance = v_next_balance,
      reward_points = v_next_coins,
      updated_at = timezone('utc'::text, now())
  where id = p_profile_id;

  insert into public.wallet_transactions (user_id, type, amount, description, status, reference_id)
  values (p_profile_id, 'cashback', v_bdt_value, format('%s reward coins converted to BDT %s', p_coins, v_bdt_value), 'completed', p_reference_id)
  returning * into v_tx;

  return jsonb_build_object(
    'bdtValue', v_bdt_value,
    'balance', v_next_balance,
    'coins', v_next_coins,
    'transaction', to_jsonb(v_tx)
  );
end;
$$;

-- 5.5 Atomic Escrow Hold & Release RPCs
create or replace function public.create_escrow_hold_atomic(
  p_order_id uuid,
  p_buyer_id uuid,
  p_vendor_id uuid,
  p_amount numeric,
  p_order_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.escrow_records%rowtype;
  v_buyer public.profiles%rowtype;
  v_next_balance numeric(12,2);
  v_escrow public.escrow_records%rowtype;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'INVALID_ESCROW_PARAMS';
  end if;

  select * into v_existing from public.escrow_records where order_id = p_order_id limit 1;
  if found then
    return jsonb_build_object('duplicate', true, 'escrow', to_jsonb(v_existing));
  end if;

  select * into v_buyer from public.profiles where id = p_buyer_id for update;
  if not found then
    raise exception 'ORDER_OR_PROFILE_NOT_FOUND';
  end if;

  if coalesce(v_buyer.wallet_balance, 0) < p_amount then
    raise exception 'INSUFFICIENT_BALANCE';
  end if;

  v_next_balance := round((v_buyer.wallet_balance - p_amount)::numeric, 2);
  update public.profiles
  set wallet_balance = v_next_balance,
      updated_at = timezone('utc'::text, now())
  where id = p_buyer_id;

  insert into public.escrow_records (order_id, buyer_id, vendor_id, amount_bdt, status)
  values (p_order_id, p_buyer_id, p_vendor_id, p_amount, 'held')
  returning * into v_escrow;

  insert into public.wallet_transactions (user_id, type, amount, description, status, reference_id)
  values (p_buyer_id, 'escrow_hold', p_amount, format('Escrow Hold Locked — %s', coalesce(p_order_key, p_order_id::text)), 'completed', v_escrow.id::text);

  return jsonb_build_object('duplicate', false, 'escrow', to_jsonb(v_escrow));
end;
$$;

create or replace function public.release_escrow_atomic(
  p_escrow_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_escrow public.escrow_records%rowtype;
  v_vendor public.profiles%rowtype;
  v_now timestamp with time zone := timezone('utc'::text, now());
begin
  select * into v_escrow from public.escrow_records where id = p_escrow_id for update;
  if not found then
    raise exception 'ESCROW_NOT_FOUND';
  end if;

  if v_escrow.status = 'disputed' then
    raise exception 'ESCROW_DISPUTED';
  end if;

  if v_escrow.status = 'released' then
    return jsonb_build_object('alreadyReleased', true, 'escrow', to_jsonb(v_escrow));
  end if;

  update public.escrow_records
  set status = 'released',
      released_at = v_now
  where id = p_escrow_id and status = 'held'
  returning * into v_escrow;

  select * into v_vendor from public.profiles where id = v_escrow.vendor_id for update;
  if found then
    update public.profiles
    set wallet_balance = round((coalesce(v_vendor.wallet_balance, 0) + v_escrow.amount_bdt)::numeric, 2),
        updated_at = v_now
    where id = v_escrow.vendor_id;
  end if;

  insert into public.wallet_transactions (user_id, type, amount, description, status, reference_id)
  values (
    v_escrow.vendor_id,
    'escrow_release',
    v_escrow.amount_bdt,
    format('Escrow Payout Released — Order %s', left(v_escrow.order_id::text, 8)),
    'completed',
    v_escrow.id::text
  )
  on conflict do nothing;

  return jsonb_build_object('alreadyReleased', false, 'escrow', to_jsonb(v_escrow));
end;
$$;

-- Lock financial RPC execution exclusively to server-side service_role
revoke all on function public.apply_wallet_ledger_atomic(uuid, text, numeric, text, text, int) from public, anon, authenticated;
revoke all on function public.redeem_wallet_coins_atomic(uuid, int, text) from public, anon, authenticated;
revoke all on function public.create_escrow_hold_atomic(uuid, uuid, uuid, numeric, text) from public, anon, authenticated;
revoke all on function public.release_escrow_atomic(uuid) from public, anon, authenticated;

grant execute on function public.apply_wallet_ledger_atomic(uuid, text, numeric, text, text, int) to service_role;
grant execute on function public.redeem_wallet_coins_atomic(uuid, int, text) to service_role;
grant execute on function public.create_escrow_hold_atomic(uuid, uuid, uuid, numeric, text) to service_role;
grant execute on function public.release_escrow_atomic(uuid) to service_role;

-- 5.6 Automated Timestamp Trigger
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists set_saved_addresses_updated_at on public.saved_addresses;
create trigger set_saved_addresses_updated_at before update on public.saved_addresses
  for each row execute function public.handle_updated_at();

drop trigger if exists set_identity_verifications_updated_at on public.identity_verifications;
create trigger set_identity_verifications_updated_at before update on public.identity_verifications
  for each row execute function public.handle_updated_at();

drop trigger if exists set_vendor_memberships_updated_at on public.vendor_memberships;
create trigger set_vendor_memberships_updated_at before update on public.vendor_memberships
  for each row execute function public.handle_updated_at();

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at before update on public.orders
  for each row execute function public.handle_updated_at();

drop trigger if exists set_shipment_waybills_updated_at on public.shipment_waybills;
create trigger set_shipment_waybills_updated_at before update on public.shipment_waybills
  for each row execute function public.handle_updated_at();

drop trigger if exists set_conversations_updated_at on public.conversations;
create trigger set_conversations_updated_at before update on public.conversations
  for each row execute function public.handle_updated_at();

drop trigger if exists set_payment_sessions_updated_at on public.payment_sessions;
create trigger set_payment_sessions_updated_at before update on public.payment_sessions
  for each row execute function public.handle_updated_at();



-- ==============================================================================
-- SECTION 6: ROW LEVEL SECURITY (RLS) — ZERO-TRUST HARDENED POLICIES
-- ==============================================================================

alter table public.profiles enable row level security;
alter table public.private_user_details enable row level security;
alter table public.saved_addresses enable row level security;
alter table public.identity_verifications enable row level security;
alter table public.identity_documents enable row level security;
alter table public.stores enable row level security;
alter table public.vendor_memberships enable row level security;
alter table public.master_products enable row level security;
alter table public.seller_listings enable row level security;
alter table public.catalog_submissions enable row level security;
alter table public.products enable row level security;
alter table public.product_reviews enable row level security;
alter table public.product_questions enable row level security;
alter table public.orders enable row level security;
alter table public.payment_sessions enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.escrow_records enable row level security;
alter table public.shipment_waybills enable row level security;
alter table public.return_pickups enable row level security;
alter table public.paikarmart_rfqs enable row level security;
alter table public.wholesale_samples enable row level security;
alter table public.social_posts enable row level security;
alter table public.flagged_posts enable row level security;
alter table public.prescription_uploads enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.analytics enable row level security;
alter table public.file_assets enable row level security;

-- Profiles (Owner + Governance Admins only; anti-privilege-escalation check)
create policy "Profiles readable only by owner or governance admins"
  on public.profiles for select
  using (auth.uid()::text = auth_uid or public.has_role('admin') or public.has_role('super_admin') or public.has_role('moderator'));

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (
    auth.uid()::text = auth_uid
    and role = 'consumer'
    and active_roles = array['consumer']::text[]
    and trust_level = 1
    and wallet_balance = 0
    and reward_points = 0
    and is_verified = false
  );

create policy "Users can update only their own profile"
  on public.profiles for update
  using (auth.uid()::text = auth_uid or public.has_role('super_admin') or public.has_role('admin'))
  with check (
    (
      auth.uid()::text = auth_uid
      and public.current_profile_security_state() = jsonb_build_object(
        'role', role,
        'active_roles', active_roles,
        'trust_level', trust_level,
        'wallet_balance', wallet_balance,
        'reward_points', reward_points,
        'is_verified', is_verified
      )
    )
    or public.has_role('super_admin')
    or public.has_role('admin')
  );

create policy "Users or super admins can delete profile"
  on public.profiles for delete
  using (auth.uid()::text = auth_uid or public.has_role('super_admin'));

-- Private User Details & Saved Addresses
create policy "Private details viewable only by owner or admin"
  on public.private_user_details for select
  using (profile_id = public.current_profile_id() or public.has_role('super_admin') or public.has_role('admin'));

create policy "Users can insert their own private details"
  on public.private_user_details for insert
  with check (profile_id = public.current_profile_id());

create policy "Private details manageable by owner or super admin"
  on public.private_user_details for update
  using (profile_id = public.current_profile_id() or public.has_role('super_admin'))
  with check (profile_id = public.current_profile_id() or public.has_role('super_admin'));

create policy "Private details deletable by owner or super admin"
  on public.private_user_details for delete
  using (profile_id = public.current_profile_id() or public.has_role('super_admin'));

create policy "Users manage their saved addresses"
  on public.saved_addresses for all
  using (profile_id = public.current_profile_id() or public.has_role('super_admin'))
  with check (profile_id = public.current_profile_id() or public.has_role('super_admin'));

-- Citizen KYC Verifications & Documents
create policy "Citizens and reviewers view identity verifications"
  on public.identity_verifications for select
  using (user_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Citizens submit their own identity verification"
  on public.identity_verifications for insert
  with check (user_id = public.current_profile_id());

create policy "Governance admins review identity verifications"
  on public.identity_verifications for update
  using (public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Citizens and reviewers view identity documents"
  on public.identity_documents for select
  using (
    exists (select 1 from public.identity_verifications iv where iv.id = verification_id and iv.user_id = public.current_profile_id())
    or public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin')
  );

create policy "Citizens attach documents to their verification"
  on public.identity_documents for insert
  with check (
    exists (select 1 from public.identity_verifications iv where iv.id = verification_id and iv.user_id = public.current_profile_id())
  );

-- Stores & Vendor Memberships
create policy "Active stores are viewable by everyone"
  on public.stores for select
  using (status = 'active' or owner_id = public.current_profile_id());

create policy "Users can register stores as vendors"
  on public.stores for insert
  with check (owner_id = public.current_profile_id() and public.has_role('vendor'));

create policy "Store owners and admins update stores"
  on public.stores for update
  using (owner_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'))
  with check (owner_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Store owners and super admins delete stores"
  on public.stores for delete
  using (owner_id = public.current_profile_id() or public.has_role('super_admin'));

create policy "Members view their vendor memberships"
  on public.vendor_memberships for select
  using (profile_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Users request vendor memberships"
  on public.vendor_memberships for insert
  with check (profile_id = public.current_profile_id() and status = 'pending');

create policy "Members and admins update vendor memberships"
  on public.vendor_memberships for update
  using (profile_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'))
  with check (profile_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Members and admins remove vendor memberships"
  on public.vendor_memberships for delete
  using (profile_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

-- Catalog, Listings, Submissions, Products, Reviews & Q&A
create policy "Master products are viewable by everyone"
  on public.master_products for select using (true);

create policy "Admins and Moderators manage master products"
  on public.master_products for all
  using (public.has_role('admin') or public.has_role('moderator') or public.has_role('super_admin'));

create policy "Seller listings are viewable by everyone"
  on public.seller_listings for select using (true);

create policy "Vendors attach offers to master products"
  on public.seller_listings for insert
  with check (seller_id = public.current_profile_id() and public.has_role('vendor'));

create policy "Vendors update only their own listings"
  on public.seller_listings for update
  using (seller_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'))
  with check (seller_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Vendors delete only their own listings"
  on public.seller_listings for delete
  using (seller_id = public.current_profile_id() or public.has_role('super_admin') or public.has_role('admin'));

create policy "Sellers and Admins view catalog submissions"
  on public.catalog_submissions for select
  using (seller_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Sellers submit new catalog items"
  on public.catalog_submissions for insert
  with check (seller_id = public.current_profile_id() and public.has_role('vendor'));

create policy "Admins and moderators review submissions"
  on public.catalog_submissions for update
  using (seller_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Products are viewable by everyone"
  on public.products for select using (true);

create policy "Vendors insert products for their own store"
  on public.products for insert
  with check (public.has_role('vendor') and exists (select 1 from public.stores s where s.id = store_id and s.owner_id = public.current_profile_id()));

create policy "Vendors update only their own store products"
  on public.products for update
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = public.current_profile_id()) or public.has_role('admin') or public.has_role('super_admin'))
  with check (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = public.current_profile_id()) or public.has_role('admin') or public.has_role('super_admin'));

create policy "Vendors delete only their own store products"
  on public.products for delete
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = public.current_profile_id()) or public.has_role('super_admin') or public.has_role('admin'));

create policy "Product reviews are viewable by everyone"
  on public.product_reviews for select using (true);

create policy "Verified users post reviews"
  on public.product_reviews for insert
  with check (user_id = public.current_profile_id());

create policy "Users update only their own reviews"
  on public.product_reviews for update
  using (user_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Users delete only their own reviews"
  on public.product_reviews for delete
  using (user_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('super_admin'));

create policy "Product Q&A threads are publicly readable"
  on public.product_questions for select using (true);

create policy "Authenticated users submit product questions"
  on public.product_questions for insert
  with check (author_id = public.current_profile_id()::text);

create policy "Store owners and admins answer product questions"
  on public.product_questions for update
  using (
    public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin')
    or exists (
      select 1 from public.seller_listings sl
      join public.stores s on s.id = sl.store_id
      where (sl.id::text = product_questions.product_id or sl.master_product_id::text = product_questions.product_id)
        and s.owner_id = public.current_profile_id()
    )
  );

-- Orders, Payments, Wallet, Escrow & Logistics
create policy "Customers and admins view orders"
  on public.orders for select
  using (customer_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin') or public.has_role('moderator'));

create policy "Customers place orders for themselves"
  on public.orders for insert
  with check (customer_id = public.current_profile_id());

create policy "Customers update only their own pending orders"
  on public.orders for update
  using ((customer_id = public.current_profile_id() and status in ('confirmed', 'preparing')) or public.has_role('admin') or public.has_role('super_admin'))
  with check ((customer_id = public.current_profile_id() and status in ('confirmed', 'cancelled')) or public.has_role('admin') or public.has_role('super_admin'));

create policy "Only super admins delete orders"
  on public.orders for delete
  using (public.has_role('super_admin'));

create policy "Users view only their own payment sessions"
  on public.payment_sessions for select
  using (auth.uid()::text = uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Only admins mutate payment sessions directly"
  on public.payment_sessions for all
  using (public.has_role('admin') or public.has_role('super_admin'));

create policy "Users view only their own wallet transactions"
  on public.wallet_transactions for select
  using (user_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Only admins mutate wallet ledger directly"
  on public.wallet_transactions for all
  using (public.has_role('super_admin') or public.has_role('admin'));

create policy "Buyers, vendors, and admins view relevant escrow"
  on public.escrow_records for select
  using (buyer_id = public.current_profile_id() or vendor_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Only admins mutate escrow records directly"
  on public.escrow_records for all
  using (public.has_role('super_admin') or public.has_role('admin'));

create policy "Customers, assigned couriers and admins view waybills"
  on public.shipment_waybills for select
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = public.current_profile_id())
    or assigned_courier_profile_id = public.current_profile_id()
    or public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin')
  );

create policy "Admins manage shipment waybills"
  on public.shipment_waybills for all
  using (public.has_role('admin') or public.has_role('super_admin'));

create policy "Users view their own return pickups"
  on public.return_pickups for select
  using (user_id = public.current_profile_id() or public.has_role('admin') or public.has_role('super_admin'));

create policy "Users create return pickups for their own orders"
  on public.return_pickups for insert
  with check (user_id = public.current_profile_id());

-- B2B, Social, Moderation, Prescriptions, Chat, Notifications, Analytics & Files
create policy "Buyers, verified vendors, and admins view RFQs"
  on public.paikarmart_rfqs for select
  using (auth.uid()::text = "buyerId" or public.has_role('vendor') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Authenticated buyers create their own RFQs"
  on public.paikarmart_rfqs for insert
  with check (auth.uid()::text = "buyerId");

create policy "Buyers and admins update RFQ status"
  on public.paikarmart_rfqs for update
  using (auth.uid()::text = "buyerId" or public.has_role('admin') or public.has_role('super_admin'));

create policy "Buyers, vendors, and admins view sample requests"
  on public.wholesale_samples for select
  using (auth.uid()::text = requester_uid or public.has_role('vendor') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Authenticated users submit sample requests"
  on public.wholesale_samples for insert
  with check (auth.uid()::text = requester_uid);

create policy "Social posts viewable by everyone"
  on public.social_posts for select using (true);

create policy "Users create social posts"
  on public.social_posts for insert
  with check (author_id = public.current_profile_id());

create policy "Authors and moderators update posts"
  on public.social_posts for update
  using (author_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('super_admin'));

create policy "Authors and moderators delete posts"
  on public.social_posts for delete
  using (author_id = public.current_profile_id() or public.has_role('moderator') or public.has_role('super_admin'));

create policy "Moderators and admins manage flagged posts"
  on public.flagged_posts for all
  using (public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'))
  with check (public.has_role('moderator') or public.has_role('admin') or public.has_role('super_admin'));

create policy "Customers and admins view their prescription uploads"
  on public.prescription_uploads for select
  using (customer_id = public.current_profile_id()::text or public.has_role('admin') or public.has_role('super_admin'));

create policy "Customers submit prescription or grocery uploads"
  on public.prescription_uploads for insert
  with check (customer_id = public.current_profile_id()::text);

create policy "Participants view their own conversations"
  on public.conversations for select
  using (auth.uid()::text = owner_uid or auth.uid()::text = participant_uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Participants create conversations"
  on public.conversations for insert
  with check (auth.uid()::text = owner_uid);

create policy "Participants view messages in their conversations"
  on public.messages for select
  using (
    auth.uid()::text = sender_uid
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.owner_uid = auth.uid()::text or c.participant_uid = auth.uid()::text)
    )
    or public.has_role('admin') or public.has_role('super_admin')
  );

create policy "Participants send messages in their conversations"
  on public.messages for insert
  with check (auth.uid()::text = sender_uid);

create policy "Users view their own notifications"
  on public.notifications for select
  using (auth.uid()::text = auth_uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Users create their own notifications"
  on public.notifications for insert
  with check (auth.uid()::text = auth_uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Users update their own notifications"
  on public.notifications for update
  using (auth.uid()::text = auth_uid or public.has_role('admin') or public.has_role('super_admin'))
  with check (auth.uid()::text = auth_uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Users delete their own notifications"
  on public.notifications for delete
  using (auth.uid()::text = auth_uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Shoppers and guests log engagement analytics events"
  on public.analytics for insert
  with check (event_type in ('product_view', 'cart_add', 'search_query', 'buy_now'));

create policy "Store owners and admins view engagement analytics"
  on public.analytics for select
  using (
    public.has_role('admin') or public.has_role('super_admin')
    or exists (select 1 from public.stores s where s.id::text = analytics.store_id and s.owner_id = public.current_profile_id())
  );

create policy "Public or owner-scoped file asset metadata readable"
  on public.file_assets for select
  using (is_private = false or auth.uid()::text = owner_uid or public.has_role('admin') or public.has_role('super_admin'));

create policy "Authenticated users record only their own file assets"
  on public.file_assets for insert
  with check (auth.uid()::text = owner_uid);

create policy "Owners and admins delete file assets"
  on public.file_assets for delete
  using (auth.uid()::text = owner_uid or public.has_role('admin') or public.has_role('super_admin'));


-- ==============================================================================
-- SECTION 7: PERFORMANCE INDEXES
-- ==============================================================================

create index if not exists idx_profiles_auth_uid on public.profiles(auth_uid);
create index if not exists idx_profiles_email on public.profiles(email);
create index if not exists idx_profiles_handle on public.profiles(handle);
create index if not exists idx_private_details_profile on public.private_user_details(profile_id);
create index if not exists idx_saved_addresses_profile on public.saved_addresses(profile_id, is_default);
create index if not exists idx_stores_handle on public.stores(handle);
create index if not exists idx_vendor_memberships_profile on public.vendor_memberships(profile_id, status);
create index if not exists idx_vendor_memberships_store on public.vendor_memberships(store_id, status);
create index if not exists idx_master_products_pmin on public.master_products(pmin);
create index if not exists idx_seller_listings_pmin on public.seller_listings(pmin);
create index if not exists idx_seller_listings_buybox on public.seller_listings(master_product_id, is_active, is_buy_box_winner);
create index if not exists idx_catalog_submissions_seller on public.catalog_submissions(seller_id);
create index if not exists idx_product_reviews_product on public.product_reviews(product_id);
create index if not exists idx_product_reviews_master_product on public.product_reviews(master_product_id);
create index if not exists idx_product_questions_product on public.product_questions(product_id);
create index if not exists idx_orders_idempotency on public.orders(idempotency_key);
create index if not exists idx_orders_public_order_id on public.orders(public_order_id);
create index if not exists idx_shipment_tracking on public.shipment_waybills(tracking_number);
create index if not exists idx_shipment_waybills_assigned_courier on public.shipment_waybills(assigned_courier_profile_id);
create index if not exists idx_wallet_transactions_user on public.wallet_transactions(user_id);
create index if not exists idx_escrow_records_order on public.escrow_records(order_id);
create index if not exists idx_prescription_uploads_customer on public.prescription_uploads(customer_id);
create index if not exists idx_conversations_owner on public.conversations(owner_uid, updated_at desc);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at asc);
create index if not exists idx_wholesale_samples_requester on public.wholesale_samples(requester_uid, created_at desc);
create index if not exists idx_notifications_auth_uid_created on public.notifications(auth_uid, created_at desc);
create index if not exists idx_analytics_event_created on public.analytics(event_type, created_at desc);
create index if not exists idx_analytics_store_created on public.analytics(store_id, created_at desc);
create index if not exists idx_analytics_product_id on public.analytics(product_id);
create index if not exists idx_file_assets_owner on public.file_assets(owner_uid, created_at desc);
create index if not exists idx_flagged_posts_status_created on public.flagged_posts(status, created_at desc);
create index if not exists idx_orders_customer_created on public.orders(customer_id, created_at desc);
create index if not exists idx_stores_owner on public.stores(owner_id);
create index if not exists idx_seller_listings_store on public.seller_listings(store_id);
create index if not exists idx_seller_listings_seller on public.seller_listings(seller_id);
create index if not exists idx_products_store on public.products(store_id);
create index if not exists idx_social_posts_created on public.social_posts(created_at desc);
create index if not exists idx_social_posts_author on public.social_posts(author_id);



-- ==============================================================================
-- SECTION 8: SUPABASE STORAGE BUCKETS (Spark-Free Alternative to Firebase Storage)
-- ==============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'paikarmart-avatars',
    'paikarmart-avatars',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'paikarmart-kyc-docs',
    'paikarmart-kyc-docs',
    false,
    6291456,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do nothing;
