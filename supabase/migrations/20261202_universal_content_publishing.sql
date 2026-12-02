-- ==============================================================================
-- PaikarMart — AI-Powered Universal Content Publishing & Lifecycle System
-- Migration: 20261202_universal_content_publishing.sql
-- Additive, idempotent PostgreSQL migration with full RLS and indexes.
--
-- Rollback Notes (if reverting manually in SQL Editor):
--   DROP TABLE IF EXISTS public.content_analytics_events CASCADE;
--   DROP TABLE IF EXISTS public.content_jobs CASCADE;
--   DROP TABLE IF EXISTS public.content_offers CASCADE;
--   DROP TABLE IF EXISTS public.demand_responses CASCADE;
--   DROP TABLE IF EXISTS public.content_activity_logs CASCADE;
--   DROP TABLE IF EXISTS public.content_distributions CASCADE;
--   DROP TABLE IF EXISTS public.content_media CASCADE;
--   DROP TABLE IF EXISTS public.contents CASCADE;
--   DROP TABLE IF EXISTS public.content_lifecycle_policies CASCADE;
-- ==============================================================================

create extension if not exists "uuid-ossp";

-- 1. Configurable Content Lifecycle Policies (Per Content Type / Category)
create table if not exists public.content_lifecycle_policies (
  id text primary key,
  content_type text unique not null,
  category text not null check (category in ('social', 'commerce', 'services', 'demand', 'media', 'other')),
  default_status text not null default 'published',
  default_duration_hours int check (default_duration_hours is null or default_duration_hours > 0),
  allow_scheduling boolean not null default true,
  allow_expiry boolean not null default true,
  allow_auto_archive boolean not null default true,
  archive_grace_hours int not null default 72 check (archive_grace_hours >= 0),
  requires_business_membership boolean not null default false,
  eligible_surfaces text[] not null default array['social_feed', 'profile_timeline']::text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Canonical Universal Content Table (Single Source of Truth)
create table if not exists public.contents (
  id uuid primary key default uuid_generate_v4(),
  author_user_id text not null,
  author_profile_id uuid references public.profiles(id) on delete set null,
  business_id uuid references public.stores(id) on delete set null,
  content_category text not null check (content_category in ('social', 'commerce', 'services', 'demand', 'media', 'other')),
  content_type text not null,
  title text,
  summary text,
  body text not null default '',
  structured_payload jsonb not null default '{}'::jsonb,
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'private', 'business_only', 'unlisted')),
  lifecycle_status text not null default 'published' check (
    lifecycle_status in (
      'draft',
      'scheduled',
      'published',
      'active',
      'upcoming',
      'open',
      'responses_received',
      'under_negotiation',
      'partially_fulfilled',
      'fulfilled',
      'completed',
      'expired',
      'paused',
      'cancelled',
      'archived',
      'deleted'
    )
  ),
  moderation_status text not null default 'approved' check (
    moderation_status in ('approved', 'pending_review', 'flagged', 'rejected')
  ),
  ai_assisted boolean not null default false,
  ai_metadata jsonb not null default '{}'::jsonb,
  external_platform text check (external_platform is null or external_platform in ('youtube', 'external_link')),
  external_url text,
  external_video_id text,
  external_metadata jsonb not null default '{}'::jsonb,
  tagged_product_id text,
  linked_rfq_id text,
  social_post_id uuid references public.social_posts(id) on delete set null,
  location_label text,
  scheduled_at timestamp with time zone,
  published_at timestamp with time zone,
  starts_at timestamp with time zone,
  expires_at timestamp with time zone,
  completed_at timestamp with time zone,
  archived_at timestamp with time zone,
  deleted_at timestamp with time zone,
  views_count int not null default 0 check (views_count >= 0),
  responses_count int not null default 0 check (responses_count >= 0),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Content Media Assets (Multi-media photos, albums, video, docs linked to canonical content)
