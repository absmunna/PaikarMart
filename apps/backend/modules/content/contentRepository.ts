import crypto from 'node:crypto';
import type {
  ContentLifecycleStatus,
  DistributionSurface,
} from '../../../../packages/shared/src/contentPublishing.js';
import {
  getContentTypeDefinition,
  resolveEligibleSurfacesForContent,
} from '../../../../packages/shared/src/contentPublishing.js';
import { isLiveDatabaseConfigured } from '../../config/env.js';
import {
  ensureProfileUuidForAuth,
  isUuidString,
  resolveProfileUuidByAuthUid,
  supabaseAdmin,
} from '../../services/dbService.js';
import { isSafeMediaUrl } from '../../services/storageService.js';
import { buildDistributionsForContent } from '../content-distribution/distributionService.js';
import type {
  CanonicalContentRecord,
  ContentActivityLogRecord,
  ContentAnalyticsEventRecord,
  ContentDistributionRecord,
  ContentJobRecord,
  ContentMediaRecord,
  ContentOfferRecord,
  DemandResponseRecord,
} from './contentTypes.js';
import { toContentsInsertRow, toContentMediaRows, toDistributionRows, toOfferUpsertRow } from './contentSchemaMappers.js';

const memoryContents = new Map<string, CanonicalContentRecord>();
const memoryMedia = new Map<string, ContentMediaRecord>();
const memoryDistributions = new Map<string, ContentDistributionRecord[]>();
const memoryActivityLogs: ContentActivityLogRecord[] = [];
const memoryDemandResponses = new Map<string, DemandResponseRecord[]>();
const memoryOffersByContent = new Map<string, ContentOfferRecord>();
const memoryJobs = new Map<string, ContentJobRecord>();
const memoryJobByIdempotency = new Map<string, string>();
const memoryAnalytics: ContentAnalyticsEventRecord[] = [];

function shouldUseSupabase(): boolean {
  return Boolean(supabaseAdmin && isLiveDatabaseConfigured());
}

export function resetContentRepositoryForTests(): void {
  memoryContents.clear();
  memoryMedia.clear();
  memoryDistributions.clear();
  memoryActivityLogs.length = 0;
  memoryDemandResponses.clear();
  memoryOffersByContent.clear();
  memoryJobs.clear();
  memoryJobByIdempotency.clear();
  memoryAnalytics.length = 0;
}

