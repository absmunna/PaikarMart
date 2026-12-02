# Content Publishing Database Schema

Canonical PostgreSQL migration: `supabase/migrations/20261202_universal_content_publishing.sql` (additive, idempotent, with Row Level Security enabled on every table).

---

## 1. Core Tables

### `public.content_lifecycle_policies`
Stores configurable defaults per `content_type`:
- `id` (text PK), `content_type` (unique), `category` (`social | commerce | services | demand | media | other`)
- `default_status`, `default_duration_hours` (int, e.g. `24` for `temporary_photo`)
- `allow_scheduling`, `allow_expiry`, `allow_auto_archive`, `archive_grace_hours`
- `requires_business_membership`, `eligible_surfaces` (`text[]`)

### `public.contents` (Single Source of Truth)
- **Identity & Context**: `id` (uuid PK), `author_user_id` (text), `author_profile_id` (FK `profiles.id`), `business_id` (FK `stores.id`)
- **Classification & Payload**: `content_category`, `content_type`, `title`, `summary`, `body`, `structured_payload` (`jsonb`)
- **Visibility & State**: `visibility` (`public | followers | private | business_only | unlisted`), `lifecycle_status` (16 valid lifecycle states), `moderation_status` (`approved | pending_review | flagged | rejected`)
- **AI Tracking**: `ai_assisted` (boolean), `ai_metadata` (`jsonb`)
- **External Media**: `external_platform` (`youtube | external_link`), `external_url`, `external_video_id`, `external_metadata` (`jsonb`)
- **Commerce & Legacy Bridge**: `tagged_product_id`, `linked_rfq_id`, `social_post_id` (FK `social_posts.id`), `location_label`
- **Authoritative UTC Lifecycle Timestamps**: `scheduled_at`, `published_at`, `starts_at`, `expires_at`, `completed_at`, `archived_at`, `deleted_at`
- **Counters & Audit**: `views_count`, `responses_count`, `created_at`, `updated_at`

### `public.content_media`
Linked media assets for multi-photo albums, videos, thumbnails, and documents:
- `id`, `content_id` (FK `contents.id` ON DELETE CASCADE), `file_asset_id` (FK `file_assets.id`)
- `media_kind` (`image | video | document | thumbnail`), `media_url`, `mime_type`, `size_bytes`, `sort_order`
- `is_temporary`, `expires_at`

### `public.content_distributions`
Policy-driven portal surface mapping (unique `(content_id, surface_type)`):
- `surface_type` (`social_feed | profile_timeline | marketplace | services_hub | demand_board | offers_hub | creator_hub | explore_feed`)
- `distribution_status` (`active | scheduled | suppressed | expired | archived`)
- `priority_score`, `published_on_surface_at`, `removed_from_surface_at`

### `public.content_activity_logs`
Immutable lifecycle & permission audit trail:
- `id`, `content_id` (FK `contents.id`), `actor_user_id`, `action`, `from_status`, `to_status`, `reason`, `metadata` (`jsonb`), `created_at`

### `public.demand_responses`
Structured proposals on Demand / Request / Job content:
- `id`, `content_id` (FK `contents.id`), `responder_user_id`, `responder_name`, `responder_business_id` (FK `stores.id`)
- `offer_price_bdt`, `message`, `delivery_timeline`
- `status` (`submitted | shortlisted | accepted | rejected | withdrawn`)

### `public.content_offers`
Authoritative promotional terms linked 1:1 with offer content (`content_id` unique):
- `promo_code`, `discount_type` (`percent | flat | free_shipping | bundle`), `discount_value`, `max_discount_bdt`, `min_spend_bdt`, `target_product_ids` (`text[]`)
- `starts_at`, `expires_at` (`check (expires_at > starts_at)`), `offer_status` (`scheduled | upcoming | active | paused | expired | cancelled`)

### `public.content_jobs`
Idempotent scheduled worker ledger:
- `id`, `content_id`, `job_type` (`publish_scheduled | expire_temporary | activate_offer | expire_offer | expire_demand | auto_archive | cleanup_orphaned_media`)
- `idempotency_key` (unique text), `run_at`, `status` (`pending | running | completed | failed | skipped`), `attempts`, `last_error`, `executed_at`

### `public.content_analytics_events`
Separate engagement analytics ledger (no fabricated transaction claims):
- `id`, `content_id`, `event_type` (`paikarmart_view | youtube_embed_play | youtube_external_click | product_tag_click | demand_response_submit | offer_redeem_check`), `actor_user_id`, `session_id`, `metadata`

---

## 2. Indexes & RLS Highlights

- **Indexes**: Composite indexes on `contents(content_type, lifecycle_status, expires_at, scheduled_at)`, `contents(author_user_id, lifecycle_status, created_at desc)`, `contents(visibility, moderation_status, created_at desc)`, `content_distributions(surface_type, distribution_status, created_at desc)`, `demand_responses(content_id, created_at desc)`, `content_offers(promo_code, offer_status, expires_at)`, and `content_jobs(status, run_at)`.
- **RLS Isolation**:
  - `contents` public `SELECT` permits rows **only** when `visibility = 'public'`, `moderation_status = 'approved'`, `lifecycle_status` is active, and `(expires_at is null or expires_at > now_utc)` — otherwise restricted to owner (`author_user_id = sub`) or `moderator`/`admin`/`super_admin`.
  - `content_distributions` and `content_media` inherit parent visibility via `EXISTS` subqueries on `contents`.
  - `demand_responses` are readable only by the responder, the demand owner, or moderators/admins.
  - `content_jobs` are locked to `service_role`, `admin`, and `super_admin`.
