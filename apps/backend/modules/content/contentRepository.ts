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
    : [];

  return {
    id: String(row.id),
    authorProfileId: row.author_id ? String(row.author_id) : null,
    authorUid: String(row.author_uid || author?.auth_uid || 'paikarmart_member'),
    authorName: String(author?.name || row.author_name || 'PaikarMart Member'),
    authorHandle: author?.handle ? String(author.handle) : null,
    authorAvatar: isSafeMediaUrl(author?.avatar_url) || null,
    authorVerified: Boolean(author?.is_verified),
    businessId: row.business_id ? String(row.business_id) : null,
    contentType: def.id,
    category: (row.category || def.category) as CanonicalContentRecord['category'],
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
    legacySocialPostId: row.legacy_social_post_id ? String(row.legacy_social_post_id) : null,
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
    authorAvatar:
      record.authorAvatar ||
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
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
    citizenCategory: (record.citizenCategory || 'general') as
      | 'general'
      | 'homemade'
      | 'bid'
      | 'property_rent'
      | 'used_goods',
    aiSafetyVerified: record.moderationStatus === 'approved',
    aiRiskAssessment:
      record.moderationStatus === 'flagged' || record.moderationStatus === 'rejected'
        ? ('high_risk_flagged' as const)
        : record.moderationStatus === 'pending_review'
          ? ('low_risk' as const)
          : ('safe' as const),
    taggedProduct: record.taggedProduct || undefined,
    reactionsCount: {
      like: record.likesCount,
      love: 0,
      care: 0,
    },
    comments: [],
    sharesCount: record.sharesCount,
  };
}

export async function verifyUserPurchasedProduct(params: {
  authUid: string;
  productId?: string | null;
}): Promise<boolean> {
  if (!params.productId || !params.authUid) return false;
  if (!shouldUseSupabase() || !supabaseAdmin) return false;
  try {
    const profileUuid = await resolveProfileUuidByAuthUid(params.authUid);
    if (!profileUuid) return false;
    const { data: userOrders } = await supabaseAdmin
      .from('orders')
      .select('id, items, status')
      .eq('customer_id', profileUuid)
      .limit(50);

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
  } catch {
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
  if (memoryActivityLogs.length > 500) memoryActivityLogs.length = 500;

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(entry.contentId)) {
    try {
      await supabaseAdmin.from('content_activity_logs').insert({
        id: record.id,
        content_id: entry.contentId,
        actor_uid: record.actorUid,
        action: record.action,
        from_status: record.fromStatus,
        to_status: record.toStatus,
        reason: record.reason,
        metadata: record.metadata,
      });
    } catch {
      // Fallback to in-memory log buffer
    }
  }
  return record;
}

export function listMemoryActivityLogsForContent(contentId: string): ContentActivityLogRecord[] {
  return memoryActivityLogs.filter((log) => log.contentId === contentId);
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
          distributions.map((d) => ({
            content_id: record.id,
            surface: d.surface,
            status: d.status,
            priority_score: d.priorityScore,
          }))
        );
      }
    } catch {
      // ignore if table missing
    }
  }
  return distributions;
}

