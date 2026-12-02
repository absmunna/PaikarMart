# Stabilization — Universal Content + AI Connect + Lifecycle

Branch: `fix/content-ai-lifecycle-stabilization`
Base commit: `07368b6c`

## Root causes
1. contentRepository column names did not match migration (author_id/category/media_urls vs author_user_id/content_category + content_media).
2. Silent in-memory fallback hid production DB failures.
3. AI gateway fell back to platform Gemini key when BYOK lookup failed.
4. credentialVault could run without AI_VAULT_MASTER_KEY in production.
5. Distribution/offer/job column aliases mismatched (surface vs surface_type, owner_uid, processed_at).

## Migration execution
- `20261202_universal_content_publishing.sql` — must be run in Supabase SQL Editor (not auto-applied by this PR).
- `20261203_content_schema_compat_notes.sql` — notes only.

## Remaining risks
- Live Supabase may still lack tables until migration is applied.
- Multi-instance job locking is best-effort via idempotency_key; no SKIP LOCKED worker yet.
- Frontend Composer mobile tests not executed in CI here.
