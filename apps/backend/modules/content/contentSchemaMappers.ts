/** Schema mappers strictly aligned to 20261202_universal_content_publishing.sql */
import type {
  CanonicalContentRecord,
  ContentDistributionRecord,
  ContentJobRecord,
  ContentOfferRecord,
  DemandResponseRecord,
} from './contentTypes.js';
import { isUuidString } from '../../services/dbService.js';

export function toContentsInsertRow(record: CanonicalContentRecord, profileId: string | null) {
  return {
    id: record.id,
    author_user_id: record.authorUid,
    author_profile_id: isUuidString(profileId) ? profileId : null,
    business_id: isUuidString(record.businessId) ? record.businessId : null,
    content_category: record.category,
    content_type: record.contentType,
    title: record.title || null,
    summary: record.summary || null,
    body: record.body,
    structured_payload: record.structuredPayload || {},
    visibility: record.visibility,
    lifecycle_status: record.lifecycleStatus,
    moderation_status: record.moderationStatus,
    ai_assisted: Boolean(record.aiAssisted),
    ai_metadata: record.aiMetadata || {},
    external_platform: record.externalPlatform || null,
    external_url: record.externalUrl || null,
    external_video_id: record.externalVideoId || null,
    external_metadata: record.externalMetadata || {},
    tagged_product_id: record.taggedProductId || null,
    social_post_id: isUuidString(record.legacySocialPostId) ? record.legacySocialPostId : null,
    location_label: (record as { locationLabel?: string | null }).locationLabel || null,
    scheduled_at: record.scheduledAt || null,
    published_at: record.publishedAt || null,
    starts_at: record.startsAt || null,
    expires_at: record.expiresAt || null,
    completed_at: record.completedAt || null,
    archived_at: record.archivedAt || null,
    deleted_at: record.deletedAt || null,
    views_count: record.viewsCount ?? 0,
    responses_count: record.responsesCount ?? 0,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

export function toContentsUpdateRow(record: CanonicalContentRecord) {
  return {
    author_user_id: record.authorUid,
    author_profile_id: isUuidString(record.authorProfileId) ? record.authorProfileId : null,
    business_id: isUuidString(record.businessId) ? record.businessId : null,
    content_category: record.category,
    title: record.title || null,
    summary: record.summary || null,
    body: record.body,
    structured_payload: record.structuredPayload || {},
    visibility: record.visibility,
    lifecycle_status: record.lifecycleStatus,
    moderation_status: record.moderationStatus,
    ai_assisted: Boolean(record.aiAssisted),
    ai_metadata: record.aiMetadata || {},
    external_platform: record.externalPlatform || null,
    external_url: record.externalUrl || null,
    external_video_id: record.externalVideoId || null,
    external_metadata: record.externalMetadata || {},
    tagged_product_id: record.taggedProductId || null,
    scheduled_at: record.scheduledAt || null,
    published_at: record.publishedAt || null,
    starts_at: record.startsAt || null,
    expires_at: record.expiresAt || null,
    completed_at: record.completedAt || null,
    archived_at: record.archivedAt || null,
    deleted_at: record.deletedAt || null,
    responses_count: record.responsesCount ?? 0,
    views_count: record.viewsCount ?? 0,
    updated_at: record.updatedAt,
  };
}

export function toContentMediaRows(record: CanonicalContentRecord) {
  return (record.mediaUrls || []).map((url, i) => ({
    content_id: record.id,
    media_kind: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? 'video' : 'image',
    media_url: url,
    sort_order: i,
    is_temporary: record.contentType === 'temporary_photo',
    expires_at: record.expiresAt || null,
  }));
}

export function toDistributionRows(
  contentId: string,
  distributions: Array<Pick<ContentDistributionRecord, 'surface' | 'status' | 'priorityScore'>>
) {
  return distributions.map((d) => ({
    content_id: contentId,
    surface_type: d.surface,
    distribution_status: d.status,
    priority_score: d.priorityScore,
    published_on_surface_at: d.status === 'active' ? new Date().toISOString() : null,
    removed_from_surface_at:
      d.status === 'expired' || d.status === 'archived' || d.status === 'suppressed'
        ? new Date().toISOString()
        : null,
  }));
}

export function toOfferUpsertRow(record: CanonicalContentRecord, offer: ContentOfferRecord, nowIso: string) {
  const startMs = Date.parse(offer.startsAt);
  const safeStartMs = Number.isNaN(startMs) ? Date.now() : startMs;
  const expMs = Date.parse(offer.expiresAt);
  const safeExpMs = !Number.isNaN(expMs) && expMs > safeStartMs ? expMs : safeStartMs + 72 * 60 * 60 * 1000;

  return {
    id: offer.id,
    content_id: record.id,
    business_id: isUuidString(record.businessId) ? record.businessId : null,
    owner_user_id: record.authorUid,
    promo_code: offer.promoCode || null,
    discount_type: offer.discountType,
    discount_value: offer.discountValue,
    min_spend_bdt: offer.minSpendBdt,
    max_discount_bdt: offer.maxDiscountBdt ?? null,
    target_product_ids:
      Array.isArray(offer.targetProductIds) && offer.targetProductIds.length > 0
        ? offer.targetProductIds
        : record.taggedProductId
          ? [record.taggedProductId]
          : [],
    starts_at: new Date(safeStartMs).toISOString(),
    expires_at: new Date(safeExpMs).toISOString(),
    offer_status: offer.offerStatus,
    updated_at: nowIso,
  };
}

export function toDemandResponseInsertRow(record: DemandResponseRecord) {
  return {
    id: record.id,
    content_id: record.contentId,
    responder_user_id: record.responderUid,
    responder_name: record.responderName,
    responder_business_id: isUuidString(record.responderBusinessId) ? record.responderBusinessId : null,
    offer_price_bdt: record.proposedPriceBdt ?? null,
    message: record.message,
    delivery_timeline: record.deliveryEta || null,
    status: record.status,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

export function mapDbDemandResponseRow(row: Record<string, any>): DemandResponseRecord {
  return {
    id: String(row.id),
    contentId: String(row.content_id),
    responderProfileId: null,
    responderUid: String(row.responder_user_id || row.responder_uid || ''),
    responderName: String(row.responder_name || 'Verified Supplier'),
    responderBusinessId: row.responder_business_id ? String(row.responder_business_id) : null,
    proposedPriceBdt:
      row.offer_price_bdt !== null && row.offer_price_bdt !== undefined
        ? Number(row.offer_price_bdt)
        : null,
    message: String(row.message || ''),
    deliveryEta: row.delivery_timeline ? String(row.delivery_timeline) : null,
    taggedProductId: null,
    status: (row.status || 'submitted') as DemandResponseRecord['status'],
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
  };
}

export function mapDbContentJobRow(row: Record<string, any>): ContentJobRecord {
  return {
    id: String(row.id),
    jobType: row.job_type as ContentJobRecord['jobType'],
    contentId: row.content_id ? String(row.content_id) : null,
    runAt: String(row.run_at || new Date().toISOString()),
    status: (row.status || 'pending') as ContentJobRecord['status'],
    attempts: Number(row.attempts ?? 0),
    idempotencyKey: String(row.idempotency_key),
    lastError: row.last_error ? String(row.last_error) : null,
    processedAt: row.executed_at ? String(row.executed_at) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function mapDbContentOfferRow(row: Record<string, any>): ContentOfferRecord {
  const targetProductIds = Array.isArray(row.target_product_ids)
    ? row.target_product_ids.map((id: unknown) => String(id)).filter(Boolean)
    : [];
  return {
    id: String(row.id),
    contentId: String(row.content_id),
    businessId: row.business_id ? String(row.business_id) : null,
    ownerUid: String(row.owner_user_id || ''),
    promoCode: row.promo_code ? String(row.promo_code) : null,
    discountType: (row.discount_type || 'percent') as ContentOfferRecord['discountType'],
    discountValue: Number(row.discount_value ?? 0),
    minSpendBdt: Number(row.min_spend_bdt ?? 0),
    maxDiscountBdt:
      row.max_discount_bdt !== null && row.max_discount_bdt !== undefined
        ? Number(row.max_discount_bdt)
        : null,
    targetProductId: targetProductIds[0] || null,
    targetProductIds,
    startsAt: String(row.starts_at),
    expiresAt: String(row.expires_at),
    offerStatus: (row.offer_status || 'active') as ContentOfferRecord['offerStatus'],
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function normalizeAnalyticsEventType(
  raw: string
): 'paikarmart_view' | 'youtube_embed_play' | 'youtube_external_click' | 'product_tag_click' | 'demand_response_submit' | 'offer_redeem_check' {
  switch (raw) {
    case 'youtube_embed_play':
    case 'youtube_external_click':
    case 'product_tag_click':
    case 'demand_response_submit':
    case 'offer_redeem_check':
    case 'paikarmart_view':
      return raw;
    case 'product_click':
      return 'product_tag_click';
    case 'demand_response':
      return 'demand_response_submit';
    case 'offer_apply':
      return 'offer_redeem_check';
    default:
      return 'paikarmart_view';
  }
}