export async function syncOfferForContent(record: CanonicalContentRecord): Promise<ContentOfferRecord | null> {
  const def = getContentTypeDefinition(record.contentType);
  if (!def || (def.id !== 'special_offer' && def.id !== 'discount_campaign' && def.id !== 'service_promotion' && def.id !== 'wholesale_offer')) {
    return null;
  }

  const sp = record.structuredPayload || {};
  const rawType = String(sp.discountType || 'percent').toLowerCase();
  const discountType = (['percent', 'flat', 'free_shipping', 'bundle'].includes(rawType)
    ? rawType
    : 'percent') as ContentOfferRecord['discountType'];

  const discountValue = Number(sp.discountValue ?? sp.discountPercentage ?? 0) || 0;
  const minSpendBdt = Math.max(0, Number(sp.minSpendBdt ?? sp.minOrderAmount ?? 0) || 0);
  const rawPromo = typeof sp.promoCode === 'string' ? sp.promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32) : '';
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
              : 'draft';

  const existing = memoryOffersByContent.get(record.id);
  const nowIso = new Date().toISOString();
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
    targetProductId: record.taggedProductId || null,
    startsAt: record.startsAt || null,
    expiresAt: record.expiresAt || null,
    offerStatus,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  memoryOffersByContent.set(record.id, offer);

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(record.id)) {
    try {
      await supabaseAdmin.from('content_offers').upsert(
        {
          id: offer.id,
          content_id: record.id,
          business_id: isUuidString(record.businessId) ? record.businessId : null,
          owner_uid: record.authorUid,
          promo_code: offer.promoCode,
          discount_type: offer.discountType,
          discount_value: offer.discountValue,
          min_spend_bdt: offer.minSpendBdt,
          max_discount_bdt: offer.maxDiscountBdt,
          target_product_id: isUuidString(record.taggedProductId) ? record.taggedProductId : null,
          starts_at: offer.startsAt,
          expires_at: offer.expiresAt,
          offer_status: offer.offerStatus,
          updated_at: nowIso,
        },
        { onConflict: 'content_id' }
      );
    } catch {
      // ignore fallback
    }
  }
  return offer;
}

export function evaluateDynamicContentOfferPromo(
  rawCode: string | undefined,
  subtotalBdt: number,
  nowMs: number = Date.now()
): {
  matched: boolean;
  valid: boolean;
  code: string;
  discountBdt: number;
  freeShipping: boolean;
  message: string;
} {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) {
    return { matched: false, valid: false, code: '', discountBdt: 0, freeShipping: false, message: '' };
  }

  let matchedOffer: ContentOfferRecord | undefined;
  for (const offer of memoryOffersByContent.values()) {
    if (offer.promoCode && offer.promoCode.toUpperCase() === code) {
      matchedOffer = offer;
      break;
    }
  }

  if (!matchedOffer) {
    return { matched: false, valid: false, code, discountBdt: 0, freeShipping: false, message: '' };
  }

  if (matchedOffer.offerStatus !== 'active') {
    return {
      matched: true,
      valid: false,
      code,
      discountBdt: 0,
      freeShipping: false,
      message:
        matchedOffer.offerStatus === 'upcoming'
          ? `Offer "${code}" has not started yet.`
          : `Offer "${code}" is no longer active (${matchedOffer.offerStatus}).`,
    };
  }

  if (matchedOffer.startsAt) {
    const startMs = Date.parse(matchedOffer.startsAt);
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return {
        matched: true,
        valid: false,
        code,
        discountBdt: 0,
        freeShipping: false,
        message: `Offer "${code}" starts at ${new Date(startMs).toLocaleString()}.`,
      };
    }
  }

  if (matchedOffer.expiresAt) {
    const expMs = Date.parse(matchedOffer.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return {
        matched: true,
        valid: false,
        code,
        discountBdt: 0,
        freeShipping: false,
        message: `Offer "${code}" has expired.`,
      };
    }
  }

  if (subtotalBdt < matchedOffer.minSpendBdt) {
    return {
      matched: true,
      valid: false,
      code,
      discountBdt: 0,
      freeShipping: false,
      message: `Minimum spend ৳${matchedOffer.minSpendBdt.toLocaleString()} required for ${code}.`,
    };
  }

  if (matchedOffer.discountType === 'free_shipping') {
    return {
      matched: true,
      valid: true,
      code,
      discountBdt: 0,
      freeShipping: true,
      message: `Free delivery unlocked with ${code}!`,
    };
  }

  let discountBdt =
    matchedOffer.discountType === 'percent'
      ? Math.round((subtotalBdt * matchedOffer.discountValue) / 100)
      : Math.round(matchedOffer.discountValue);

  if (matchedOffer.maxDiscountBdt && discountBdt > matchedOffer.maxDiscountBdt) {
    discountBdt = matchedOffer.maxDiscountBdt;
  }
  discountBdt = Math.min(subtotalBdt, Math.max(0, discountBdt));

  return {
    matched: true,
    valid: true,
    code,
    discountBdt,
    freeShipping: false,
    message: `Applied ${code}: ৳${discountBdt.toLocaleString()} savings`,
  };
}

