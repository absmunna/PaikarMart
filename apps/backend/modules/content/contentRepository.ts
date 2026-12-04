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
import { logger } from '../../services/logger.js';
import { isSafeMediaUrl } from '../../services/storageService.js';
import { isMissingSchemaTableError } from '../../utils/asyncRoute.js';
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
import {
  mapDbContentJobRow,
  mapDbContentOfferRow,
  mapDbDemandResponseRow,
  normalizeAnalyticsEventType,
  toContentMediaRows,
  toContentsInsertRow,
  toContentsUpdateRow,
  toDemandResponseInsertRow,
  toDistributionRows,
  toOfferUpsertRow,
} from './contentSchemaMappers.js';

const memoryContents = new Map<string, CanonicalContentRecord>();
const memoryMedia = new Map<string, ContentMediaRecord>();
const memoryDistributions = new Map<string, ContentDistributionRecord[]>();
const memoryActivityLogs: ContentActivityLogRecord[] = [];
const memoryDemandResponses = new Map<string, DemandResponseRecord[]>();
const memoryOffersByContent = new Map<string, ContentOfferRecord>();
const memoryJobs = new Map<string, ContentJobRecord>();
const memoryJobByIdempotency = new Map<string, string>();
const memoryAnalytics: ContentAnalyticsEventRecord[] = [];

let dbClientOverrideForTests: any = null;

export function setContentDbClientForTests(client: any | null): void {
  if (process.env.NODE_ENV === 'production' && client !== null) {
    throw new Error('Test DB client override is prohibited in production.');
  }
  dbClientOverrideForTests = client;
}

export function shouldUseSupabase(): boolean {
  if (dbClientOverrideForTests) return true;
  return Boolean(supabaseAdmin && isLiveDatabaseConfigured());
}

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.CONTENT_REQUIRE_DB === 'true';
}

export function getContentDbClient(): any | null {
  if (dbClientOverrideForTests) return dbClientOverrideForTests;
  if (supabaseAdmin && isLiveDatabaseConfigured()) return supabaseAdmin;
  return null;
}

const SCHEMA_PROBE_TTL_MS = 5 * 60 * 1000;
let universalSchemaProbe: { available: boolean; checkedAt: number } | null = null;
let universalSchemaInFlight: Promise<boolean> | null = null;
let loggedUniversalSchemaPending = false;

export function markUniversalContentSchemaUnavailable(): void {
  universalSchemaProbe = { available: false, checkedAt: Date.now() };
}

export async function isUniversalContentSchemaAvailable(): Promise<boolean> {
  if (dbClientOverrideForTests) return true;
  if (!supabaseAdmin || !isLiveDatabaseConfigured()) return false;
  if (
    universalSchemaProbe &&
    Date.now() - universalSchemaProbe.checkedAt < SCHEMA_PROBE_TTL_MS
  ) {
    return universalSchemaProbe.available;
  }
  if (universalSchemaInFlight) return universalSchemaInFlight;

  universalSchemaInFlight = (async () => {
    try {
      const { error } = await supabaseAdmin
        .from('contents')
        .select('id', { head: true, count: 'exact' });
      if (!error) {
        universalSchemaProbe = { available: true, checkedAt: Date.now() };
        return true;
      }
      if (isMissingSchemaTableError(error)) {
        universalSchemaProbe = { available: false, checkedAt: Date.now() };
        if (!loggedUniversalSchemaPending) {
          loggedUniversalSchemaPending = true;
          logger.info('content.universal_schema_pending', {
            module: 'content',
            migration: '20261202_universal_content_publishing.sql',
            mode: isProductionRuntime() ? 'migration_pending' : 'memory_fallback',
          });
        }
        return false;
      }
      return true;
    } catch (err) {
      if (isMissingSchemaTableError(err)) {
        universalSchemaProbe = { available: false, checkedAt: Date.now() };
        return false;
      }
      return true;
    } finally {
      universalSchemaInFlight = null;
    }
  })();

  return universalSchemaInFlight;
}

function requireDbClientIfProduction(context: string): any | null {
  const db = getContentDbClient();
  if (!db && isProductionRuntime()) {
    throw new Error(`Database connection required in production (${context}).`);
  }
  return db;
}

async function resolveContentDbClient(context: string): Promise<any | null> {
  const db = requireDbClientIfProduction(context);
  if (!db) return null;
  if (dbClientOverrideForTests) return db;
  const schemaReady = await isUniversalContentSchemaAvailable();
  if (schemaReady) return db;
  if (isProductionRuntime()) {
    const err = new Error('Universal content schema migration pending.');
    (err as Error & { code?: string }).code = 'PGRST205';
    throw err;
  }
  return null;
}

function assertDbWriteOk(context: string, error: unknown): never {
  if (isMissingSchemaTableError(error)) {
    markUniversalContentSchemaUnavailable();
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);
  throw new Error(`Database write failed (${context}): ${message}`);
}

function assertDbReadOk(context: string, error: unknown): never {
  if (isMissingSchemaTableError(error)) {
    markUniversalContentSchemaUnavailable();
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);
  throw new Error(`Database read failed (${context}): ${message}`);
}

