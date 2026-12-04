import type {
  ContentCategory,
  ContentLifecycleStatus,
  ContentModerationStatus,
  ContentTypeId,
  DistributionSurface,
  ExternalPlatform,
  VisibilityScope,
} from '../../../../packages/shared/src/contentPublishing.js';

export interface CanonicalContentRecord {
  id: string;
  authorProfileId?: string | null;
  authorUid: string;
  authorName: string;
  authorHandle?: string | null;
  authorAvatar?: string | null;
  authorVerified: boolean;
  businessId?: string | null;
  contentType: ContentTypeId;
  category: ContentCategory;
  title?: string | null;
  summary?: string | null;
  body: string;
  structuredPayload: Record<string, unknown>;
  mediaUrls: string[];
  visibility: VisibilityScope;
  lifecycleStatus: ContentLifecycleStatus;
  moderationStatus: ContentModerationStatus;
  aiAssisted: boolean;
  aiMetadata: Record<string, unknown>;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  completedAt?: string | null;
  archivedAt?: string | null;
  deletedAt?: string | null;
  externalPlatform?: ExternalPlatform | null;
  externalUrl?: string | null;
  externalVideoId?: string | null;
  externalMetadata: Record<string, unknown>;
  taggedProductId?: string | null;
  taggedProduct?: Record<string, unknown> | null;
  citizenCategory?: string | null;
  legacySocialPostId?: string | null;
  verifiedPurchase: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  responsesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContentMediaRecord {
  id: string;
  contentId?: string | null;
  ownerUid: string;
  fileAssetId?: string | null;
  mediaKind: 'image' | 'video' | 'document' | 'thumbnail';
  url: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  sortOrder: number;
  isTemporary?: boolean;
  expiresAt?: string | null;
  isOrphaned: boolean;
  createdAt: string;
}

export interface ContentDistributionRecord {
  id: string;
  contentId: string;
  surface: DistributionSurface;
  status: 'active' | 'scheduled' | 'suppressed' | 'expired' | 'archived';
  priorityScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContentActivityLogRecord {
  id: string;
  contentId: string;
  actorUid?: string | null;
  action: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  reason?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DemandResponseRecord {
  id: string;
  contentId: string;
  responderProfileId?: string | null;
  responderUid: string;
  responderName: string;
  responderAvatar?: string | null;
  responderBusinessId?: string | null;
  proposedPriceBdt?: number | null;
  message: string;
  deliveryEta?: string | null;
  taggedProductId?: string | null;
  status: 'submitted' | 'shortlisted' | 'accepted' | 'rejected' | 'withdrawn';
  createdAt: string;
  updatedAt: string;
}

export interface ContentOfferRecord {
  id: string;
  contentId: string;
  businessId?: string | null;
  ownerUid: string;
  promoCode?: string | null;
  discountType: 'percent' | 'flat' | 'free_shipping' | 'bundle';
  discountValue: number;
  minSpendBdt: number;
  maxDiscountBdt?: number | null;
  targetProductId?: string | null;
  targetProductIds?: string[];
  startsAt: string;
  expiresAt: string;
  offerStatus: 'scheduled' | 'upcoming' | 'active' | 'paused' | 'expired' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface ContentJobRecord {
  id: string;
  jobType:
    | 'publish_scheduled'
    | 'expire_temporary'
    | 'activate_offer'
    | 'expire_offer'
    | 'expire_demand'
    | 'auto_archive'
    | 'cleanup_orphaned_media';
  contentId?: string | null;
  runAt: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  attempts: number;
  idempotencyKey: string;
  lastError?: string | null;
  processedAt?: string | null;
  createdAt: string;
}

export interface ContentAnalyticsEventRecord {
  id: string;
  contentId: string;
  viewerUid?: string | null;
  surface: string;
  eventType:
    | 'paikarmart_view'
    | 'youtube_embed_play'
    | 'youtube_external_click'
    | 'product_tag_click'
    | 'demand_response_submit'
    | 'offer_redeem_check';
  metadata: Record<string, unknown>;
  createdAt: string;
}