export async function insertCanonicalContent(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<CanonicalContentRecord> {
  memoryContents.set(record.id, record);

  // Track media items
  for (let i = 0; i < record.mediaUrls.length; i++) {
    const url = record.mediaUrls[i];
    const mediaItem: ContentMediaRecord = {
      id: crypto.randomUUID(),
      contentId: record.id,
      ownerUid: record.authorUid,
      mediaKind: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? 'video' : 'image',
      url,
      sortOrder: i,
      isOrphaned: false,
      createdAt: record.createdAt,
    };
    memoryMedia.set(mediaItem.id, mediaItem);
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
        await supabaseAdmin.from('contents').insert({
          id: record.id,
          author_id: profileId,
          author_uid: record.authorUid,
          business_id: isUuidString(record.businessId) ? record.businessId : null,
          content_type: record.contentType,
          category: record.category,
          title: record.title || null,
          summary: record.summary || null,
          body: record.body,
          structured_payload: record.structuredPayload,
          media_urls: record.mediaUrls,
          visibility: record.visibility,
          lifecycle_status: record.lifecycleStatus,
          moderation_status: record.moderationStatus,
          ai_assisted: record.aiAssisted,
          ai_metadata: record.aiMetadata,
          scheduled_at: record.scheduledAt || null,
          published_at: record.publishedAt || null,
          starts_at: record.startsAt || null,
          expires_at: record.expiresAt || null,
          completed_at: record.completedAt || null,
          archived_at: record.archivedAt || null,
          deleted_at: record.deletedAt || null,
          external_platform: record.externalPlatform || null,
          external_url: record.externalUrl || null,
          external_video_id: record.externalVideoId || null,
          external_metadata: record.externalMetadata,
          tagged_product_id: isUuidString(record.taggedProductId) ? record.taggedProductId : null,
          citizen_category: record.citizenCategory || 'general',
          legacy_social_post_id: isUuidString(record.legacySocialPostId) ? record.legacySocialPostId : null,
          verified_purchase: record.verifiedPurchase,
        });
      }
    } catch {
      // Fallback already persisted in memory
    }
  }

  return record;
}

export async function updateCanonicalContentRecord(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[]
): Promise<CanonicalContentRecord> {
  record.updatedAt = new Date().toISOString();
  memoryContents.set(record.id, record);
  await syncDistributionsInStore(record, requestedSurfaces);
  await syncOfferForContent(record);

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(record.id)) {
    try {
      await supabaseAdmin
        .from('contents')
        .update({
          business_id: isUuidString(record.businessId) ? record.businessId : null,
          title: record.title || null,
          summary: record.summary || null,
          body: record.body,
          structured_payload: record.structuredPayload,
          media_urls: record.mediaUrls,
          visibility: record.visibility,
          lifecycle_status: record.lifecycleStatus,
          moderation_status: record.moderationStatus,
          ai_assisted: record.aiAssisted,
          ai_metadata: record.aiMetadata,
          scheduled_at: record.scheduledAt || null,
          published_at: record.publishedAt || null,
          starts_at: record.startsAt || null,
          expires_at: record.expiresAt || null,
          completed_at: record.completedAt || null,
          archived_at: record.archivedAt || null,
          deleted_at: record.deletedAt || null,
          external_platform: record.externalPlatform || null,
          external_url: record.externalUrl || null,
          external_video_id: record.externalVideoId || null,
          external_metadata: record.externalMetadata,
          tagged_product_id: isUuidString(record.taggedProductId) ? record.taggedProductId : null,
          responses_count: record.responsesCount,
          views_count: record.viewsCount,
          likes_count: record.likesCount,
          shares_count: record.sharesCount,
          updated_at: record.updatedAt,
        })
        .eq('id', record.id);
    } catch {
      // fallback already saved in memory
    }
  }

  return record;
}