create table if not exists public.content_media (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade not null,
  file_asset_id uuid references public.file_assets(id) on delete set null,
  media_kind text not null check (media_kind in ('image', 'video', 'document', 'thumbnail')),
  media_url text not null,
  mime_type text,
  size_bytes bigint,
  sort_order int not null default 0,
  is_temporary boolean not null default false,
  expires_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Policy-Based Portal Distribution Mappings (No content duplication)
create table if not exists public.content_distributions (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade not null,
  surface_type text not null check (
    surface_type in (
      'social_feed',
      'profile_timeline',
      'marketplace',
      'services_hub',
      'demand_board',
      'offers_hub',
      'creator_hub',
      'explore_feed'
    )
  ),
  distribution_status text not null default 'active' check (
    distribution_status in ('active', 'scheduled', 'suppressed', 'expired', 'archived')
  ),
  priority_score int not null default 0,
  published_on_surface_at timestamp with time zone,
  removed_from_surface_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (content_id, surface_type)
);

-- 5. Lifecycle & Security Audit Trail
create table if not exists public.content_activity_logs (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade not null,
  actor_user_id text not null,
  action text not null,
  from_status text,
  to_status text,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. Structured Responses / Proposals on Demand Content
create table if not exists public.demand_responses (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade not null,
  responder_user_id text not null,
  responder_name text not null,
  responder_business_id uuid references public.stores(id) on delete set null,
  offer_price_bdt numeric(12,2) check (offer_price_bdt is null or offer_price_bdt >= 0),
  message text not null,
  delivery_timeline text,
  status text not null default 'submitted' check (
    status in ('submitted', 'shortlisted', 'accepted', 'rejected', 'withdrawn')
  ),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 7. Commerce Offers & Campaigns (Authoritative server discount validation & expiration)
create table if not exists public.content_offers (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade unique not null,
  business_id uuid references public.stores(id) on delete set null,
  owner_user_id text not null,
  promo_code text,
  discount_type text not null check (discount_type in ('percent', 'flat', 'free_shipping', 'bundle')),
  discount_value numeric(10,2) not null default 0 check (discount_value >= 0),
  max_discount_bdt numeric(10,2),
  min_spend_bdt numeric(10,2) not null default 0 check (min_spend_bdt >= 0),
  target_product_ids text[] not null default array[]::text[],
  starts_at timestamp with time zone not null,
  expires_at timestamp with time zone not null,
  offer_status text not null default 'active' check (
    offer_status in ('scheduled', 'upcoming', 'active', 'paused', 'expired', 'cancelled')
  ),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  check (expires_at > starts_at)
);

-- 8. Idempotent Background Lifecycle Job Ledger
create table if not exists public.content_jobs (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade,
  job_type text not null check (
    job_type in (
      'publish_scheduled',
      'expire_temporary',
      'activate_offer',
      'expire_offer',
      'expire_demand',
      'auto_archive',
      'cleanup_orphaned_media'
    )
  ),
  idempotency_key text unique not null,
  run_at timestamp with time zone not null,
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed', 'skipped')),
  attempts int not null default 0 check (attempts >= 0),
  last_error text,
  executed_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 9. Content & YouTube Review Analytics Events
create table if not exists public.content_analytics_events (
  id uuid primary key default uuid_generate_v4(),
  content_id uuid references public.contents(id) on delete cascade not null,
  event_type text not null check (
    event_type in (
      'paikarmart_view',
      'youtube_embed_play',
      'youtube_external_click',
      'product_tag_click',
      'demand_response_submit',
      'offer_redeem_check'
    )
  ),
  actor_user_id text,
  session_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Seed default lifecycle policies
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

-- Indexes for feed queries, lifecycle jobs, and distribution surfaces
create index if not exists idx_contents_type_status_dates
  on public.contents(content_type, lifecycle_status, expires_at, scheduled_at);

create index if not exists idx_contents_author_status_created
  on public.contents(author_user_id, lifecycle_status, created_at desc);

create index if not exists idx_contents_visibility_moderation
  on public.contents(visibility, moderation_status, created_at desc);

create index if not exists idx_content_distributions_surface_status
  on public.content_distributions(surface_type, distribution_status, created_at desc);

create index if not exists idx_demand_responses_content_created
  on public.demand_responses(content_id, created_at desc);

create index if not exists idx_content_offers_code_status
  on public.content_offers(promo_code, offer_status, expires_at);

create index if not exists idx_content_jobs_due
  on public.content_jobs(status, run_at);

-- Enable Row Level Security
alter table public.content_lifecycle_policies enable row level security;
alter table public.contents enable row level security;
alter table public.content_media enable row level security;
alter table public.content_distributions enable row level security;
alter table public.content_activity_logs enable row level security;
alter table public.demand_responses enable row level security;
alter table public.content_offers enable row level security;
alter table public.content_jobs enable row level security;
alter table public.content_analytics_events enable row level security;

-- RLS Policies
drop policy if exists "Public read lifecycle policies" on public.content_lifecycle_policies;
create policy "Public read lifecycle policies"
  on public.content_lifecycle_policies for select using (true);

drop policy if exists "Public view active approved public contents" on public.contents;
create policy "Public view active approved public contents"
  on public.contents for select
  using (
    (
      visibility = 'public'
      and moderation_status = 'approved'
      and lifecycle_status in ('published', 'active', 'upcoming', 'open', 'responses_received', 'under_negotiation', 'partially_fulfilled')
      and (expires_at is null or expires_at > timezone('utc'::text, now()))
    )
    or author_user_id = current_setting('request.jwt.claim.sub', true)
    or public.has_role('moderator')
    or public.has_role('admin')
    or public.has_role('super_admin')
  );

drop policy if exists "Authors manage own contents" on public.contents;
create policy "Authors manage own contents"
  on public.contents for all
  using (
    author_user_id = current_setting('request.jwt.claim.sub', true)
    or public.has_role('moderator')
    or public.has_role('admin')
    or public.has_role('super_admin')
  )
  with check (
    author_user_id = current_setting('request.jwt.claim.sub', true)
    or public.has_role('moderator')
    or public.has_role('admin')
    or public.has_role('super_admin')
  );

drop policy if exists "Public read distributions for visible content" on public.content_distributions;
create policy "Public read distributions for visible content"
  on public.content_distributions for select
  using (
    distribution_status = 'active'
    and exists (
      select 1 from public.contents c
      where c.id = content_id
        and (
          (
            c.visibility = 'public'
            and c.moderation_status = 'approved'
            and c.lifecycle_status in ('published', 'active', 'upcoming', 'open', 'responses_received', 'under_negotiation', 'partially_fulfilled')
            and (c.expires_at is null or c.expires_at > timezone('utc'::text, now()))
          )
          or c.author_user_id = current_setting('request.jwt.claim.sub', true)
        )
    )
  );

drop policy if exists "Public read media of visible contents" on public.content_media;
create policy "Public read media of visible contents"
  on public.content_media for select
  using (
    exists (
      select 1 from public.contents c
      where c.id = content_id
        and (
          (c.visibility = 'public' and c.moderation_status = 'approved')
          or c.author_user_id = current_setting('request.jwt.claim.sub', true)
        )
    )
  );

drop policy if exists "Demand owners and responders view demand responses" on public.demand_responses;
create policy "Demand owners and responders view demand responses"
  on public.demand_responses for select
  using (
    responder_user_id = current_setting('request.jwt.claim.sub', true)
    or exists (
      select 1 from public.contents c
      where c.id = content_id and c.author_user_id = current_setting('request.jwt.claim.sub', true)
    )
    or public.has_role('moderator')
    or public.has_role('admin')
    or public.has_role('super_admin')
  );

drop policy if exists "Authenticated users submit demand responses" on public.demand_responses;
create policy "Authenticated users submit demand responses"
  on public.demand_responses for insert
  with check (responder_user_id = current_setting('request.jwt.claim.sub', true));

drop policy if exists "Active offers readable publicly" on public.content_offers;
create policy "Active offers readable publicly"
  on public.content_offers for select
  using (
    offer_status = 'active'
    or owner_user_id = current_setting('request.jwt.claim.sub', true)
    or public.has_role('admin')
    or public.has_role('super_admin')
  );

drop policy if exists "Owners and admins view content activity logs" on public.content_activity_logs;
create policy "Owners and admins view content activity logs"
  on public.content_activity_logs for select
  using (
    exists (
      select 1 from public.contents c
      where c.id = content_id and c.author_user_id = current_setting('request.jwt.claim.sub', true)
    )
    or public.has_role('admin')
    or public.has_role('super_admin')
  );

drop policy if exists "Service and admins manage content jobs" on public.content_jobs;
create policy "Service and admins manage content jobs"
  on public.content_jobs for all
  using (
    current_setting('role', true) = 'service_role'
    or public.has_role('admin')
    or public.has_role('super_admin')
  );

drop policy if exists "Insert content analytics events" on public.content_analytics_events;
create policy "Insert content analytics events"
  on public.content_analytics_events for insert
  with check (true);
