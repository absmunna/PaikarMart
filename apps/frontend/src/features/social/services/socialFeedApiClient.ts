import { API_BASE, apiRequest } from '@/shared/services/apiClient';
import type { CitizenPostCategory, PostType, SocialPost, TaggedProduct } from '@/types';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type FeedSource = 'supabase' | 'api' | 'fallback';

export interface SocialFeedResult {
  posts: SocialPost[];
  source: FeedSource;
}

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80';

function mapPostType(raw?: string | null): PostType {
  switch (String(raw || '').toLowerCase()) {
    case 'demand':
    case 'demand_post':
      return 'demand';
    case 'story':
      return 'story';
    case 'offer_promo':
      return 'offer_promo';
    case 'sale':
      return 'sale';
    default:
      return 'regular';
  }
}

function formatRelativeTimestamp(rawDate?: string): string {
  if (!rawDate) return 'Just now';
  const parsed = Date.parse(rawDate);
  if (Number.isNaN(parsed)) return rawDate;

  const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(parsed).toLocaleDateString();
}

export function normalizeFeedPost(raw: any, index = 0): SocialPost {
  const joinedAuthor = Array.isArray(raw?.profiles) ? raw.profiles[0] : raw?.profiles || raw?.author;
  const joinedProduct = Array.isArray(raw?.products) ? raw.products[0] : raw?.products || raw?.tagged_product;
  const joinedStore = joinedProduct
    ? Array.isArray(joinedProduct.stores)
      ? joinedProduct.stores[0]
      : joinedProduct.stores || joinedProduct.store
    : null;

  const authorName =
    raw?.authorName ||
    raw?.author_name ||
    joinedAuthor?.name ||
    joinedAuthor?.full_name ||
    'PaikarMart Member';
  const rawReactions = raw?.reactionsCount;
  const createdAt = raw?.createdAt || raw?.created_at || undefined;
  const expiresAt = raw?.expiresAt || raw?.expires_at || undefined;

  const taggedProduct: TaggedProduct | undefined = raw?.taggedProduct
    ? raw.taggedProduct
    : joinedProduct
      ? {
          id: String(joinedProduct.id),
          title: String(joinedProduct.title || 'Featured Product'),
          price: Number(joinedProduct.price ?? 0),
          image: String(joinedProduct.image_url || DEFAULT_AVATAR),
          category: String(joinedProduct.category || 'retail'),
          storeName: String(joinedStore?.store_name || 'PaikarMart Store'),
          storeHandle: joinedStore?.handle ? String(joinedStore.handle) : undefined,
          type: (joinedProduct.type || 'retail') as TaggedProduct['type'],
        }
      : undefined;

  const safetyStatus = raw?.aiRiskAssessment || raw?.ai_safety_status;

  return {
    id: String(raw?.id || `post_feed_${Date.now()}_${index}`),
    ...(raw?.contentId ? { contentId: String(raw.contentId) } : {}),
    authorId: String(raw?.authorId || joinedAuthor?.auth_uid || raw?.author_id || 'paikarmart_member'),
    authorName: String(authorName),
    authorHandle:
      raw?.authorHandle ||
      raw?.author_handle ||
      joinedAuthor?.handle ||
      undefined,
    authorAvatar: String(
      raw?.authorAvatar ||
        raw?.author_avatar ||
        joinedAuthor?.avatar_url ||
        DEFAULT_AVATAR
    ),
    authorVerified:
      typeof raw?.authorVerified === 'boolean'
        ? raw.authorVerified
        : Boolean(joinedAuthor?.is_verified),
    timestamp: raw?.timestamp
      ? String(raw.timestamp)
      : formatRelativeTimestamp(createdAt),
    createdAt: createdAt ? String(createdAt) : undefined,
    startsAt: raw?.startsAt || raw?.starts_at || undefined,
    scheduledAt: raw?.scheduledAt || raw?.scheduled_at || undefined,
    expiresAt: expiresAt ? String(expiresAt) : undefined,
    title: raw?.title ? String(raw.title) : undefined,
    summary: raw?.summary ? String(raw.summary) : undefined,
    content: String(raw?.content || raw?.body || ''),
    mediaUrl: raw?.mediaUrl || raw?.media_url || (Array.isArray(raw?.mediaUrls) ? raw.mediaUrls[0] : undefined),
    mediaUrls: Array.isArray(raw?.mediaUrls) ? raw.mediaUrls : undefined,
    postType: mapPostType(raw?.postType || raw?.post_type),
    contentType: raw?.contentType || raw?.content_type || undefined,
    contentCategory: raw?.contentCategory || raw?.content_category || raw?.category || undefined,
    lifecycleStatus: raw?.lifecycleStatus || raw?.lifecycle_status || undefined,
    visibility: raw?.visibility || undefined,
    businessId: raw?.businessId || raw?.business_id || undefined,
    structuredPayload: raw?.structuredPayload || raw?.structured_payload || undefined,
    externalPlatform: raw?.externalPlatform || raw?.external_platform || undefined,
    externalUrl: raw?.externalUrl || raw?.external_url || undefined,
    externalVideoId: raw?.externalVideoId || raw?.external_video_id || undefined,
    externalMetadata: raw?.externalMetadata || raw?.external_metadata || undefined,
    aiAssisted: typeof raw?.aiAssisted === 'boolean' ? raw.aiAssisted : undefined,
    aiMetadata: raw?.aiMetadata || raw?.ai_metadata || undefined,
    verifiedPurchase: typeof raw?.verifiedPurchase === 'boolean' ? raw.verifiedPurchase : undefined,
    responsesCount: typeof raw?.responsesCount === 'number' ? raw.responsesCount : undefined,
    surfaces: Array.isArray(raw?.surfaces) ? raw.surfaces : undefined,
    citizenCategory: (raw?.citizenCategory || raw?.citizen_category || 'general') as CitizenPostCategory,
    aiSafetyVerified:
      typeof raw?.aiSafetyVerified === 'boolean'
        ? raw.aiSafetyVerified
        : String(safetyStatus || 'safe') !== 'high_risk_flagged',
    aiRiskAssessment:
      safetyStatus === 'high_risk_flagged' || safetyStatus === 'low_risk' ? safetyStatus : 'safe',
    taggedProduct,
    reactionsCount: {
      like: Number(rawReactions?.like ?? raw?.likes_count ?? 0),
      love: Number(rawReactions?.love ?? 0),
      care: Number(rawReactions?.care ?? 0),
    },
    userReaction: raw?.userReaction,
    comments: Array.isArray(raw?.comments) ? raw.comments : [],
    sharesCount: Number(raw?.sharesCount ?? raw?.shares_count ?? 0),
    isSponsored: Boolean(raw?.isSponsored ?? raw?.is_sponsored),
    adNetwork: raw?.adNetwork || raw?.ad_network || undefined,
  };
}