export function resetContentRepositoryForTests(): void {
  universalSchemaProbe = null;
  universalSchemaInFlight = null;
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

const CONTENTS_HYDRATED_SELECT = `
  *,
  profiles:author_profile_id (
    id,
    auth_uid,
    name,
    handle,
    avatar_url,
    is_verified
  ),
  content_media (
    id,
    media_kind,
    media_url,
    sort_order,
    is_temporary,
    expires_at
  )
`;

export function mapDbContentRow(row: Record<string, any>): CanonicalContentRecord {
  const author = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  const def = getContentTypeDefinition(row.content_type) || getContentTypeDefinition('text_post')!;
  const sortedMedia = Array.isArray(row.content_media)
    ? [...row.content_media]
        .sort((a: any, b: any) => Number(a?.sort_order ?? 0) - Number(b?.sort_order ?? 0))
        .map((m: any) => String(m?.media_url || ''))
        .filter(Boolean)
    : [];

  return {
    id: String(row.id),
    authorProfileId: row.author_profile_id ? String(row.author_profile_id) : null,
    authorUid: String(row.author_user_id || author?.auth_uid || 'paikarmart_member'),
    authorName: String(author?.name || row.author_name || 'PaikarMart Member'),
    authorHandle: author?.handle ? String(author.handle) : null,
    authorAvatar: isSafeMediaUrl(author?.avatar_url) || null,
    authorVerified: Boolean(author?.is_verified),
    businessId: row.business_id ? String(row.business_id) : null,
    contentType: def.id,
    category: (row.content_category || def.category) as CanonicalContentRecord['category'],
    title: row.title ? String(row.title) : null,
    summary: row.summary ? String(row.summary) : null,
    body: String(row.body || ''),
    structuredPayload:
      row.structured_payload && typeof row.structured_payload === 'object' ? row.structured_payload : {},
    mediaUrls: sortedMedia,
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
    legacySocialPostId: row.social_post_id ? String(row.social_post_id) : null,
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
    startsAt: record.startsAt || undefined,
    scheduledAt: record.scheduledAt || undefined,
    expiresAt: record.expiresAt || undefined,
    title: record.title || undefined,
    summary: record.summary || undefined,
    content: record.body,
    mediaUrl: primaryMedia,
    mediaUrls: record.mediaUrls,
    postType: def.legacyPostType,
    contentType: record.contentType,
    contentCategory: record.category,
    lifecycleStatus: record.lifecycleStatus,
    visibility: record.visibility,
    businessId: record.businessId || undefined,
    structuredPayload: record.structuredPayload,
    externalPlatform: record.externalPlatform || undefined,
    externalUrl: record.externalUrl || undefined,
    externalVideoId: record.externalVideoId || undefined,
    externalMetadata:
      record.externalMetadata && Object.keys(record.externalMetadata).length > 0
        ? record.externalMetadata
        : undefined,
    aiAssisted: record.aiAssisted,
    aiMetadata: record.aiMetadata,
    verifiedPurchase: record.verifiedPurchase,
    responsesCount: record.responsesCount,
    surfaces,
    citizenCategory: (record.citizenCategory || 'general') as any,
    taggedProduct: record.taggedProduct || undefined,
    reactionsCount: { like: record.likesCount, love: 0, care: 0 },
    comments: [],
    sharesCount: record.sharesCount,
  };
}

export async function verifyUserPurchasedProduct(params: {
  authUid: string;
  productId?: string | null;
}): Promise<boolean> {
  if (!params.productId || !params.authUid) return false;
  const db = getContentDbClient();
  if (!db) return false;
  try {
    const profileUuid = await resolveProfileUuidByAuthUid(params.authUid);
    if (!profileUuid) return false;
    const { data: userOrders, error } = await db
      .from('orders')
      .select('id, items, status')
      .eq('customer_id', profileUuid)
      .limit(50);
    if (error) {
      if (isProductionRuntime()) assertDbReadOk('orders.verifyPurchase', error);
      return false;
    }
    if (!Array.isArray(userOrders)) return false;
    return userOrders.some(
      (ord: any) =>
        Array.isArray(ord.items) &&
        ord.items.some(
          (itm: any) =>
            String(itm?.id || '') === params.productId ||
            String(itm?.product?.id || '') === params.productId
        )
    );
  } catch (err) {
    if (isProductionRuntime()) throw err;
    return false;
  }
}

export async function appendActivityLog(entry: {
  contentId: string;
  actorUid?: string | null;
  action: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<ContentActivityLogRecord> {
  const db = await resolveContentDbClient('appendActivityLog');
  const record: ContentActivityLogRecord = {
    id: crypto.randomUUID(),
    contentId: entry.contentId,
    actorUid: entry.actorUid || 'system',
    action: entry.action,
    fromStatus: entry.fromStatus || null,
    toStatus: entry.toStatus || null,
    reason: entry.reason || null,
    metadata: entry.metadata || {},
    createdAt: new Date().toISOString(),
  };

  if (db) {
    const { error } = await db.from('content_activity_logs').insert({
      id: record.id,
      content_id: entry.contentId,
      actor_user_id: record.actorUid || 'system',
      action: record.action,
      from_status: record.fromStatus,
      to_status: record.toStatus,
      reason: record.reason,
      metadata: record.metadata,
      created_at: record.createdAt,
    });
    if (error) assertDbWriteOk('content_activity_logs.insert', error);
    return record;
  }

  memoryActivityLogs.unshift(record);
  if (memoryActivityLogs.length > 500) memoryActivityLogs.length = 500;
  return record;
}

export async function listActivityLogsForContent(contentId: string): Promise<ContentActivityLogRecord[]> {
  const db = await resolveContentDbClient('listActivityLogsForContent');
  if (db) {
    const { data, error } = await db
      .from('content_activity_logs')
      .select('id, content_id, actor_user_id, action, from_status, to_status, reason, metadata, created_at')
      .eq('content_id', contentId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) assertDbReadOk('content_activity_logs.list', error);
    return (data || []).map((row: any) => ({
      id: String(row.id),
      contentId: String(row.content_id),
      actorUid: row.actor_user_id ? String(row.actor_user_id) : null,
      action: String(row.action),
      fromStatus: row.from_status ? String(row.from_status) : null,
      toStatus: row.to_status ? String(row.to_status) : null,
      reason: row.reason ? String(row.reason) : null,
      metadata: row.metadata && typeof row.metadata === 'object' ? row.metadata : {},
      createdAt: String(row.created_at),
    }));
  }
  return memoryActivityLogs.filter((log) => log.contentId === contentId);
}

export function listMemoryActivityLogsForContent(contentId: string): ContentActivityLogRecord[] {
  return memoryActivityLogs.filter((log) => log.contentId === contentId);
}

export async function syncDistributionsInStore(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<ContentDistributionRecord[]> {
  const db = await resolveContentDbClient('syncDistributionsInStore');
  const distributions = buildDistributionsForContent(record, requestedSurfaces);

  if (db) {
    const { error: delErr } = await db
      .from('content_distributions')
      .delete()
      .eq('content_id', record.id);
    if (delErr) assertDbWriteOk('content_distributions.delete', delErr);

    if (distributions.length > 0) {
      const rows = toDistributionRows(record.id, distributions);
      const { error: insErr } = await db.from('content_distributions').insert(
        rows.map((r) => ({
          content_id: r.content_id,
          surface_type: r.surface_type,
          distribution_status: r.distribution_status,
          priority_score: r.priority_score,
          published_on_surface_at: r.published_on_surface_at,
          removed_from_surface_at: r.removed_from_surface_at,
        }))
      );
      if (insErr) assertDbWriteOk('content_distributions.insert', insErr);
    }
    return distributions;
  }

  memoryDistributions.set(record.id, distributions);
  return distributions;
}

export async function getDistributionsForContentFromStore(
  contentId: string
): Promise<ContentDistributionRecord[]> {
  const db = await resolveContentDbClient('getDistributionsForContent');
  if (db) {
    const { data, error } = await db
      .from('content_distributions')
      .select('id, content_id, surface_type, distribution_status, priority_score, created_at, updated_at')
      .eq('content_id', contentId)
      .order('priority_score', { ascending: false });
    if (error) assertDbReadOk('content_distributions.list', error);
    return (data || []).map((row: any) => ({
      id: String(row.id),
      contentId: String(row.content_id),
      surface: row.surface_type as DistributionSurface,
      status: row.distribution_status as ContentDistributionRecord['status'],
      priorityScore: Number(row.priority_score ?? 0),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }
  return memoryDistributions.get(contentId) || [];
}

export function getDistributionsForContent(contentId: string): ContentDistributionRecord[] {
  if (isProductionRuntime() || getContentDbClient()) {
    throw new Error('Use async getDistributionsForContentFromStore() when database mode is active.');
  }
  return memoryDistributions.get(contentId) || [];
}

export async function syncOfferForContent(record: CanonicalContentRecord): Promise<ContentOfferRecord | null> {
  const def = getContentTypeDefinition(record.contentType);
  if (
    !def ||
    !['special_offer', 'discount_campaign', 'service_promotion', 'wholesale_offer'].includes(def.id)
  ) {
    return null;
  }
  const db = await resolveContentDbClient('syncOfferForContent');
  const sp = record.structuredPayload || {};
  const rawType = String(sp.discountType || 'percent').toLowerCase();
  const discountType = (
    ['percent', 'flat', 'free_shipping', 'bundle'].includes(rawType) ? rawType : 'percent'
  ) as ContentOfferRecord['discountType'];
  const discountValue = Number(sp.discountValue ?? sp.discountPercentage ?? 0) || 0;
  const minSpendBdt = Math.max(0, Number(sp.minSpendBdt ?? sp.minOrderAmount ?? 0) || 0);
  const rawPromo =
    typeof sp.promoCode === 'string'
      ? sp.promoCode
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 32)
      : '';

  const offerStatus: ContentOfferRecord['offerStatus'] =
    record.lifecycleStatus === 'upcoming'
      ? 'upcoming'
      : record.lifecycleStatus === 'active' || record.lifecycleStatus === 'published'
        ? 'active'
        : record.lifecycleStatus === 'paused'
          ? 'paused'
          : record.lifecycleStatus === 'expired' || record.lifecycleStatus === 'archived'
            ? 'expired'
            : record.lifecycleStatus === 'cancelled' || record.lifecycleStatus === 'deleted'
              ? 'cancelled'
              : 'scheduled';

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const startMs = record.startsAt && !Number.isNaN(Date.parse(record.startsAt)) ? Date.parse(record.startsAt) : nowMs;
  const rawExpMs = record.expiresAt && !Number.isNaN(Date.parse(record.expiresAt)) ? Date.parse(record.expiresAt) : NaN;
  const expMs = !Number.isNaN(rawExpMs) && rawExpMs > startMs ? rawExpMs : startMs + 72 * 60 * 60 * 1000;

  const existing = db ? null : memoryOffersByContent.get(record.id);
  const targetProductIds = Array.isArray(sp.targetProductIds)
    ? sp.targetProductIds.map((x: unknown) => String(x)).filter(Boolean)
    : record.taggedProductId
      ? [record.taggedProductId]
      : [];

  const offer: ContentOfferRecord = {
    id: existing?.id || crypto.randomUUID(),
    contentId: record.id,
    businessId: record.businessId || null,
    ownerUid: record.authorUid,
    promoCode: rawPromo || null,
    discountType,
    discountValue,
    minSpendBdt,
    maxDiscountBdt: sp.maxDiscountBdt ? Number(sp.maxDiscountBdt) : null,
    targetProductId: targetProductIds[0] || null,
    targetProductIds,
    startsAt: new Date(startMs).toISOString(),
    expiresAt: new Date(expMs).toISOString(),
    offerStatus,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (db) {
    const upsertRow = toOfferUpsertRow(record, offer, nowIso);
    const { data, error } = await db
      .from('content_offers')
      .upsert(
        {
          id: upsertRow.id,
          content_id: upsertRow.content_id,
          business_id: upsertRow.business_id,
          owner_user_id: upsertRow.owner_user_id,
          promo_code: upsertRow.promo_code,
          discount_type: upsertRow.discount_type,
          discount_value: upsertRow.discount_value,
          min_spend_bdt: upsertRow.min_spend_bdt,
          max_discount_bdt: upsertRow.max_discount_bdt,
          target_product_ids: upsertRow.target_product_ids,
          starts_at: upsertRow.starts_at,
          expires_at: upsertRow.expires_at,
          offer_status: upsertRow.offer_status,
          updated_at: upsertRow.updated_at,
        },
        { onConflict: 'content_id' }
      )
      .select('*')
      .maybeSingle();
    if (error) assertDbWriteOk('content_offers.upsert', error);
    return data ? mapDbContentOfferRow(data) : offer;
  }

  memoryOffersByContent.set(record.id, offer);
  return offer;
}

export interface DynamicOfferPromoEvaluation {
  matched: boolean;
  valid: boolean;
  code: string;
  offerId?: string;
  contentId?: string;
  discountBdt: number;
  freeShipping: boolean;
  message: string;
}

function evaluateOfferRecordAgainstCheckout(params: {
  offer: ContentOfferRecord;
  code: string;
  subtotalBdt: number;
  itemProductIds?: string[];
  storeId?: string | null;
  buyerUid?: string | null;
  nowMs: number;
  parentContentStatus?: string | null;
}): DynamicOfferPromoEvaluation {
  const { offer, code, subtotalBdt, itemProductIds, storeId, buyerUid, nowMs, parentContentStatus } = params;

  if (
    parentContentStatus &&
    !['active', 'published'].includes(parentContentStatus)
  ) {
    return {
      matched: true,
      valid: false,
      code,
      offerId: offer.id,
      contentId: offer.contentId,
      discountBdt: 0,
      freeShipping: false,
      message: `Offer "${code}" is no longer active (${parentContentStatus}).`,
    };
  }

  if (offer.offerStatus !== 'active') {
    return {
      matched: true,
      valid: false,
      code,
      offerId: offer.id,
      contentId: offer.contentId,
      discountBdt: 0,
      freeShipping: false,
      message:
        offer.offerStatus === 'upcoming' || offer.offerStatus === 'scheduled'
          ? `Offer "${code}" has not started yet.`
          : `Offer "${code}" is no longer active (${offer.offerStatus}).`,
    };
  }

  if (offer.startsAt) {
    const startMs = Date.parse(offer.startsAt);
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return {
        matched: true,
        valid: false,
        code,
        offerId: offer.id,
        contentId: offer.contentId,
        discountBdt: 0,
        freeShipping: false,
        message: `Offer "${code}" starts at ${new Date(startMs).toISOString()}.`,
      };
    }
  }

  if (offer.expiresAt) {
    const expMs = Date.parse(offer.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return {
        matched: true,
        valid: false,
        code,
        offerId: offer.id,
        contentId: offer.contentId,
        discountBdt: 0,
        freeShipping: false,
        message: `Offer "${code}" has expired.`,
      };
    }
  }

  if (buyerUid && offer.ownerUid && buyerUid === offer.ownerUid) {
    return {
      matched: true,
      valid: false,
      code,
      offerId: offer.id,
      contentId: offer.contentId,
      discountBdt: 0,
      freeShipping: false,
      message: `Offer "${code}" cannot be redeemed by the offer owner.`,
    };
  }

  if (storeId && offer.businessId && offer.businessId !== storeId) {
    return {
      matched: true,
      valid: false,
      code,
      offerId: offer.id,
      contentId: offer.contentId,
      discountBdt: 0,
      freeShipping: false,
      message: `Offer "${code}" is restricted to another seller store.`,
    };
  }

  const targetIds = offer.targetProductIds?.length
    ? offer.targetProductIds
    : offer.targetProductId
      ? [offer.targetProductId]
      : [];
  if (targetIds.length > 0 && Array.isArray(itemProductIds) && itemProductIds.length > 0) {
    const targetSet = new Set(targetIds);
    const hasMatch = itemProductIds.some((id) => targetSet.has(id));
    if (!hasMatch) {
      return {
        matched: true,
        valid: false,
        code,
        offerId: offer.id,
        contentId: offer.contentId,
        discountBdt: 0,
        freeShipping: false,
        message: `Offer "${code}" is not applicable to the items in this cart.`,
      };
    }
  }

  if (subtotalBdt < offer.minSpendBdt) {
    return {
      matched: true,
      valid: false,
      code,
      offerId: offer.id,
      contentId: offer.contentId,
      discountBdt: 0,
      freeShipping: false,
      message: `Minimum spend ৳${offer.minSpendBdt.toLocaleString()} required for ${code}.`,
    };
  }

  if (offer.discountType === 'free_shipping') {
    return {
      matched: true,
      valid: true,
      code,
      offerId: offer.id,
      contentId: offer.contentId,
      discountBdt: 0,
      freeShipping: true,
      message: `Free delivery unlocked with ${code}!`,
    };
  }

  let discountBdt =
    offer.discountType === 'percent'
      ? Math.round((subtotalBdt * offer.discountValue) / 100)
      : Math.round(offer.discountValue);
  if (offer.maxDiscountBdt && discountBdt > offer.maxDiscountBdt) {
    discountBdt = offer.maxDiscountBdt;
  }
  discountBdt = Math.min(subtotalBdt, Math.max(0, discountBdt));
  return {
    matched: true,
    valid: true,
    code,
    offerId: offer.id,
    contentId: offer.contentId,
    discountBdt,
    freeShipping: false,
    message: `Applied ${code}: ৳${discountBdt.toLocaleString()} savings`,
  };
}

export async function evaluateDynamicContentOfferPromoAsync(params: {
  rawCode: string | undefined;
  subtotalBdt: number;
  itemProductIds?: string[];
  storeId?: string | null;
  buyerUid?: string | null;
  nowMs?: number;
}): Promise<DynamicOfferPromoEvaluation> {
  const code = String(params.rawCode || '').trim().toUpperCase();
  const nowMs = params.nowMs ?? Date.now();
  if (!code) {
    return { matched: false, valid: false, code: '', discountBdt: 0, freeShipping: false, message: '' };
  }

  const db = await resolveContentDbClient('evaluateDynamicContentOfferPromoAsync');
  if (db) {
    const { data: offers, error } = await db
      .from('content_offers')
      .select('*')
      .eq('promo_code', code)
      .order('updated_at', { ascending: false })
      .limit(5);
    if (error) assertDbReadOk('content_offers.lookup', error);

    const matchedRow = Array.isArray(offers)
      ? offers.find((o: any) => String(o.promo_code || '').trim().toUpperCase() === code)
      : null;

    if (!matchedRow) {
      return { matched: false, valid: false, code, discountBdt: 0, freeShipping: false, message: '' };
    }

    const mappedOffer = mapDbContentOfferRow(matchedRow);
    const { data: parentContent, error: contentErr } = await db
      .from('contents')
      .select('id, lifecycle_status, moderation_status')
      .eq('id', mappedOffer.contentId)
      .maybeSingle();
    if (contentErr) assertDbReadOk('contents.offerParentLookup', contentErr);

    if (parentContent && parentContent.moderation_status && parentContent.moderation_status !== 'approved') {
      return {
        matched: true,
        valid: false,
        code,
        offerId: mappedOffer.id,
        contentId: mappedOffer.contentId,
        discountBdt: 0,
        freeShipping: false,
        message: `Offer "${code}" is unavailable.`,
      };
    }

    return evaluateOfferRecordAgainstCheckout({
      offer: mappedOffer,
      code,
      subtotalBdt: params.subtotalBdt,
      itemProductIds: params.itemProductIds,
      storeId: params.storeId,
      buyerUid: params.buyerUid,
      nowMs,
      parentContentStatus: parentContent?.lifecycle_status ? String(parentContent.lifecycle_status) : null,
    });
  }

  return evaluateDynamicContentOfferPromo(code, params.subtotalBdt, nowMs, {
    itemProductIds: params.itemProductIds,
    storeId: params.storeId,
    buyerUid: params.buyerUid,
  });
}

export function evaluateDynamicContentOfferPromo(
  rawCode: string | undefined,
  subtotalBdt: number,
  nowMs: number = Date.now(),
  context?: { itemProductIds?: string[]; storeId?: string | null; buyerUid?: string | null }
): DynamicOfferPromoEvaluation {
  if (isProductionRuntime() || getContentDbClient()) {
    throw new Error('Production/database promo evaluation must call evaluateDynamicContentOfferPromoAsync().');
  }
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { matched: false, valid: false, code: '', discountBdt: 0, freeShipping: false, message: '' };
  let matchedOffer: ContentOfferRecord | undefined;
  for (const offer of memoryOffersByContent.values()) {
    if (offer.promoCode && offer.promoCode.toUpperCase() === code) {
      matchedOffer = offer;
      break;
    }
  }
  if (!matchedOffer) return { matched: false, valid: false, code, discountBdt: 0, freeShipping: false, message: '' };
  return evaluateOfferRecordAgainstCheckout({
    offer: matchedOffer,
    code,
    subtotalBdt,
    itemProductIds: context?.itemProductIds,
    storeId: context?.storeId,
    buyerUid: context?.buyerUid,
    nowMs,
  });
}

export async function insertCanonicalContent(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<CanonicalContentRecord> {
  const db = await resolveContentDbClient('insertCanonicalContent');

  if (db) {
    let profileId: string | null = record.authorProfileId || null;
    if (!profileId && !dbClientOverrideForTests) {
      profileId = await ensureProfileUuidForAuth({
        authUid: record.authorUid,
        name: record.authorName,
        avatar: record.authorAvatar,
      });
    }
    record.authorProfileId = profileId;

    // 1. Insert canonical contents row FIRST so downstream foreign keys (content_media, distributions, offers) hold
    const { error: contentErr } = await db
      .from('contents')
      .insert(toContentsInsertRow(record, profileId));
    if (contentErr) {
      assertDbWriteOk('contents.insert', contentErr);
    }

    // 2. Write child records with compensating rollback of contents row on any failure
    try {
      const mediaRows = toContentMediaRows(record);
      if (mediaRows.length > 0) {
        const { error: mediaErr } = await db.from('content_media').insert(mediaRows);
        if (mediaErr) assertDbWriteOk('content_media.insert', mediaErr);
      }
      await syncDistributionsInStore(record, requestedSurfaces);
      await syncOfferForContent(record);
    } catch (childErr) {
      try {
        await db.from('contents').delete().eq('id', record.id);
      } catch {
        // best-effort compensating cleanup before surfacing primary DB error
      }
      throw childErr;
    }
    return record;
  }

  // Isolated non-production dev/test memory store
  memoryContents.set(record.id, record);
  for (let i = 0; i < record.mediaUrls.length; i++) {
    const url = record.mediaUrls[i];
    const mediaItem: ContentMediaRecord = {
      id: crypto.randomUUID(),
      contentId: record.id,
      ownerUid: record.authorUid,
      mediaKind: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? 'video' : 'image',
      url,
      sortOrder: i,
      isTemporary: record.contentType === 'temporary_photo',
      expiresAt: record.expiresAt || null,
      isOrphaned: false,
      createdAt: record.createdAt,
    };
    memoryMedia.set(mediaItem.id, mediaItem);
  }
  await syncDistributionsInStore(record, requestedSurfaces);
  await syncOfferForContent(record);
  return record;
}

export async function updateCanonicalContentRecord(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<CanonicalContentRecord> {
  const db = await resolveContentDbClient('updateCanonicalContentRecord');
  record.updatedAt = new Date().toISOString();

  if (db) {
    const { error: updateErr } = await db
      .from('contents')
      .update(toContentsUpdateRow(record))
      .eq('id', record.id);
    if (updateErr) assertDbWriteOk('contents.update', updateErr);

    const { error: mediaDelErr } = await db
      .from('content_media')
      .delete()
      .eq('content_id', record.id);
    if (mediaDelErr) assertDbWriteOk('content_media.delete', mediaDelErr);

    const mediaRows = toContentMediaRows(record);
    if (mediaRows.length > 0) {
      const { error: mediaInsErr } = await db.from('content_media').insert(mediaRows);
      if (mediaInsErr) assertDbWriteOk('content_media.insert', mediaInsErr);
    }

    await syncDistributionsInStore(record, requestedSurfaces);
    await syncOfferForContent(record);
    return record;
  }

  memoryContents.set(record.id, record);
  await syncDistributionsInStore(record, requestedSurfaces);
  await syncOfferForContent(record);
  return record;
}

export async function deleteCanonicalContentRecord(id: string): Promise<boolean> {
  const db = await resolveContentDbClient('deleteCanonicalContentRecord');
  if (db) {
    const { data, error } = await db
      .from('contents')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) assertDbWriteOk('contents.delete', error);
    return Array.isArray(data) && data.length > 0;
  }
  const existed = memoryContents.delete(id);
  memoryDistributions.delete(id);
  memoryOffersByContent.delete(id);
  return existed;
}

export async function findCanonicalContentById(id: string): Promise<CanonicalContentRecord | null> {
  const db = await resolveContentDbClient('findCanonicalContentById');
  if (db) {
    if (!isUuidString(id)) return null;
    const { data, error } = await db
      .from('contents')
      .select(CONTENTS_HYDRATED_SELECT)
      .eq('id', id)
      .maybeSingle();
    if (error) assertDbReadOk('contents.findById', error);
    return data ? mapDbContentRow(data) : null;
  }
  return memoryContents.get(id) || null;
}

export async function listAllCanonicalContentsFromStore(options?: {
  limit?: number;
  offset?: number;
}): Promise<CanonicalContentRecord[]> {
  const db = await resolveContentDbClient('listAllCanonicalContentsFromStore');
  const limit = Math.min(500, Math.max(1, options?.limit ?? 200));
  const offset = Math.max(0, options?.offset ?? 0);

  if (db) {
    const { data, error } = await db
      .from('contents')
      .select(CONTENTS_HYDRATED_SELECT)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) assertDbReadOk('contents.list', error);
    return Array.isArray(data) ? data.map(mapDbContentRow) : [];
  }

  return Array.from(memoryContents.values()).slice(offset, offset + limit);
}

export async function addDemandResponseRecord(
  params: Partial<DemandResponseRecord> & { contentId: string; responderUid: string; message: string }
): Promise<DemandResponseRecord> {
  const db = await resolveContentDbClient('addDemandResponseRecord');
  const content = await findCanonicalContentById(params.contentId);
  if (
    content &&
    ['fulfilled', 'completed', 'expired', 'cancelled', 'archived', 'deleted'].includes(
      content.lifecycleStatus
    )
  ) {
    throw new Error(
      `Cannot submit proposal: demand is already ${content.lifecycleStatus} (closed or fulfilled).`
    );
  }
  if (content?.expiresAt) {
    const expMs = Date.parse(content.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= Date.now()) {
      throw new Error('Cannot submit proposal: demand has expired.');
    }
  }

  const nowIso = new Date().toISOString();
  const record: DemandResponseRecord = {
    id: params.id || crypto.randomUUID(),
    contentId: params.contentId,
    responderProfileId: params.responderProfileId || null,
    responderUid: params.responderUid,
    responderName: params.responderName || 'Verified Supplier',
    responderAvatar: params.responderAvatar || null,
    responderBusinessId: params.responderBusinessId || null,
    proposedPriceBdt: params.proposedPriceBdt ?? null,
    message: params.message || '',
    deliveryEta: params.deliveryEta || null,
    taggedProductId: params.taggedProductId || null,
    status: params.status || 'submitted',
    createdAt: params.createdAt || nowIso,
    updatedAt: params.updatedAt || nowIso,
  };

  if (db) {
    const { data, error } = await db
      .from('demand_responses')
      .insert(toDemandResponseInsertRow(record))
      .select('*')
      .single();
    if (error) assertDbWriteOk('demand_responses.insert', error);

    if (content) {
      const nextCount = (content.responsesCount ?? 0) + 1;
      const { error: countErr } = await db
        .from('contents')
        .update({ responses_count: nextCount, updated_at: nowIso })
        .eq('id', content.id);
      if (countErr) assertDbWriteOk('contents.incrementResponsesCount', countErr);
    }
    return data ? mapDbDemandResponseRow(data) : record;
  }

  const list = memoryDemandResponses.get(params.contentId) || [];
  list.push(record);
  memoryDemandResponses.set(params.contentId, list);
  if (content) {
    content.responsesCount = (content.responsesCount ?? 0) + 1;
  }
  return record;
}

export async function listDemandResponsesForContent(contentId: string): Promise<DemandResponseRecord[]> {
  const db = await resolveContentDbClient('listDemandResponsesForContent');
  if (db) {
    const { data, error } = await db
      .from('demand_responses')
      .select('*')
      .eq('content_id', contentId)
      .order('created_at', { ascending: false });
    if (error) assertDbReadOk('demand_responses.list', error);
    return Array.isArray(data) ? data.map(mapDbDemandResponseRow) : [];
  }
  return memoryDemandResponses.get(contentId) || [];
}

export async function updateDemandResponseStatus(params: {
  responseId: string;
  contentId: string;
  status: DemandResponseRecord['status'] | string;
}): Promise<DemandResponseRecord | null> {
  const db = await resolveContentDbClient('updateDemandResponseStatus');
  const nowIso = new Date().toISOString();

  if (db) {
    const { data, error } = await db
      .from('demand_responses')
      .update({ status: params.status, updated_at: nowIso })
      .eq('id', params.responseId)
      .eq('content_id', params.contentId)
      .select('*')
      .maybeSingle();
    if (error) assertDbWriteOk('demand_responses.updateStatus', error);
    return data ? mapDbDemandResponseRow(data) : null;
  }

  const list = memoryDemandResponses.get(params.contentId) || [];
  const item = list.find((r) => r.id === params.responseId);
  if (item) {
    item.status = params.status as DemandResponseRecord['status'];
    item.updatedAt = nowIso;
  }
  return item || null;
}

export async function recordContentAnalyticsEvent(params: {
  contentId: string;
  viewerUid?: string | null;
  surface?: string;
  eventType: string;
  sessionId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<ContentAnalyticsEventRecord> {
  const db = await resolveContentDbClient('recordContentAnalyticsEvent');
  const normalizedEventType = normalizeAnalyticsEventType(params.eventType);
  const record: ContentAnalyticsEventRecord = {
    id: crypto.randomUUID(),
    contentId: params.contentId,
    viewerUid: params.viewerUid || null,
    surface: params.surface || 'social_feed',
    eventType: normalizedEventType,
    metadata: params.metadata || {},
    createdAt: new Date().toISOString(),
  };

  if (db) {
    const { error } = await db.from('content_analytics_events').insert({
      id: record.id,
      content_id: record.contentId,
      event_type: normalizedEventType,
      actor_user_id: record.viewerUid,
      session_id: params.sessionId || null,
      metadata: { ...record.metadata, surface: record.surface },
      created_at: record.createdAt,
    });
    if (error) assertDbWriteOk('content_analytics_events.insert', error);
    return record;
  }

  memoryAnalytics.push(record);
  return record;
}

export async function getAnalyticsSummaryForContentAsync(contentId: string) {
  const db = await resolveContentDbClient('getAnalyticsSummaryForContentAsync');
  if (db) {
    const { data, error } = await db
      .from('content_analytics_events')
      .select('id, event_type')
      .eq('content_id', contentId);
    if (error) assertDbReadOk('content_analytics_events.summary', error);
    return { contentId, eventCount: Array.isArray(data) ? data.length : 0 };
  }
  const events = memoryAnalytics.filter((e) => e.contentId === contentId);
  return { contentId, eventCount: events.length };
}

export function getAnalyticsSummaryForContent(contentId: string) {
  const events = memoryAnalytics.filter((e) => e.contentId === contentId);
  return { contentId, eventCount: events.length };
}

export async function createOrGetIdempotentJob(params: {
  jobType: ContentJobRecord['jobType'];
  contentId?: string | null;
  runAt: string;
  idempotencyKey: string;
}): Promise<{ job: ContentJobRecord; alreadyExisted: boolean }> {
  const db = await resolveContentDbClient('createOrGetIdempotentJob');

  if (db) {
    const { data: existingRow, error: lookupErr } = await db
      .from('content_jobs')
      .select('*')
      .eq('idempotency_key', params.idempotencyKey)
      .maybeSingle();
    if (lookupErr) assertDbReadOk('content_jobs.lookupByIdempotency', lookupErr);
    if (existingRow) {
      return { job: mapDbContentJobRow(existingRow), alreadyExisted: true };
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

    const { data: inserted, error: insertErr } = await db
      .from('content_jobs')
      .insert({
        id: job.id,
        job_type: job.jobType,
        content_id: isUuidString(job.contentId) ? job.contentId : null,
        run_at: job.runAt,
        status: job.status,
        attempts: job.attempts,
        idempotency_key: job.idempotencyKey,
      })
      .select('*')
      .maybeSingle();

    if (insertErr) {
      // Handle concurrent duplicate idempotency_key race (Postgres unique_violation 23505)
      if ((insertErr as any)?.code === '23505') {
        const { data: winner, error: retryErr } = await db
          .from('content_jobs')
          .select('*')
          .eq('idempotency_key', params.idempotencyKey)
          .maybeSingle();
        if (retryErr) assertDbReadOk('content_jobs.lookupAfterConflict', retryErr);
        if (winner) return { job: mapDbContentJobRow(winner), alreadyExisted: true };
      }
      assertDbWriteOk('content_jobs.insert', insertErr);
    }

    return { job: inserted ? mapDbContentJobRow(inserted) : job, alreadyExisted: false };
  }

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
  return { job, alreadyExisted: false };
}

export async function updateContentJobRecord(job: ContentJobRecord): Promise<void> {
  const db = await resolveContentDbClient('updateContentJobRecord');
  if (db) {
    const { error } = await db
      .from('content_jobs')
      .update({
        status: job.status,
        attempts: job.attempts,
        run_at: job.runAt,
        last_error: job.lastError || null,
        executed_at: job.processedAt || null,
      })
      .eq('id', job.id);
    if (error) assertDbWriteOk('content_jobs.update', error);
    return;
  }
  memoryJobs.set(job.id, { ...job });
}

export async function getContentJobByIdAsync(id: string): Promise<ContentJobRecord | null> {
  const db = await resolveContentDbClient('getContentJobByIdAsync');
  if (db) {
    const { data, error } = await db
      .from('content_jobs')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) assertDbReadOk('content_jobs.getById', error);
    return data ? mapDbContentJobRow(data) : null;
  }
  return memoryJobs.get(id) || null;
}

export async function listContentJobsAsync(limit = 100): Promise<ContentJobRecord[]> {
  const db = await resolveContentDbClient('listContentJobsAsync');
  if (db) {
    const { data, error } = await db
      .from('content_jobs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) assertDbReadOk('content_jobs.list', error);
    return Array.isArray(data) ? data.map(mapDbContentJobRow) : [];
  }
  return Array.from(memoryJobs.values()).slice(0, limit);
}

export function getContentJobById(id: string): ContentJobRecord | null {
  if (isProductionRuntime() || getContentDbClient()) {
    throw new Error('Use async getContentJobByIdAsync() when database mode is active.');
  }
  return memoryJobs.get(id) || null;
}

export function listContentJobs(limit = 100): ContentJobRecord[] {
  if (isProductionRuntime() || getContentDbClient()) {
    throw new Error('Use async listContentJobsAsync() when database mode is active.');
  }
  return Array.from(memoryJobs.values()).slice(0, limit);
}

export async function claimInMemoryJobForTests(params: {
  jobId: string;
  nowMs: number;
  leaseTimeoutMs: number;
  maxAttempts: number;
}): Promise<ContentJobRecord | null> {
  const job = memoryJobs.get(params.jobId);
  if (!job) return null;
  const runAtMs = Date.parse(job.runAt);
  const leaseRefMs = Date.parse(job.processedAt || job.createdAt || '');
  const isPendingDue = job.status === 'pending' && (Number.isNaN(runAtMs) || runAtMs <= params.nowMs);
  const isRetryDue =
    job.status === 'failed' &&
    job.attempts < params.maxAttempts &&
    (Number.isNaN(runAtMs) || runAtMs <= params.nowMs);
  const isStaleLease =
    job.status === 'running' &&
    job.attempts < params.maxAttempts &&
    !Number.isNaN(leaseRefMs) &&
    leaseRefMs + params.leaseTimeoutMs <= params.nowMs;

  if (!isPendingDue && !isRetryDue && !isStaleLease) {
    return null;
  }

  job.status = 'running';
  job.attempts += 1;
  job.processedAt = new Date(params.nowMs).toISOString();
  return { ...job };
}

export async function listOrphanedMediaRecords(olderThanMs?: number): Promise<ContentMediaRecord[]> {
  const db = await resolveContentDbClient('listOrphanedMediaRecords');
  const nowMs = Date.now();
  const cutoffIso = olderThanMs ? new Date(nowMs - olderThanMs).toISOString() : new Date(nowMs).toISOString();

  if (db) {
    const { data, error } = await db
      .from('content_media')
      .select('id, content_id, media_kind, media_url, sort_order, is_temporary, expires_at, created_at, contents!inner(author_user_id, lifecycle_status)')
      .or(`expires_at.lt.${cutoffIso},contents.lifecycle_status.eq.deleted`)
      .limit(200);
    if (error) assertDbReadOk('content_media.listOrphaned', error);
    return (data || []).map((row: any) => ({
      id: String(row.id),
      contentId: row.content_id ? String(row.content_id) : null,
      ownerUid: String(row.contents?.author_user_id || 'system'),
      mediaKind: row.media_kind as ContentMediaRecord['mediaKind'],
      url: String(row.media_url),
      sortOrder: Number(row.sort_order ?? 0),
      isTemporary: Boolean(row.is_temporary),
      expiresAt: row.expires_at ? String(row.expires_at) : null,
      isOrphaned: true,
      createdAt: String(row.created_at),
    }));
  }

  const all = Array.from(memoryMedia.values()).filter((m) => m.isOrphaned);
  if (!olderThanMs) return all;
  const cutoff = nowMs - olderThanMs;
  return all.filter((m) => Date.parse(m.createdAt || '') < cutoff);
}

export function markMediaRecordsOrphanedForContent(contentId: string): number {
  let n = 0;
  for (const m of memoryMedia.values()) {
    if (m.contentId === contentId && !m.isOrphaned) {
      m.isOrphaned = true;
      n += 1;
    }
  }
  return n;
}

export async function deleteOrphanedMediaRecord(mediaId: string): Promise<boolean> {
  const db = await resolveContentDbClient('deleteOrphanedMediaRecord');
  if (db) {
    const { data, error } = await db
      .from('content_media')
      .delete()
      .eq('id', mediaId)
      .select('id');
    if (error) assertDbWriteOk('content_media.deleteOrphaned', error);
    return Array.isArray(data) && data.length > 0;
  }
  return memoryMedia.delete(mediaId);
}

export function clearInMemoryContentStores(): void {
  resetContentRepositoryForTests();
}

export const createUniversalContentRecord = async (
  authorUidOrInput: string | Record<string, any>,
  maybeInput?: {
    contentType?: string;
    body?: string;
    title?: string;
    summary?: string;
    expiresAt?: string;
    structuredPayload?: Record<string, unknown>;
    mediaUrls?: string[];
    requestedSurfaces?: DistributionSurface[];
  }
): Promise<CanonicalContentRecord> => {
  if (typeof authorUidOrInput === 'object' && authorUidOrInput !== null) {
    const record = { ...authorUidOrInput } as CanonicalContentRecord;
    if (!record.id) record.id = crypto.randomUUID();
    if (!record.mediaUrls) record.mediaUrls = [];
    if (!record.createdAt) record.createdAt = new Date().toISOString();
    if (!record.updatedAt) record.updatedAt = record.createdAt;
    return insertCanonicalContent(record, (authorUidOrInput as any).requestedSurfaces);
  }
  const input = maybeInput || {};
  const now = new Date().toISOString();
  const def = getContentTypeDefinition(input.contentType || 'text_post') || getContentTypeDefinition('text_post')!;
  const record: CanonicalContentRecord = {
    id: crypto.randomUUID(),
    authorProfileId: null,
    authorUid: authorUidOrInput,
    authorName: 'Test Author',
    authorAvatar: null,
    authorVerified: false,
    businessId: null,
    contentType: def.id,
    category: def.category,
    title: input.title || null,
    summary: input.summary || null,
    body: input.body || '',
    structuredPayload: input.structuredPayload || {},
    mediaUrls: input.mediaUrls || [],
    visibility: 'public',
    lifecycleStatus: def.category === 'demand' ? 'open' : 'published',
    moderationStatus: 'approved',
    aiAssisted: false,
    aiMetadata: {},
    scheduledAt: null,
    publishedAt: now,
    startsAt: now,
    expiresAt: input.expiresAt || null,
    completedAt: null,
    archivedAt: null,
    deletedAt: null,
    externalPlatform: null,
    externalUrl: null,
    externalVideoId: null,
    externalMetadata: {},
    taggedProductId: null,
    citizenCategory: 'general',
    legacySocialPostId: null,
    verifiedPurchase: false,
    responsesCount: 0,
    viewsCount: 0,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  return insertCanonicalContent(record, input.requestedSurfaces);
};

export const getUniversalContentById = findCanonicalContentById;

export const saveUniversalContentDraft = async (
  authorUidOrInput: string | Record<string, any>,
  maybeInput?: {
    contentType?: string;
    body?: string;
    title?: string;
  }
): Promise<CanonicalContentRecord> => {
  if (typeof authorUidOrInput === 'object' && authorUidOrInput !== null) {
    const record = {
      mediaUrls: [],
      ...authorUidOrInput,
      lifecycleStatus: 'draft',
    } as unknown as CanonicalContentRecord;
    if (!record.id) record.id = crypto.randomUUID();
    if (!record.createdAt) record.createdAt = new Date().toISOString();
    if (!record.updatedAt) record.updatedAt = record.createdAt;
    return insertCanonicalContent(record);
  }
  const item = await createUniversalContentRecord(authorUidOrInput, maybeInput);
  item.lifecycleStatus = 'draft';
  item.publishedAt = null;
  return updateCanonicalContentRecord(item);
};

export const updateUniversalContentLifecycle = async (
  idOrInput: string | { id: string; lifecycleStatus: ContentLifecycleStatus },
  maybeStatus?: ContentLifecycleStatus
): Promise<CanonicalContentRecord> => {
  const id = typeof idOrInput === 'string' ? idOrInput : idOrInput.id;
  const newStatus = typeof idOrInput === 'string' ? maybeStatus! : idOrInput.lifecycleStatus;
  const existing = await findCanonicalContentById(id);
  if (!existing) throw new Error('Content not found');
  existing.lifecycleStatus = newStatus;
  if (newStatus === 'archived') existing.archivedAt = new Date().toISOString();
  if (newStatus === 'expired') existing.expiresAt = new Date().toISOString();
  return updateCanonicalContentRecord(existing);
};

export const createDemandResponse = async (input: {
  contentId: string;
  responderId?: string;
  responderUid?: string;
  responderName?: string;
  proposedPrice?: number;
  proposedPriceBdt?: number | null;
  quantityOffered?: number;
  deliveryDays?: number;
  message?: string;
}): Promise<DemandResponseRecord> => {
  const now = new Date().toISOString();
  return addDemandResponseRecord({
    id: crypto.randomUUID(),
    contentId: input.contentId,
    responderProfileId: null,
    responderUid: input.responderUid || input.responderId || 'supplier',
    responderName: input.responderName || 'Verified Supplier',
    proposedPriceBdt: input.proposedPriceBdt ?? input.proposedPrice ?? null,
    message: input.message || '',
    deliveryEta: input.deliveryDays ? `${input.deliveryDays} days` : null,
    taggedProductId: null,
    status: 'submitted',
    createdAt: now,
    updatedAt: now,
  });
};

export const listDemandResponses = listDemandResponsesForContent;

export { claimContentJobForExecution } from './contentJobClaim.js';