export async function findCanonicalContentById(id: string): Promise<CanonicalContentRecord | null> {
  const mem = memoryContents.get(id);
  if (mem) return mem;

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(id)) {
    try {
      const { data, error } = await supabaseAdmin
        .from('contents')
        .select('*, profiles:author_id(auth_uid, name, handle, avatar_url, is_verified)')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        const mapped = mapDbContentRow(data);
        memoryContents.set(mapped.id, mapped);
        return mapped;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export async function listAllCanonicalContentsFromStore(): Promise<CanonicalContentRecord[]> {
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('contents')
        .select('*, profiles:author_id(auth_uid, name, handle, avatar_url, is_verified)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (!error && Array.isArray(data)) {
        const mapped = data.map(mapDbContentRow);
        for (const item of mapped) {
          if (!memoryContents.has(item.id)) {
            memoryContents.set(item.id, item);
          }
        }
      }
    } catch {
      // ignore
    }
  }
  return Array.from(memoryContents.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

export function getDistributionsForContent(contentId: string): ContentDistributionRecord[] {
  return memoryDistributions.get(contentId) || [];
}

// ================= DEMAND RESPONSES REPOSITORY =================

export async function addDemandResponseRecord(
  response: DemandResponseRecord
): Promise<DemandResponseRecord> {
  const list = memoryDemandResponses.get(response.contentId) || [];
  list.unshift(response);
  memoryDemandResponses.set(response.contentId, list);

  const parent = await findCanonicalContentById(response.contentId);
  if (parent) {
    parent.responsesCount = (parent.responsesCount || 0) + 1;
    if (parent.lifecycleStatus === 'open') {
      parent.lifecycleStatus = 'responses_received';
    }
    await updateCanonicalContentRecord(parent);
  }

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(response.contentId)) {
    try {
      const profileId = await ensureProfileUuidForAuth({
        authUid: response.responderUid,
        name: response.responderName,
        avatar: response.responderAvatar,
      });
      await supabaseAdmin.from('demand_responses').insert({
        id: response.id,
        content_id: response.contentId,
        responder_id: profileId,
        responder_uid: response.responderUid,
        responder_name: response.responderName,
        proposed_price_bdt: response.proposedPriceBdt ?? null,
        message: response.message,
        delivery_eta: response.deliveryEta || null,
        tagged_product_id: isUuidString(response.taggedProductId) ? response.taggedProductId : null,
        status: response.status,
      });
    } catch {
      // fallback already stored
    }
  }

  return response;
}

export async function listDemandResponsesForContent(contentId: string): Promise<DemandResponseRecord[]> {
  const mem = memoryDemandResponses.get(contentId) || [];
  if (shouldUseSupabase() && supabaseAdmin && isUuidString(contentId)) {
    try {
      const { data, error } = await supabaseAdmin
        .from('demand_responses')
        .select('*')
        .eq('content_id', contentId)
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row: any) => ({
          id: String(row.id),
          contentId: String(row.content_id),
          responderProfileId: row.responder_id ? String(row.responder_id) : null,
          responderUid: String(row.responder_uid),
          responderName: String(row.responder_name || 'Member'),
          proposedPriceBdt:
            row.proposed_price_bdt !== null && row.proposed_price_bdt !== undefined
              ? Number(row.proposed_price_bdt)
              : null,
          message: String(row.message || ''),
          deliveryEta: row.delivery_eta ? String(row.delivery_eta) : null,
          taggedProductId: row.tagged_product_id ? String(row.tagged_product_id) : null,
          status: row.status || 'submitted',
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at || row.created_at),
        }));
      }
    } catch {
      // ignore
    }
  }
  return mem;
}

