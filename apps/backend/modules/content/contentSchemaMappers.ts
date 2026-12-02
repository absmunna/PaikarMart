/** Schema mappers aligned to 20261202_universal_content_publishing.sql */
import type { CanonicalContentRecord } from './contentTypes.js';
import { isUuidString } from '../../services/dbService.js';

export function toContentsInsertRow(record: CanonicalContentRecord, profileId: string | null) {
  return {
    id: record.id,
    author_user_id: record.authorUid,
    author_profile_id: profileId,
    business_id: isUuidString(record.businessId) ? record.businessId : null,
    content_category: record.category,
    content_type: record.contentType,
    title: record.title || null,
    summary: record.summary || null,
    body: record.body,
    structured_payload: record.structuredPayload,
    visibility: record.visibility,
    lifecycle_status: record.lifecycleStatus,
    moderation_status: record.moderationStatus,
    ai_assisted: record.aiAssisted,
    ai_metadata: record.aiMetadata,
    external_platform: record.externalPlatform || null,
    external_url: record.externalUrl || null,
    external_video_id: record.externalVideoId || null,
    external_metadata: record.externalMetadata || {},
    tagged_product_id: record.taggedProductId || null,
    social_post_id: isUuidString(record.legacySocialPostId) ? record.legacySocialPostId : null,
    location_label: (record as any).locationLabel || null,
    scheduled_at: record.scheduledAt || null,
    published_at: record.publishedAt || null,
    starts_at: record.startsAt || null,
    expires_at: record.expiresAt || null,
    completed_at: record.completedAt || null,
    archived_at: record.archivedAt || null,
    deleted_at: record.deletedAt || null,
    views_count: record.viewsCount ?? 0,
    responses_count: record.responsesCount ?? 0,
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
  distributions: Array<{ surface: string; status: string; priorityScore: number }>
) {
  return distributions.map((d) => ({
    content_id: contentId,
    surface_type: d.surface,
    distribution_status: d.status,
    priority_score: d.priorityScore,
  }));
}

export function toOfferUpsertRow(record: CanonicalContentRecord, offer: any, nowIso: string) {
  return {
    id: offer.id,
    content_id: record.id,
    business_id: isUuidString(record.businessId) ? record.businessId : null,
    owner_user_id: record.authorUid,
    promo_code: offer.promoCode,
    discount_type: offer.discountType,
    discount_value: offer.discountValue,
    min_spend_bdt: offer.minSpendBdt,
    max_discount_bdt: offer.maxDiscountBdt,
    target_product_ids: isUuidString(record.taggedProductId) ? [record.taggedProductId] : [],
    starts_at: offer.startsAt,
    expires_at: offer.expiresAt,
    offer_status: offer.offerStatus,
    updated_at: nowIso,
  };
}
