-- ==============================================================================
-- PaikarMart — Master PostgreSQL Seed Data (Production-Ready & Idempotent)
-- ==============================================================================
-- Target: PaikarMartDB (Supabase Free PostgreSQL)
-- Safe to re-run: Uses ON CONFLICT DO NOTHING on unique keys and primary IDs.
-- Populates:
--   1. Core Admin & Merchant Profiles (ABS Munna + 3 Verified Merchants + 1 Customer)
--   2. Private User Details & Verified Addresses
--   3. 3 Verified Stores (Dhaka Wholesale Hub, Bengal Gadgets, Fresh Bazar)
--   4. Vendor Memberships & Role Permissions
--   5. 7 Master Products (PMINs: Tech, Grocery, Lifestyle, Factory Supplies)
--   6. 7 Seller Listings (Buy-Box winners, stock, B2B wholesale MOQ tiers)
--   7. 7 Store Direct Products (Full compatibility with frontend catalog)
--   8. Realistic Product Reviews & Store Q&A Threads
--   9. Initial Social Feed Posts (with tagged products)
--  10. Sample B2B Wholesale RFQ & Wholesale Sample Request
--  11. Verified Escrow & Waybill Tracking Sample
--  12. Welcome System Notifications
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. USER PROFILES (profiles)
-- ------------------------------------------------------------------------------
insert into public.profiles (
  id, auth_uid, email, phone, name, handle, avatar_url, role, active_roles,
  location, trust_level, wallet_balance, reward_points, is_verified, citizen_verification_status
) values
  (
    'a0000000-0000-0000-0000-000000000001',
    'firebase-admin-abs-munna',
    'abs.munna1@gmail.com',
    '+8801700000001',
    'ABS Munna',
    '@absmunna',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    'super_admin',
    array['super_admin', 'admin', 'vendor', 'consumer']::text[],
    'Gulshan 2, Dhaka, Bangladesh',
    7,
    50000.00,
    2500,
    true,
    'verified'
  ),
  (
    'a0000000-0000-0000-0000-000000000002',
    'firebase-merchant-dhaka-wholesale',
    'wholesale.dhaka@paikarmart.com',
    '+8801700000002',
    'Rafiqul Islam (Dhaka Wholesale)',
    '@dhakawholesale',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    'vendor',
    array['vendor', 'consumer']::text[],
    'Chawkbazar, Old Dhaka, Bangladesh',
    5,
    245000.00,
    1200,
    true,
    'verified'
  ),
  (
    'a0000000-0000-0000-0000-000000000003',
    'firebase-merchant-bengal-gadgets',
    'gadgets.bengal@paikarmart.com',
    '+8801700000003',
    'Tanvir Ahmed (Bengal Gadgets)',
    '@bengalgadgets',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    'vendor',
    array['vendor', 'consumer']::text[],
    'Multiplan Center, Elephant Road, Dhaka',
    4,
    82000.00,
    850,
    true,
    'verified'
  ),
  (
    'a0000000-0000-0000-0000-000000000004',
    'firebase-merchant-fresh-bazar',
    'fresh.bazar@paikarmart.com',
    '+8801700000004',
    'Farhana Yeasmin (Fresh Bazar)',
    '@freshbazar',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    'vendor',
    array['vendor', 'consumer']::text[],
    'Karwan Bazar, Dhaka, Bangladesh',
    5,
    45000.00,
    620,
    true,
    'verified'
  ),
  (
    'a0000000-0000-0000-0000-000000000005',
    'firebase-consumer-sadia',
    'sadia.karim@gmail.com',
    '+8801700000005',
    'Sadia Karim',
    '@sadiakarim',
    'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=400&q=80',
    'consumer',
    array['consumer']::text[],
    'Uttara Sector 7, Dhaka, Bangladesh',
    2,
    3500.00,
    180,
    true,
    'verified'
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 2. PRIVATE USER DETAILS (private_user_details)
-- ------------------------------------------------------------------------------
insert into public.private_user_details (
  id, profile_id, nid_passport_number, emergency_phone, full_delivery_address,
  tax_identification_no, payout_bank_name, payout_account_no, payout_routing_no
) values
  (
    'a1000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    '19901234567890123',
    '+8801700009991',
    'Road 11, House 42, Block D, Banani, Dhaka-1213',
    'TIN-BD-88992211',
    'City Bank PLC',
    '1234567890123',
    '225272635'
  ),
  (
    'a1000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000002',
    '19851234567890456',
    '+8801700009992',
    '14/B Chawk Circular Road, Old Dhaka-1211',
    'TIN-BD-48291039',
    'BRAC Bank PLC',
    '9876543210987',
    '060261732'
  ),
  (
    'a1000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000003',
    '19921234567890789',
    '+8801700009993',
    'Level 4, Shop 420, Multiplan Center, New Elephant Road, Dhaka-1205',
    'TIN-BD-92810482',
    'Islami Bank Bangladesh PLC',
    '5544332211009',
    '125271890'
  ),
  (
    'a1000000-0000-0000-0000-000000000004',
    'a0000000-0000-0000-0000-000000000004',
    '19951234567890111',
    '+8801700009994',
    'Plot 12, Karwan Bazar Wholesale Market, Dhaka-1215',
    'TIN-BD-19284019',
    'Dutch-Bangla Bank PLC',
    '3322114455667',
    '090261321'
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 3. SAVED ADDRESSES (saved_addresses)
-- ------------------------------------------------------------------------------
insert into public.saved_addresses (
  id, profile_id, label, recipient_name, phone, street_address, apartment,
  city, division, district, thana, postal_code, tag, is_default, notes
) values
  (
    'a2000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    'Headquarters & Operations Hub',
    'ABS Munna',
    '+8801700000001',
    'Road 11, House 42, Block D',
    'Suite 5A',
    'Dhaka',
    'Dhaka',
    'Dhaka',
    'Banani',
    '1213',
    'office',
    true,
    'Deliver during business hours 9am-6pm'
  ),
  (
    'a2000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000005',
    'Home Residence',
    'Sadia Karim',
    '+8801700000005',
    'Road 4, Sector 7',
    'Flat B-3',
    'Dhaka',
    'Dhaka',
    'Dhaka',
    'Uttara',
    '1230',
    'home',
    true,
    'Call before delivery'
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 4. VERIFIED VENDOR STORES (stores)
-- ------------------------------------------------------------------------------
insert into public.stores (
  id, owner_id, handle, store_name, legal_entity_name, business_reg_no, tax_id,
  seller_tier, kyc_status, category, is_verified, status, commission_tier,
  rating, total_sales, banner_url, store_address, service_area, lat, lng, service_radius_km,
  is_open, opening_hours_label, prep_minutes
) values
  (
    'b0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000002',
    'dhakawholesale',
    'Dhaka Wholesale Hub',
    'Dhaka Wholesale Trading Co. Ltd.',
    'TRAD/DSCC/012948/2023',
    'TIN-48291039481',
    'wholesale_manufacturer',
    'verified',
    'wholesale',
    true,
    'active',
    'Wholesale 3%',
    4.95,
    3450000.00,
    'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80',
    'Shop 14-16, Chawkbazar Central Market, Old Dhaka',
    '{"division": "Dhaka", "district": "Dhaka", "thana": "Chawkbazar", "upazila": "Chawkbazar"}'::jsonb,
    23.7161,
    90.3962,
    15.0,
    true,
    '8:00 AM - 8:00 PM',
    20
  ),
  (
    'b0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000003',
    'bengalgadgets',
    'Bengal Gadgets & Tech',
    'Bengal Gadgets & Electronics Enterprise',
    'TRAD/DNCC/082194/2022',
    'TIN-92810482019',
    'authorized_distributor',
    'verified',
    'retail',
    true,
    'active',
    'Standard 8%',
    4.88,
    1820000.00,
    'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=1200&q=80',
    'Level 4, Shop 420, Multiplan Center, New Elephant Road, Dhaka',
    '{"division": "Dhaka", "district": "Dhaka", "thana": "New Market", "upazila": "Dhanmondi"}'::jsonb,
    23.7388,
    90.3872,
    10.0,
    true,
    '10:00 AM - 9:00 PM',
    15
  ),
  (
    'b0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000004',
    'freshbazar',
    'Fresh Bazar Groceries',
    'Fresh Bazar Agro Ltd.',
    'TRAD/DNCC/099281/2024',
    'TIN-19284019284',
    'retail_seller',
    'verified',
    'grocery',
    true,
    'active',
    'Grocery 5%',
    4.92,
    890000.00,
    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80',
    'Plot 12, Karwan Bazar Agro Wholesale Shed, Dhaka',
    '{"division": "Dhaka", "district": "Dhaka", "thana": "Tejgaon", "upazila": "Tejgaon"}'::jsonb,
    23.7512,
    90.3934,
    8.0,
    true,
    '7:00 AM - 10:00 PM',
    10
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 5. VENDOR MEMBERSHIPS (vendor_memberships)
-- ------------------------------------------------------------------------------
insert into public.vendor_memberships (
  id, store_id, profile_id, team_role, active_roles, permissions, status, is_primary
) values
  (
    'b1000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000002',
    'owner',
    array['wholesale_merchant', 'retail_merchant']::text[],
    '{"manage_products": true, "manage_orders": true, "manage_finances": true, "manage_staff": true}'::jsonb,
    'active',
    true
  ),
  (
    'b1000000-0000-0000-0000-000000000002',
    'b0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000003',
    'owner',
    array['retail_merchant']::text[],
    '{"manage_products": true, "manage_orders": true, "manage_finances": true, "manage_staff": true}'::jsonb,
    'active',
    true
  ),
  (
    'b1000000-0000-0000-0000-000000000003',
    'b0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000004',
    'owner',
    array['retail_merchant', 'grocery_merchant']::text[],
    '{"manage_products": true, "manage_orders": true, "manage_finances": true, "manage_staff": true}'::jsonb,
    'active',
    true
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 6. MASTER PRODUCT CATALOG (master_products - PMIN 1:N)
-- ------------------------------------------------------------------------------
insert into public.master_products (
  id, pmin, barcode, title_en, title_bn, brand, category, description,
  canonical_images, specifications, is_verified
) values
  (
    'c0000000-0000-0000-0000-000000000001',
    'PMIN-TECH-1001',
    '894110001001',
    'SoundWave Pro ANC True Wireless Earbuds',
    'সাউন্ডওয়েভ প্রো এএনসি ট্রু ওয়্যারলেস এয়ারবাডস',
    'SoundWave',
    'electronics',
    'Active noise cancellation earbuds with 36hr battery, ENC quad-mic for crisp calls, and IPX5 sweat resistance.',
    '["https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Bluetooth": "5.3", "Battery": "36 Hours Total", "ANC": "Up to 35dB", "Waterproof": "IPX5", "Warranty": "1 Year Official"}'::jsonb,
    true
  ),
  (
    'c0000000-0000-0000-0000-000000000002',
    'PMIN-TECH-1002',
    '894110001002',
    'AeroWatch Ultra 2 AMOLED Smartwatch with Bluetooth Calling',
    'এয়ারোওয়াচ আল্ট্রা ২ অ্যামোলেড ব্লুটুথ কলিং স্মার্টওয়াচ',
    'AeroWatch',
    'electronics',
    'High resolution AMOLED always-on display, health tracker with SpO2, heart rate, and 100+ sport modes.',
    '["https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Display": "1.96 Inch Curved AMOLED", "Battery": "7-10 Days", "Calling": "Bluetooth HD", "Sensors": "HR, SpO2, Sleep"}'::jsonb,
    true
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    'PMIN-GROC-2001',
    '894110002001',
    'Dinajpur Shahi Miniket Premium Polished Rice 25kg Bag',
    'দিনাজপুর শাহী মিনিকেট চাল ২৫ কেজি বস্তা',
    'Bengal Harvest',
    'grocery',
    'Naturally aged export-grade Miniket rice directly from Dinajpur mills. 100% sortex clean, aromatic and slender grains.',
    '["https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Weight": "25kg", "Origin": "Dinajpur, Bangladesh", "Purity": "100% Sortexed", "Grade": "Premium A+"}'::jsonb,
    true
  ),
  (
    'c0000000-0000-0000-0000-000000000004',
    'PMIN-GROC-2002',
    '894110002002',
    'Pure Cold-Pressed Ghani Mustard Oil 5 Litre Jar',
    'খাঁটি কাঠের ঘানির সরিষার তেল ৫ লিটার জার',
    'Khati Shwarup',
    'grocery',
    'Traditional wood-pressed ghani mustard oil. Pungent natural aroma, cold-pressed without chemical additives or refining.',
    '["https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Volume": "5 Litre", "Method": "Cold-pressed Wood Ghani", "Type": "Unrefined Virgin", "Pungency": "High"}'::jsonb,
    true
  ),
  (
    'c0000000-0000-0000-0000-000000000005',
    'PMIN-LFE-3001',
    '894110003001',
    'Premium Oxford Cotton Smart Casual Shirt (Sky Blue)',
    'প্রিমিয়াম অক্সফোর্ড কটন ক্যাজুয়াল শার্ট (আকাশি)',
    'Paikar Heritage',
    'lifestyle',
    '100% combed cotton, breathable weave, button-down collar, tailor-fit construction for tropical comfort.',
    '["https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Fabric": "100% Combed Cotton Oxford", "Collar": "Button Down", "Fit": "Tailored Smart Fit", "Sizes": "M, L, XL, XXL"}'::jsonb,
    true
  ),
  (
    'c0000000-0000-0000-0000-000000000006',
    'PMIN-FACT-4001',
    '894110004001',
    'Tear-Proof Self-Adhesive Poly Mailer Bags (10x13 Inch, 1000 Pcs Box)',
    'সেলফ-আঠালো পলি কুরিয়ার ব্যাগ ১০০০ পিস বক্স',
    'PackPro Direct',
    'wholesale',
    'Heavy-duty 60 micron waterproof courier mailer bags with tamper-evident peel-and-seal strip for ecommerce shippers.',
    '["https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Thickness": "60 Micron", "Dimensions": "10 x 13 inches", "Quantity": "1000 Pcs/Box", "Seal": "Hot Melt Tamper Proof"}'::jsonb,
    true
  ),
  (
    'c0000000-0000-0000-0000-000000000007',
    'PMIN-FACT-4002',
    '894110004002',
    'Industrial Direct-Thermal Barcode Shipping Labels (100x150mm, 5 Rolls / 2500 Labels)',
    'থার্মাল বারকোড শিপিং লেবেল রোল ২৫০০ স্টিকার',
    'PackPro Direct',
    'wholesale',
    'High contrast smudge-free direct thermal labels for Steadfast, Pathao, RedX, and PaikarForce logistics thermal printers.',
    '["https://images.unsplash.com/photo-1589710751893-f9a6770ad71b?auto=format&fit=crop&w=800&q=80"]'::jsonb,
    '{"Dimensions": "100 x 150 mm", "Type": "Direct Thermal No Ribbon", "Total Labels": "2500 (500/roll x 5 rolls)"}'::jsonb,
    true
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 7. SELLER OFFERS & BUY-BOX LISTINGS (seller_listings)
-- ------------------------------------------------------------------------------
insert into public.seller_listings (
  id, master_product_id, pmin, store_id, seller_id, price, original_price,
  shipping_fee, condition, fulfillment_type, is_buy_box_winner, stock_quantity,
  trade_mode, min_wholesale_qty, wholesale_tiers, delivery_eta, location, is_active
) values
  (
    'd0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000001',
    'PMIN-TECH-1001',
    'b0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000003',
    1450.00,
    1950.00,
    60.00,
    'New',
    'seller_fulfilled',
    true,
    250,
    'retail',
    1,
    '[{"min_qty": 10, "unit_price": 1150}, {"min_qty": 50, "unit_price": 990}]'::jsonb,
    '1-2 Days',
    'Multiplan Center, Dhaka',
    true
  ),
  (
    'd0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000002',
    'PMIN-TECH-1002',
    'b0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000003',
    2890.00,
    3500.00,
    60.00,
    'New',
    'seller_fulfilled',
    true,
    140,
    'retail',
    1,
    '[{"min_qty": 5, "unit_price": 2550}, {"min_qty": 20, "unit_price": 2350}]'::jsonb,
    '1-2 Days',
    'Multiplan Center, Dhaka',
    true
  ),
  (
    'd0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000003',
    'PMIN-GROC-2001',
    'b0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000004',
    1850.00,
    2100.00,
    120.00,
    'New',
    'seller_fulfilled',
    true,
    500,
    'retail',
    1,
    '[{"min_qty": 5, "unit_price": 1780}, {"min_qty": 20, "unit_price": 1720}]'::jsonb,
    'Same Day (3-5 Hours)',
    'Karwan Bazar, Dhaka',
    true
  ),
  (
    'd0000000-0000-0000-0000-000000000004',
    'c0000000-0000-0000-0000-000000000004',
    'PMIN-GROC-2002',
    'b0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000004',
    1350.00,
    1500.00,
    80.00,
    'New',
    'seller_fulfilled',
    true,
    300,
    'retail',
    1,
    '[{"min_qty": 4, "unit_price": 1280}, {"min_qty": 12, "unit_price": 1220}]'::jsonb,
    'Same Day (3-5 Hours)',
    'Karwan Bazar, Dhaka',
    true
  ),
  (
    'd0000000-0000-0000-0000-000000000005',
    'c0000000-0000-0000-0000-000000000006',
    'PMIN-FACT-4001',
    'b0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000002',
    2200.00,
    2600.00,
    150.00,
    'New',
    'seller_fulfilled',
    true,
    1500,
    'wholesale',
    2,
    '[{"min_qty": 2, "unit_price": 2200}, {"min_qty": 10, "unit_price": 1950}, {"min_qty": 50, "unit_price": 1750}]'::jsonb,
    '24-48 Hours Cargo',
    'Chawkbazar, Old Dhaka',
    true
  ),
  (
    'd0000000-0000-0000-0000-000000000006',
    'c0000000-0000-0000-0000-000000000007',
    'PMIN-FACT-4002',
    'b0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000002',
    1250.00,
    1500.00,
    100.00,
    'New',
    'seller_fulfilled',
    true,
    800,
    'wholesale',
    3,
    '[{"min_qty": 3, "unit_price": 1250}, {"min_qty": 10, "unit_price": 1100}, {"min_qty": 25, "unit_price": 980}]'::jsonb,
    '24-48 Hours Cargo',
    'Chawkbazar, Old Dhaka',
    true
  ),
  (
    'd0000000-0000-0000-0000-000000000007',
    'c0000000-0000-0000-0000-000000000005',
    'PMIN-LFE-3001',
    'b0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000002',
    850.00,
    1200.00,
    60.00,
    'New',
    'seller_fulfilled',
    true,
    400,
    'wholesale',
    6,
    '[{"min_qty": 6, "unit_price": 850}, {"min_qty": 24, "unit_price": 720}, {"min_qty": 100, "unit_price": 640}]'::jsonb,
    '2-3 Days',
    'Chawkbazar, Old Dhaka',
    true
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 8. STORE DIRECT PRODUCTS (products - UI Catalog Fallback & Compatibility)
-- ------------------------------------------------------------------------------
insert into public.products (
  id, store_id, master_product_id, pmin, type, title, description, price,
  original_price, min_wholesale_qty, wholesale_tiers, rating, reviews_count,
  delivery_eta, image_url, category, in_stock, metadata
) values
  (
    'e0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000001',
    'PMIN-TECH-1001',
    'retail',
    'SoundWave Pro ANC True Wireless Earbuds',
    'Active noise cancellation earbuds with 36hr battery, ENC mic, and IPX5 resistance.',
    1450.00,
    1950.00,
    1,
    '[{"min_qty": 10, "unit_price": 1150}, {"min_qty": 50, "unit_price": 990}]'::jsonb,
    4.90,
    18,
    '1-2 Days',
    'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80',
    'electronics',
    true,
    '{"brand": "SoundWave", "featured": true}'::jsonb
  ),
  (
    'e0000000-0000-0000-0000-000000000002',
    'b0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000002',
    'PMIN-TECH-1002',
    'retail',
    'AeroWatch Ultra 2 AMOLED Smartwatch with Calling',
    'High resolution AMOLED always-on display, health tracker with SpO2 and 100+ sport modes.',
    2890.00,
    3500.00,
    1,
    '[{"min_qty": 5, "unit_price": 2550}, {"min_qty": 20, "unit_price": 2350}]'::jsonb,
    4.85,
    12,
    '1-2 Days',
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
    'electronics',
    true,
    '{"brand": "AeroWatch", "featured": true}'::jsonb
  ),
  (
    'e0000000-0000-0000-0000-000000000003',
    'b0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000003',
    'PMIN-GROC-2001',
    'grocery',
    'Dinajpur Shahi Miniket Premium Polished Rice 25kg Bag',
    'Naturally aged export-grade Miniket rice directly from Dinajpur mills. 100% sortex clean.',
    1850.00,
    2100.00,
    1,
    '[{"min_qty": 5, "unit_price": 1780}, {"min_qty": 20, "unit_price": 1720}]'::jsonb,
    4.95,
    34,
    'Same Day (3-5 Hours)',
    'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80',
    'grocery',
    true,
    '{"brand": "Bengal Harvest", "essential": true}'::jsonb
  ),
  (
    'e0000000-0000-0000-0000-000000000004',
    'b0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000004',
    'PMIN-GROC-2002',
    'grocery',
    'Pure Cold-Pressed Ghani Mustard Oil 5 Litre Jar',
    'Traditional wood-pressed ghani mustard oil. Pungent aroma, cold-pressed virgin oil.',
    1350.00,
    1500.00,
    1,
    '[{"min_qty": 4, "unit_price": 1280}, {"min_qty": 12, "unit_price": 1220}]'::jsonb,
    4.90,
    22,
    'Same Day (3-5 Hours)',
    'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80',
    'grocery',
    true,
    '{"brand": "Khati Shwarup", "essential": true}'::jsonb
  ),
  (
    'e0000000-0000-0000-0000-000000000005',
    'b0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000006',
    'PMIN-FACT-4001',
    'wholesale',
    'Tear-Proof Self-Adhesive Poly Mailer Bags (10x13 Inch, 1000 Pcs Box)',
    'Heavy-duty 60 micron waterproof courier mailer bags with tamper-evident peel-and-seal strip.',
    2200.00,
    2600.00,
    2,
    '[{"min_qty": 2, "unit_price": 2200}, {"min_qty": 10, "unit_price": 1950}, {"min_qty": 50, "unit_price": 1750}]'::jsonb,
    4.96,
    45,
    '24-48 Hours Cargo',
    'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=800&q=80',
    'wholesale',
    true,
    '{"b2b": true, "moq": 2}'::jsonb
  ),
  (
    'e0000000-0000-0000-0000-000000000006',
    'b0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000007',
    'PMIN-FACT-4002',
    'wholesale',
    'Industrial Direct-Thermal Barcode Shipping Labels (100x150mm, 5 Rolls / 2500 Labels)',
    'High contrast smudge-free direct thermal labels for ecommerce courier waybill generation.',
    1250.00,
    1500.00,
    3,
    '[{"min_qty": 3, "unit_price": 1250}, {"min_qty": 10, "unit_price": 1100}, {"min_qty": 25, "unit_price": 980}]'::jsonb,
    4.88,
    31,
    '24-48 Hours Cargo',
    'https://images.unsplash.com/photo-1589710751893-f9a6770ad71b?auto=format&fit=crop&w=800&q=80',
    'wholesale',
    true,
    '{"b2b": true, "moq": 3}'::jsonb
  ),
  (
    'e0000000-0000-0000-0000-000000000007',
    'b0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000005',
    'PMIN-LFE-3001',
    'wholesale',
    'Premium Oxford Cotton Smart Casual Shirt (Sky Blue)',
    '100% combed cotton, breathable weave, button-down collar, tailor-fit construction.',
    850.00,
    1200.00,
    6,
    '[{"min_qty": 6, "unit_price": 850}, {"min_qty": 24, "unit_price": 720}, {"min_qty": 100, "unit_price": 640}]'::jsonb,
    4.75,
    19,
    '2-3 Days',
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80',
    'lifestyle',
    true,
    '{"b2b": true, "moq": 6}'::jsonb
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 9. PRODUCT REVIEWS (product_reviews)
-- ------------------------------------------------------------------------------
insert into public.product_reviews (
  id, product_id, master_product_id, seller_listing_id, user_id,
  reviewer_name, rating, comment, is_verified_purchase, seller_reply
) values
  (
    'e1000000-0000-0000-0000-000000000001',
    'e0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000001',
    'd0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000005',
    'Sadia Karim',
    5,
    'Awesome sound clarity and noise cancelling! Battery easily lasts 2-3 days with heavy use. Very fast 1-day delivery in Uttara.',
    true,
    'Thank you so much Sadia! Glad you loved the SoundWave Pro earbuds. Keep rocking!'
  ),
  (
    'e1000000-0000-0000-0000-000000000002',
    'e0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000003',
    'd0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000005',
    'Sadia Karim',
    5,
    'Pure export grade Miniket rice. No stones or broken pieces. Delivered straight to our door within 4 hours by Fresh Bazar.',
    true,
    'ধন্যবাদ আপু! আমরা সব সময় ফ্রেশ ও পিওর কোয়ালিটি নিশ্চিত করি।'
  ),
  (
    'e1000000-0000-0000-0000-000000000005',
    'e0000000-0000-0000-0000-000000000005',
    'c0000000-0000-0000-0000-000000000006',
    'd0000000-0000-0000-0000-000000000005',
    'a0000000-0000-0000-0000-000000000001',
    'ABS Munna',
    5,
    'Excellent 60-micron quality. Tamper-proof glue is super strong, our warehouse uses these daily for e-commerce dispatches.',
    true,
    'Thank you Munna bhai! Always ready for bulk wholesale orders from Chawkbazar.'
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 10. PRODUCT QUESTIONS & ANSWERS (product_questions)
-- ------------------------------------------------------------------------------
insert into public.product_questions (
  id, product_id, author_id, author_name, question, answer, answered_by, answered_at
) values
  (
    'e2000000-0000-0000-0000-000000000001',
    'e0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000005',
    'Sadia Karim',
    'Is there official warranty coverage for accidental water submersion?',
    'SoundWave Pro has IPX5 splash and sweat resistance, but direct prolonged submersion is not covered under the 1-year service warranty.',
    'Tanvir Ahmed (Bengal Gadgets)',
    now()
  ),
  (
    'e2000000-0000-0000-0000-000000000002',
    'e0000000-0000-0000-0000-000000000005',
    'a0000000-0000-0000-0000-000000000003',
    'Tanvir Ahmed',
    'Can we order custom branded logo printing for 5000+ pcs lot?',
    'Yes! For custom branding on poly mailers (5000+ units), please submit a B2B RFQ with your logo vector file.',
    'Rafiqul Islam (Dhaka Wholesale)',
    now()
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 11. SOCIAL POSTS FEED (social_posts)
-- ------------------------------------------------------------------------------
insert into public.social_posts (
  id, author_id, title, summary, content, media_url, tagged_product_id, likes_count, shares_count,
  is_sponsored, citizen_category, ai_safety_status
) values
  (
    'f0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000003',
    '🔥 New Arrival: SoundWave Pro ANC Earbuds',
    '36hr battery ANC earbuds now in stock at Multiplan Center branch for under 1500 BDT.',
    '🔥 New Arrival Alert! SoundWave Pro ANC Earbuds are now in stock at Bengal Gadgets Multiplan Center branch. 36hr battery with active noise cancellation for under 1500 BDT. Grab yours now with official 1-year warranty!',
    'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1000&q=80',
    'e0000000-0000-0000-0000-000000000001',
    38,
    7,
    false,
    'general',
    'safe'
  ),
  (
    'f0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000002',
    '📦 Chawkbazar Bulk Dispatch: 50,000+ Poly Mailers',
    'Bulk dispatch shipped across all 64 districts via PaikarForce with verified escrow.',
    '📦 Chawkbazar Bulk Dispatch: Over 50,000 poly mailers and thermal barcode label rolls shipped today across all 64 districts via PaikarForce and Steadfast Cargo. Order wholesale directly with verified escrow protection!',
    'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1000&q=80',
    'e0000000-0000-0000-0000-000000000005',
    52,
    14,
    false,
    'general',
    'safe'
  ),
  (
    'f0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000001',
    '🚀 Welcome to PaikarMart Bangladesh',
    'One unified super app connecting verified local wholesalers, retailers, and consumers.',
    '🚀 Welcome to PaikarMart Bangladesh! One unified ecosystem connecting verified local wholesalers, factory manufacturers, neighborhood retailers, and smart shoppers under guaranteed escrow and zero-fraud logistics.',
    'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1000&q=80',
    null,
    115,
    28,
    false,
    'general',
    'safe'
  )
on conflict (id) do nothing;


-- ------------------------------------------------------------------------------
-- 12. B2B RFQs & WHOLESALE SAMPLES (paikarmart_rfqs, wholesale_samples)
-- ------------------------------------------------------------------------------
insert into public.paikarmart_rfqs (
  id, "buyerId", "buyerName", "itemTitle", quantity, "targetPricePerUnit",
  specifications, "deliveryDeadline", status, quotes
) values
  (
    'rfq-demo-2026-001',
    'a0000000-0000-0000-0000-000000000001',
    'ABS Munna',
    'Custom 100% Cotton Oxford Long Sleeve Formal Shirts',
    200,
    650.00,
    'Need 200 pcs (Assorted sizes M:60, L:80, XL:60) in white and navy blue colors with embroidered chest crest.',
    '2026-12-15',
    'negotiating',
    '[{"vendor_name": "Dhaka Wholesale Hub", "quote_price": 640.00, "eta_days": "10 Days", "status": "submitted"}]'::jsonb
  )
on conflict (id) do nothing;

insert into public.wholesale_samples (
  id, requester_uid, requester_name, product_id, product_title, supplier_name,
  quantity, shipping_address, notes, status
) values
  (
    'sample-demo-2026-001',
    'a0000000-0000-0000-0000-000000000001',
    'ABS Munna',
    'e0000000-0000-0000-0000-000000000005',
    'Tear-Proof Self-Adhesive Poly Mailer Bags',
    'Dhaka Wholesale Hub',
    5,
    'Road 11, House 42, Block D, Banani, Dhaka-1213',
    'Need 5 pcs sample to test sealing strength with our shipping labels.',
    'approved'
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 13. SAMPLE COMPLETED ORDER, WAYBILL & ESCROW (orders, shipment_waybills, escrow_records)
-- ------------------------------------------------------------------------------
insert into public.orders (
  id, public_order_id, idempotency_key, customer_id, store_id, store_name,
  subtotal, delivery_fee, tax, discount, total, status, delivery_address,
  payment_method, items, buyer_name, buyer_phone
) values
  (
    '00000000-0000-0000-0000-000000000001',
    'ORD-2026-9001',
    'idemp-demo-ord-9001',
    'a0000000-0000-0000-0000-000000000005',
    'b0000000-0000-0000-0000-000000000002',
    'Bengal Gadgets & Tech',
    1450.00,
    60.00,
    0.00,
    0.00,
    1510.00,
    'delivered',
    'Road 4, Sector 7, Flat B-3, Uttara, Dhaka-1230',
    'bKash Escrow',
    '[{"id": "e0000000-0000-0000-0000-000000000001", "title": "SoundWave Pro ANC True Wireless Earbuds", "price": 1450, "quantity": 1}]'::jsonb,
    'Sadia Karim',
    '+8801700000005'
  )
on conflict (id) do nothing;

insert into public.shipment_waybills (
  id, order_id, tracking_number, courier_partner, status, delivery_otp,
  pickup_location, drop_location, shipping_fee_bdt, pod_verified_at, checkpoints
) values
  (
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    'PKF-2026-88991',
    'PaikarForce',
    'DELIVERED',
    '8492',
    'Multiplan Center, New Elephant Road, Dhaka',
    'Road 4, Sector 7, Flat B-3, Uttara, Dhaka-1230',
    60.00,
    timezone('utc'::text, now()),
    '[
      {"time": "2026-11-28 10:00:00", "status": "PICKED_UP", "hub": "Elephant Road Hub"},
      {"time": "2026-11-28 13:30:00", "status": "IN_TRANSIT", "hub": "Tejgaon Central Sorting Facility"},
      {"time": "2026-11-28 16:45:00", "status": "OUT_FOR_DELIVERY", "rider": "Kamrul Hassan (01700-112233)"},
      {"time": "2026-11-28 17:50:00", "status": "DELIVERED", "note": "Verified via Customer OTP 8492"}
    ]'::jsonb
  )
on conflict (id) do nothing;

insert into public.escrow_records (
  id, order_id, buyer_id, vendor_id, amount_bdt, status, released_at
) values
  (
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000005',
    'a0000000-0000-0000-0000-000000000003',
    1450.00,
    'released',
    timezone('utc'::text, now())
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 14. WELCOME NOTIFICATIONS (notifications)
-- ------------------------------------------------------------------------------
insert into public.notifications (
  id, auth_uid, type, title, message, read, action_tab
) values
  (
    '00000000-0000-0000-0000-000000000001',
    'firebase-admin-abs-munna',
    'system',
    '🎉 Welcome to PaikarMart System Core',
    'All 29 tables, RLS security policies, and seed data have been initialized with full integrity.',
    false,
    'admin'
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'firebase-consumer-sadia',
    'wallet',
    '💰 Welcome Reward Credited',
    'You received 180 reward coins on your PaikarMart wallet! Convert them to BDT anytime.',
    false,
    'wallet'
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 15. DEFAULT AI PROVIDERS (ai_providers)
-- ------------------------------------------------------------------------------
insert into public.ai_providers (id, name, provider_type, is_active)
values
  ('gemini', 'Google Gemini', 'byok', true),
  ('openai', 'OpenAI ChatGPT', 'byok', true),
  ('anthropic', 'Anthropic Claude', 'byok', true)
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 16. DEFAULT CONTENT LIFECYCLE POLICIES (content_lifecycle_policies)
-- ------------------------------------------------------------------------------
insert into public.content_lifecycle_policies (
  id, content_type, category, default_status, default_duration_hours, allow_scheduling, allow_expiry, requires_business_membership, eligible_surfaces
)
values
  ('policy_text_post', 'text_post', 'social', 'published', null, true, false, false, array['social_feed', 'profile_timeline']::text[]),
  ('policy_photo_post', 'photo_post', 'social', 'published', null, true, false, false, array['social_feed', 'profile_timeline']::text[]),
  ('policy_photo_album', 'photo_album', 'social', 'published', null, true, false, false, array['social_feed', 'profile_timeline']::text[]),
  ('policy_temporary_photo', 'temporary_photo', 'social', 'active', 24, true, true, false, array['social_feed', 'profile_timeline']::text[]),
  ('policy_video_post', 'video_post', 'social', 'published', null, true, false, false, array['social_feed', 'profile_timeline', 'explore_feed']::text[]),
  ('policy_reels_short_video', 'reels_short_video', 'social', 'published', null, true, false, false, array['social_feed', 'profile_timeline', 'explore_feed']::text[]),
  ('policy_poll', 'poll', 'social', 'active', 72, true, true, false, array['social_feed', 'profile_timeline']::text[]),
  ('policy_product_listing', 'product_listing', 'commerce', 'active', null, true, false, false, array['social_feed', 'profile_timeline', 'marketplace']::text[]),
  ('policy_special_offer', 'special_offer', 'commerce', 'active', 72, true, true, false, array['social_feed', 'profile_timeline', 'marketplace', 'offers_hub']::text[]),
  ('policy_discount_campaign', 'discount_campaign', 'commerce', 'active', 168, true, true, false, array['social_feed', 'profile_timeline', 'marketplace', 'offers_hub']::text[]),
  ('policy_wholesale_offer', 'wholesale_offer', 'commerce', 'active', 168, true, true, false, array['social_feed', 'profile_timeline', 'marketplace', 'offers_hub']::text[]),
  ('policy_service_listing', 'service_listing', 'services', 'active', null, true, false, false, array['social_feed', 'profile_timeline', 'services_hub']::text[]),
  ('policy_product_demand', 'product_demand', 'demand', 'open', 48, true, true, false, array['social_feed', 'profile_timeline', 'demand_board']::text[]),
  ('policy_service_demand', 'service_demand', 'demand', 'open', 48, true, true, false, array['social_feed', 'profile_timeline', 'demand_board', 'services_hub']::text[]),
  ('policy_looking_for', 'looking_for', 'demand', 'open', 72, true, true, false, array['social_feed', 'profile_timeline', 'demand_board']::text[]),
  ('policy_wholesale_requirement', 'wholesale_requirement', 'demand', 'open', 168, true, true, false, array['social_feed', 'profile_timeline', 'demand_board']::text[]),
  ('policy_blog_article', 'blog_article', 'media', 'published', null, true, false, false, array['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed']::text[]),
  ('policy_youtube_review', 'youtube_review', 'media', 'published', null, true, false, false, array['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed']::text[]),
  ('policy_youtube_video', 'youtube_video', 'media', 'published', null, true, false, false, array['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed']::text[]),
  ('policy_job_post', 'job_post', 'other', 'open', 336, true, true, false, array['social_feed', 'profile_timeline', 'demand_board']::text[]),
  ('policy_event', 'event', 'other', 'upcoming', 168, true, true, false, array['social_feed', 'profile_timeline', 'explore_feed']::text[])
on conflict (id) do nothing;