export async function updateDemandResponseStatus(params: {
  contentId: string;
  responseId: string;
  status: DemandResponseRecord['status'];
}): Promise<DemandResponseRecord | null> {
  const list = memoryDemandResponses.get(params.contentId) || [];
  const target = list.find((r) => r.id === params.responseId);
  if (target) {
    target.status = params.status;
    target.updatedAt = new Date().toISOString();
  }

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(params.responseId)) {
    try {
      await supabaseAdmin
        .from('demand_responses')
        .update({ status: params.status, updated_at: new Date().toISOString() })
        .eq('id', params.responseId)
        .eq('content_id', params.contentId);
    } catch {
      // ignore
    }
  }

  return target || null;
}

// ================= ANALYTICS & JOBS STORE =================

export async function recordContentAnalyticsEvent(params: {
  contentId: string;
  viewerUid?: string | null;
  surface: string;
  eventType: ContentAnalyticsEventRecord['eventType'];
  metadata?: Record<string, unknown>;
}): Promise<ContentAnalyticsEventRecord> {
  const event: ContentAnalyticsEventRecord = {
    id: crypto.randomUUID(),
    contentId: params.contentId,
    viewerUid: params.viewerUid || null,
    surface: params.surface || 'social_feed',
    eventType: params.eventType,
    metadata: params.metadata || {},
    createdAt: new Date().toISOString(),
  };

  memoryAnalytics.unshift(event);
  if (memoryAnalytics.length > 1000) memoryAnalytics.length = 1000;

  if (params.eventType === 'paikarmart_view') {
    const content = memoryContents.get(params.contentId);
    if (content) {
      content.viewsCount = (content.viewsCount || 0) + 1;
    }
  }

  if (shouldUseSupabase() && supabaseAdmin && isUuidString(params.contentId)) {
    try {
      await supabaseAdmin.from('content_analytics_events').insert({
        id: event.id,
        content_id: params.contentId,
        viewer_uid: event.viewerUid,
        surface: event.surface,
        event_type: event.eventType,
        metadata: event.metadata,
      });
    } catch {
      // ignore fallback
    }
  }

  return event;
}

export function getAnalyticsSummaryForContent(contentId: string) {
  const events = memoryAnalytics.filter((e) => e.contentId === contentId);
  return {
    contentId,
    paikarmartViews: events.filter((e) => e.eventType === 'paikarmart_view').length,
    youtubeEmbedPlays: events.filter((e) => e.eventType === 'youtube_embed_play').length,
    youtubeExternalClicks: events.filter((e) => e.eventType === 'youtube_external_click').length,
    productClicks: events.filter((e) => e.eventType === 'product_click').length,
    demandResponses: events.filter((e) => e.eventType === 'demand_response').length,
  };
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
      await supabaseAdmin.from('content_jobs').upsert(
        {
          id: job.id,
          job_type: job.jobType,
          content_id: isUuidString(job.contentId) ? job.contentId : null,
          run_at: job.runAt,
          status: job.status,
          attempts: job.attempts,
          idempotency_key: job.idempotencyKey,
        },
        { onConflict: 'idempotency_key' }
      );
    } catch {
      // ignore
    }
  }

  return { job, alreadyExisted: false };
}

export async function updateContentJobRecord(job: ContentJobRecord): Promise<void> {
  memoryJobs.set(job.id, job);
  if (shouldUseSupabase() && supabaseAdmin && isUuidString(job.id)) {
    try {
      await supabaseAdmin
        .from('content_jobs')
        .update({
          status: job.status,
          attempts: job.attempts,
          last_error: job.lastError || null,
          processed_at: job.processedAt || null,
        })
        .eq('id', job.id);
    } catch {
      // ignore
    }
  }
}

export function getContentJobById(id: string): ContentJobRecord | null {
  return memoryJobs.get(id) || null;
}