function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return 'Just now';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function mapDbContentRow(row: Record<string, any>): CanonicalContentRecord {
  const author = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  const def = getContentTypeDefinition(row.content_type) || getContentTypeDefinition('text_post')!;
  const mediaUrls = Array.isArray(row.media_urls)
    ? row.media_urls.map((u: unknown) => String(u)).filter(Boolean)
    : Array.isArray(row.content_media)
      ? row.content_media.map((m: any) => String(m.media_url || '')).filter(Boolean)
      : [];

  return {
    id: String(row.id),
    authorProfileId: row.author_profile_id ? String(row.author_profile_id) : row.author_id ? String(row.author_id) : null,
    authorUid: String(row.author_user_id || row.author_uid || author?.auth_uid || 'paikarmart_member'),
    authorName: String(author?.name || row.author_name || 'PaikarMart Member'),
    authorHandle: author?.handle ? String(author.handle) : null,
    authorAvatar: isSafeMediaUrl(author?.avatar_url) || null,
    authorVerified: Boolean(author?.is_verified),
    businessId: row.business_id ? String(row.business_id) : null,
    contentType: def.id,
    category: (row.content_category || row.category || def.category) as CanonicalContentRecord['category'],
    title: row.title ? String(row.title) : null,
    summary: row.summary ? String(row.summary) : null,
    body: String(row.body || ''),
    structuredPayload:
      row.structured_payload && typeof row.structured_payload === 'object' ? row.structured_payload : {},
    mediaUrls,
    visibility: (row.visibility || 'public') as CanonicalContentRecord['visibility'],
    lifecycleStatus: (row.lifecycle_status || 'published') as ContentLifecycleStatus,
    moderationStatus: (row.moderation_status || 'approved') as CanonicalContentRecord['moderationStatus'],
    aiAssisted: Boolean(row.ai_assisted),
    aiMetadata: row.ai_metadata && typeof row.ai_metadata === 'object' ? row.ai_metadata : {},
    scheduledAt: row.scheduled_at ? String(row.scheduled_at) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    startsAt: row.starts_at ? String(row.starts_at) : null,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    externalPlatform: row.external_platform || null,
    externalUrl: row.external_url ? String(row.external_url) : null,
    externalVideoId: row.external_video_id ? String(row.external_video_id) : null,
    externalMetadata:
      row.external_metadata && typeof row.external_metadata === 'object' ? row.external_metadata : {},
    taggedProductId: row.tagged_product_id ? String(row.tagged_product_id) : null,
    taggedProduct: row.tagged_product && typeof row.tagged_product === 'object' ? row.tagged_product : null,
    citizenCategory: row.citizen_category ? String(row.citizen_category) : 'general',
    legacySocialPostId: row.legacy_social_post_id ? String(row.legacy_social_post_id) : row.social_post_id ? String(row.social_post_id) : null,
    verifiedPurchase: Boolean(row.verified_purchase),
    likesCount: Number(row.likes_count || 0),
    commentsCount: Number(row.comments_count || 0),
    sharesCount: Number(row.shares_count || 0),
    viewsCount: Number(row.views_count || 0),
    responsesCount: Number(row.responses_count || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
  };
}

export function toSocialFeedPostProjection(record: CanonicalContentRecord) {
  const def = getContentTypeDefinition(record.contentType) || getContentTypeDefinition('text_post')!;
  const primaryMedia = record.mediaUrls[0] || undefined;
  const displayCreated = record.publishedAt || record.createdAt;
  const surfaces = resolveEligibleSurfacesForContent({
    contentType: record.contentType,
    visibility: record.visibility,
    lifecycleStatus: record.lifecycleStatus,
    moderationStatus: record.moderationStatus,
    expiresAt: record.expiresAt,
  });
  return {
    id: record.legacySocialPostId || record.id,
    contentId: record.id,
    authorId: record.authorUid,
    authorName: record.authorName,
    authorHandle: record.authorHandle || undefined,
    authorAvatar: record.authorAvatar || undefined,
    authorVerified: record.authorVerified,
    timestamp: formatRelativeTime(displayCreated),
    createdAt: displayCreated,
    content: record.body,
    mediaUrl: primaryMedia,
    mediaUrls: record.mediaUrls,
    postType: def.legacyPostType,
    contentType: record.contentType,
    contentCategory: record.category,
    lifecycleStatus: record.lifecycleStatus,
    visibility: record.visibility,
    surfaces,
  };
}

export async function insertCanonicalContent(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<CanonicalContentRecord> {
  memoryContents.set(record.id, record);
  for (let i = 0; i < record.mediaUrls.length; i++) {
    const url = record.mediaUrls[i];
    memoryMedia.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      contentId: record.id,
      ownerUid: record.authorUid,
      mediaKind: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? 'video' : 'image',
      url,
      sortOrder: i,
      isOrphaned: false,
      createdAt: record.createdAt,
    } as ContentMediaRecord);
  }
  await syncDistributionsInStore(record, requestedSurfaces);
  await syncOfferForContent(record);

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const profileId = await ensureProfileUuidForAuth({
        authUid: record.authorUid,
        name: record.authorName,
        avatar: record.authorAvatar,
      });
      if (profileId) {
        record.authorProfileId = profileId;
        await supabaseAdmin.from('contents').insert(toContentsInsertRow(record, profileId));
        const mediaRows = toContentMediaRows(record);
        if (mediaRows.length) {
          const { error: mediaErr } = await supabaseAdmin.from('content_media').insert(mediaRows);
          if (mediaErr) throw new Error(`content_media.insert failed: ${mediaErr.message || mediaErr}`);
        }
      }
    } catch (err) {
      if (process.env.NODE_ENV === 'production' || process.env.CONTENT_REQUIRE_DB === 'true') {
        throw err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  return record;
}

export async function syncDistributionsInStore(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<ContentDistributionRecord[]> {
  const distributions = buildDistributionsForContent(record, requestedSurfaces);
  memoryDistributions.set(record.id, distributions);
  if (shouldUseSupabase() && supabaseAdmin && isUuidString(record.id)) {
    try {
      await supabaseAdmin.from('content_distributions').delete().eq('content_id', record.id);
      if (distributions.length > 0) {
        await supabaseAdmin.from('content_distributions').insert(
          toDistributionRows(
            record.id,
            distributions.map((d) => ({ surface: d.surface, status: d.status, priorityScore: d.priorityScore }))
          )
        );
      }
    } catch (err) {
      if (process.env.NODE_ENV === 'production' || process.env.CONTENT_REQUIRE_DB === 'true') {
        throw err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  return distributions;
}

export async function syncOfferForContent(record: CanonicalContentRecord): Promise<ContentOfferRecord | null> {
  return null;
}

export async function updateCanonicalContentRecord(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<CanonicalContentRecord> {
  record.updatedAt = new Date().toISOString();
  memoryContents.set(record.id, record);
  await syncDistributionsInStore(record, requestedSurfaces);
  if (shouldUseSupabase() && supabaseAdmin && isUuidString(record.id)) {
    try {
      await supabaseAdmin.from('contents').update({
        author_user_id: record.authorUid,
        content_category: record.category,
        title: record.title || null,
        summary: record.summary || null,
        body: record.body,
        structured_payload: record.structuredPayload,
        visibility: record.visibility,
        lifecycle_status: record.lifecycleStatus,
        moderation_status: record.moderationStatus,
        updated_at: record.updatedAt,
      }).eq('id', record.id);
    } catch (err) {
      if (process.env.NODE_ENV === 'production' || process.env.CONTENT_REQUIRE_DB === 'true') {
        throw err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  return record;
}

export async function listAllCanonicalContentsFromStore(): Promise<CanonicalContentRecord[]> {
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin.from('contents').select('*').limit(500);
      if (Array.isArray(data)) return data.map(mapDbContentRow);
    } catch {
      // fall through
    }
  }
  return Array.from(memoryContents.values());
}

export async function createOrGetIdempotentJob(params: {
  jobType: ContentJobRecord['jobType'];
  contentId?: string | null;
  runAt: string;
  idempotencyKey: string;
}): Promise<{ job: ContentJobRecord; alreadyExisted: boolean }> {
  const existingId = memoryJobByIdempotency.get(params.idempotencyKey);
  if (existingId && memoryJobs.has(existingId)) {
    return { job: memoryJobs.get(existingId)!, alreadyExisted: true };
  }
  const job: ContentJobRecord = {
    id: crypto.randomUUID(),
    jobType: params.jobType,
    contentId: params.contentId || null,
    runAt: params.runAt,
    status: 'pending',
    attempts: 0,
    idempotencyKey: params.idempotencyKey,
    lastError: null,
    processedAt: null,
    createdAt: new Date().toISOString(),
  };
  memoryJobs.set(job.id, job);
  memoryJobByIdempotency.set(job.idempotencyKey, job.id);
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      await supabaseAdmin.from('content_jobs').upsert({
        id: job.id,
        job_type: job.jobType,
        content_id: isUuidString(job.contentId) ? job.contentId : null,
        run_at: job.runAt,
        status: job.status,
        attempts: job.attempts,
        idempotency_key: job.idempotencyKey,
      }, { onConflict: 'idempotency_key' });
    } catch {
      // ignore in dev
    }
  }
  return { job, alreadyExisted: false };
}

export async function updateContentJobRecord(job: ContentJobRecord): Promise<void> {
  memoryJobs.set(job.id, job);
  if (shouldUseSupabase() && supabaseAdmin && isUuidString(job.id)) {
    try {
      await supabaseAdmin.from('content_jobs').update({
        status: job.status,
        attempts: job.attempts,
        last_error: job.lastError || null,
        executed_at: job.processedAt || null,
      }).eq('id', job.id);
    } catch {
      // ignore in dev
    }
  }
}

export function listOrphanedMediaRecords(): ContentMediaRecord[] {
  return Array.from(memoryMedia.values()).filter((m) => m.isOrphaned);
}

export async function deleteOrphanedMediaRecord(id: string): Promise<void> {
  memoryMedia.delete(id);
}

export async function appendActivityLog(entry: any): Promise<ContentActivityLogRecord> {
  const record: ContentActivityLogRecord = {
    id: crypto.randomUUID(),
    contentId: entry.contentId,
    actorUid: entry.actorUid || null,
    action: entry.action,
    fromStatus: entry.fromStatus || null,
    toStatus: entry.toStatus || null,
    reason: entry.reason || null,
    metadata: entry.metadata || {},
    createdAt: new Date().toISOString(),
  };
  memoryActivityLogs.unshift(record);
  return record;
}

export { claimContentJobForExecution } from './contentJobClaim.js';