export async function fetchSocialFeedResult(
  signal?: AbortSignal
): Promise<SocialFeedResult> {
  try {
    const response = await fetch(`${API_BASE}/api/feed`, {
      headers: { Accept: 'application/json' },
      signal,
    });
    if (response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        posts?: any[];
      };
      if (Array.isArray(payload.posts) && payload.posts.length > 0) {
        return {
          posts: payload.posts.map((row, idx) => normalizeFeedPost(row, idx)),
          source: 'api',
        };
      }
    }
  } catch (error) {
    if ((error as DOMException)?.name === 'AbortError') {
      return { posts: [], source: 'fallback' };
    }
  }

  // Direct Supabase fallback when frontend has public anon keys configured
  if (isSupabaseConfigured() && !signal?.aborted) {
    try {
      const { data, error } = await supabase
        .from('social_posts')
        .select('*, products:tagged_product_id(id, title, price, image_url, category, type)')
        .order('created_at', { ascending: false })
        .limit(30);
      if (!error && Array.isArray(data) && data.length > 0) {
        return {
          posts: data.map((row, idx) => normalizeFeedPost(row, idx)),
          source: 'supabase',
        };
      }
    } catch {
      // Fall through to cached/initial posts
    }
  }

  return { posts: [], source: 'fallback' };
}

export interface CreateSocialPostPayload {
  title?: string;
  summary?: string;
  content: string;
  authorName?: string;
  authorHandle?: string;
  authorAvatar?: string;
  mediaUrl?: string;
  postType?: PostType;
  citizenCategory?: CitizenPostCategory;
  aiSafetyVerified?: boolean;
  aiRiskAssessment?: 'safe' | 'low_risk' | 'high_risk_flagged';
  taggedProduct?: TaggedProduct;
  taggedProductId?: string;
}

export async function createSocialPostApi(
  payload: CreateSocialPostPayload
): Promise<SocialPost | null> {
  try {
    const res = await apiRequest<{ success: boolean; post?: any }>('/api/feed/post', {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify(payload),
    });
    if (res?.post) {
      return normalizeFeedPost(res.post);
    }
  } catch {
    // Graceful fallback handled by caller
  }
  return null;
}

export async function reactToSocialPostApi(
  postId: string,
  delta: number
): Promise<{ likesCount?: number } | null> {
  try {
    return await apiRequest<{ success: boolean; likesCount?: number }>(
      `/api/feed/${encodeURIComponent(postId)}/react`,
      {
        method: 'POST',
        requireAuth: true,
        json: true,
        body: JSON.stringify({ delta }),
      }
    );
  } catch {
    return null;
  }
}

export async function shareSocialPostApi(
  postId: string
): Promise<{ sharesCount?: number } | null> {
  try {
    return await apiRequest<{ success: boolean; sharesCount?: number }>(
      `/api/feed/${encodeURIComponent(postId)}/share`,
      {
        method: 'POST',
        json: true,
        body: JSON.stringify({}),
      }
    );
  } catch {
    return null;
  }
}