export function listContentJobs(limit = 100): ContentJobRecord[] {
  return Array.from(memoryJobs.values())
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

export function listOrphanedMediaRecords(olderThanMs: number): ContentMediaRecord[] {
  return Array.from(memoryMedia.values()).filter(
    (m) => m.isOrphaned && Date.parse(m.createdAt) <= olderThanMs
  );
}

export function markMediaRecordsOrphanedForContent(contentId: string): number {
  let count = 0;
  for (const media of memoryMedia.values()) {
    if (media.contentId === contentId && !media.isOrphaned) {
      media.isOrphaned = true;
      count += 1;
    }
  }
  return count;
}

export function deleteOrphanedMediaRecord(mediaId: string): boolean {
  return memoryMedia.delete(mediaId);
}

// ================= TESTING & TEST RUNNER HELPERS =================

export function clearInMemoryContentStores(): void {
  memoryContents.clear();
  memoryMedia.clear();
  memoryDistributions.clear();
  memoryDemandResponses.clear();
  memoryOffersByContent.clear();
  memoryJobs.clear();
  memoryJobByIdempotency.clear();
  memoryAnalytics.length = 0;
}

export const createUniversalContentRecord = async (
  authorUid: string,
  input: {
    contentType: string;
    body?: string;
    title?: string;
    summary?: string;
    expiresAt?: string;
    structuredPayload?: Record<string, unknown>;
  }
): Promise<CanonicalContentRecord> => {
  const now = new Date().toISOString();
  const def = getContentTypeDefinition(input.contentType) || getContentTypeDefinition('text_post')!;
  const record: CanonicalContentRecord = {
    id: crypto.randomUUID(),
    authorProfileId: null,
    authorUid,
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
    mediaUrls: [],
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
  return insertCanonicalContent(record);
};

export const getUniversalContentById = findCanonicalContentById;

export const saveUniversalContentDraft = async (
  authorUid: string,
  input: {
    contentType: string;
    body?: string;
    title?: string;
  }
): Promise<CanonicalContentRecord> => {
  const item = await createUniversalContentRecord(authorUid, input);
  item.lifecycleStatus = 'draft';
  item.publishedAt = null;
  return updateCanonicalContentRecord(item);
};

export const updateUniversalContentLifecycle = async (
  id: string,
  newStatus: ContentLifecycleStatus
): Promise<CanonicalContentRecord | null> => {
  const item = await findCanonicalContentById(id);
  if (!item) return null;
  item.lifecycleStatus = newStatus;
  if (newStatus === 'archived') item.archivedAt = new Date().toISOString();
  if (newStatus === 'expired') item.expiresAt = new Date().toISOString();
  return updateCanonicalContentRecord(item);
};

export const createDemandResponse = async (input: {
  contentId: string;
  responderId: string;
  responderName?: string;
  proposedPrice?: number;
  quantityOffered?: number;
  deliveryDays?: number;
  message?: string;
}): Promise<DemandResponseRecord> => {
  const content = await findCanonicalContentById(input.contentId);
  if (content && ['fulfilled', 'completed', 'expired', 'cancelled', 'archived', 'deleted'].includes(content.lifecycleStatus)) {
    throw new Error(`Cannot submit proposal: demand is already ${content.lifecycleStatus} (closed or fulfilled).`);
  }
  const now = new Date().toISOString();
  const resp: DemandResponseRecord = {
    id: crypto.randomUUID(),
    contentId: input.contentId,
    responderProfileId: null,
    responderUid: input.responderId,
    responderName: input.responderName || 'Verified Supplier',
    proposedPriceBdt: input.proposedPrice ?? null,
    message: input.message || '',
    deliveryEta: input.deliveryDays ? `${input.deliveryDays} days` : null,
    taggedProductId: null,
    status: 'submitted',
    createdAt: now,
    updatedAt: now,
  };
  return addDemandResponseRecord(resp);
};

export const listDemandResponses = listDemandResponsesForContent;
