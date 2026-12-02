import { apiRequest } from '@/shared/services/apiClient';
import { normalizeFeedPost } from '@/features/social/services/socialFeedApiClient';
import type { SocialPost } from '@/types';
import type {
  AiComposerAction,
  ContentCategory,
  ContentLifecycleStatus,
  ContentTypeDefinition,
  ContentTypeId,
  DistributionSurface,
  VisibilityScope,
} from '@paikarmart/shared';

export interface CreateUniversalContentPayload {
  contentType: ContentTypeId;
  mode?: 'publish' | 'draft' | 'schedule';
  title?: string;
  summary?: string;
  body?: string;
  content?: string;
  structuredPayload?: Record<string, unknown>;
  visibility?: VisibilityScope;
  businessId?: string | null;
  scheduledAt?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  mediaUrls?: string[];
  mediaUrl?: string;
  externalUrl?: string | null;
  taggedProductId?: string | null;
  taggedProduct?: Record<string, unknown> | null;
  surfaces?: DistributionSurface[];
  citizenCategory?: string;
  aiAssisted?: boolean;
  aiMetadata?: Record<string, unknown>;
}

export interface ComposerAiStatusResponse {
  success: boolean;
  portalId: string;
  portalAllowed: boolean;
  preferredProvider: string;
  hasUsableAiProvider: boolean;
  hasPlatformGemini: boolean;
  connectedProviders: Array<{
    id: string;
    providerId: string;
    connectionName: string;
    scope: string;
    keyHint: string;
    testStatus: string;
  }>;
  usage: {
    totalTokens: number;
    dailyLimit: number;
    quotaExceeded: boolean;
  };
}

export interface ComposerAiSuggestion {
  title?: string;
  summary?: string;
  body?: string;
  suggestedContentType?: ContentTypeId;
  tags?: string[];
  missingFields?: string[];
  completenessScore?: number;
  notes?: string;
}

export interface ComposerAiResponse {
  success: boolean;
  action: AiComposerAction;
  suggestion: ComposerAiSuggestion;
  aiMetadata?: Record<string, unknown>;
  portalDisabled?: boolean;
  quotaExceeded?: boolean;
  missingProviderKey?: boolean;
  requiresConsent?: boolean;
  error?: string;
}

export interface YouTubeValidationResponse {
  valid: boolean;
  videoId?: string;
  canonicalUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  isShort?: boolean;
  error?: string;
}

export interface YouTubePreviewResponse extends YouTubeValidationResponse {
  title?: string;
  authorName?: string;
  authorUrl?: string;
  oEmbedResolved?: boolean;
  verifiedPurchase?: boolean;
}

export interface DemandProposalInput {
  proposedPriceBdt?: number;
  message: string;
  deliveryEta?: string;
  taggedProductId?: string;
  responderName?: string;
  responderAvatar?: string;
}

export interface DemandResponseItem {
  id: string;
  contentId: string;
  responderUid: string;
  responderName: string;
  responderAvatar?: string | null;
  proposedPriceBdt?: number | null;
  message: string;
  deliveryEta?: string | null;
  taggedProductId?: string | null;
  status: 'submitted' | 'shortlisted' | 'accepted' | 'rejected' | 'withdrawn';
  createdAt: string;
  updatedAt: string;
}

// 1. Content Types Registry
export async function fetchContentTypesApi(category?: ContentCategory): Promise<{
  categories: Array<{ id: ContentCategory; labelEn: string; labelBn: string }>;
  contentTypes: ContentTypeDefinition[];
}> {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  const res = await apiRequest<{
    success: boolean;
    categories: Array<{ id: ContentCategory; labelEn: string; labelBn: string }>;
    contentTypes: ContentTypeDefinition[];
  }>(`/api/content-types${query}`);
  return {
    categories: res.categories || [],
    contentTypes: res.contentTypes || [],
  };
}

// 2. Create Universal Content (Publish, Draft, Schedule)
export async function createUniversalContentApi(
  payload: CreateUniversalContentPayload
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>('/api/content', {
    method: 'POST',
    requireAuth: true,
    json: true,
    body: JSON.stringify(payload),
  });
  return normalizeFeedPost(res.content);
}

export async function saveUniversalContentDraftApi(
  payload: CreateUniversalContentPayload
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>('/api/content/draft', {
    method: 'POST',
    requireAuth: true,
    json: true,
    body: JSON.stringify({ ...payload, mode: 'draft' }),
  });
  return normalizeFeedPost(res.content);
}

export async function scheduleUniversalContentApi(
  payload: CreateUniversalContentPayload,
  scheduledAt: string
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>('/api/content', {
    method: 'POST',
    requireAuth: true,
    json: true,
    body: JSON.stringify({ ...payload, mode: 'schedule', scheduledAt }),
  });
  return normalizeFeedPost(res.content);
}

export async function saveUniversalDraftApi(
  payload: CreateUniversalContentPayload
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>('/api/content/draft', {
    method: 'POST',
    requireAuth: true,
    json: true,
    body: JSON.stringify({ ...payload, mode: 'draft' }),
  });
  return normalizeFeedPost(res.content);
}

// 3. Edit Content
export async function updateUniversalContentApi(
  contentId: string,
  patch: Partial<CreateUniversalContentPayload>
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>(
    `/api/content/${encodeURIComponent(contentId)}`,
    {
      method: 'PATCH',
      requireAuth: true,
      json: true,
      body: JSON.stringify(patch),
    }
  );
  return normalizeFeedPost(res.content);
}

// 4. Lifecycle Actions (Publish draft, Schedule, Archive, Soft Delete, Change Status)
export async function publishContentNowApi(contentId: string): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>(
    `/api/content/${encodeURIComponent(contentId)}/publish`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify({}),
    }
  );
  return normalizeFeedPost(res.content);
}

export async function scheduleContentApi(
  contentId: string,
  scheduledAt: string
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>(
    `/api/content/${encodeURIComponent(contentId)}/schedule`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify({ scheduledAt }),
    }
  );
  return normalizeFeedPost(res.content);
}

export async function updateContentLifecycleStatusApi(
  contentId: string,
  status: ContentLifecycleStatus,
  reason?: string
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>(
    `/api/content/${encodeURIComponent(contentId)}/lifecycle`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify({ status, reason }),
    }
  );
  return normalizeFeedPost(res.content);
}

export async function archiveContentApi(contentId: string): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: unknown }>(
    `/api/content/${encodeURIComponent(contentId)}/archive`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify({}),
    }
  );
  return normalizeFeedPost(res.content);
}

export async function deleteContentApi(contentId: string): Promise<boolean> {
  const res = await apiRequest<{ success: boolean }>(
    `/api/content/${encodeURIComponent(contentId)}`,
    {
      method: 'DELETE',
      requireAuth: true,
    }
  );
  return Boolean(res.success);
}

// 5. Query user drafts / scheduled content
export async function fetchMyContentApi(status?: ContentLifecycleStatus): Promise<SocialPost[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const res = await apiRequest<{ success: boolean; items: unknown[] }>(
    `/api/content/mine${query}`,
    {
      requireAuth: true,
    }
  );
  return (res.items || []).map((item, idx) => normalizeFeedPost(item, idx));
}

// 6. Media Upload to /api/storage/upload/image
export async function uploadComposerMediaFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = async () => {
      try {
        const base64Data = String(reader.result || '');
        const res = await apiRequest<{ success: boolean; file?: { url: string; publicUrl?: string } }>(
          '/api/storage/upload/image',
          {
            method: 'POST',
            requireAuth: true,
            json: true,
            body: JSON.stringify({
              fileName: file.name,
              contentType: file.type || 'image/jpeg',
              dataBase64: base64Data,
              purpose: 'images',
            }),
          }
        );
        const resolvedUrl = res.file?.url || res.file?.publicUrl;
        if (!resolvedUrl) {
          throw new Error('Upload succeeded but no public URL was returned.');
        }
        resolve(resolvedUrl);
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsDataURL(file);
  });
}

// 7. YouTube Validate & Preview
export async function validateYouTubeUrlApi(url: string): Promise<YouTubeValidationResponse> {
  return await apiRequest<YouTubeValidationResponse>('/api/youtube/validate', {
    method: 'POST',
    json: true,
    body: JSON.stringify({ url }),
  });
}

export async function previewYouTubeUrlApi(
  url: string,
  taggedProductId?: string
): Promise<YouTubePreviewResponse> {
  const res = await apiRequest<{ success: boolean; preview: YouTubePreviewResponse }>(
    '/api/youtube/preview',
    {
      method: 'POST',
      json: true,
      body: JSON.stringify({ url, taggedProductId }),
    }
  );
  return res.preview;
}

// 8. Composer AI Assistance
export async function getComposerAiStatusApi(): Promise<ComposerAiStatusResponse> {
  return await apiRequest<ComposerAiStatusResponse>('/api/composer-ai/status', {
    requireAuth: true,
  });
}

export async function callComposerAiActionApi(params: {
  action: AiComposerAction;
  contentType: ContentTypeId;
  visibility?: VisibilityScope;
  title?: string;
  body?: string;
  prompt?: string;
  structuredPayload?: Record<string, unknown>;
  language?: 'bn' | 'en';
  providerId?: string;
  consentGranted?: boolean;
}): Promise<ComposerAiResponse> {
  return await apiRequest<ComposerAiResponse>('/api/composer-ai/generate', {
    method: 'POST',
    requireAuth: true,
    json: true,
    body: JSON.stringify(params),
  });
}

// 9. Demand Responses & Fulfillment
export async function submitDemandResponseApi(
  contentId: string,
  proposal: DemandProposalInput
): Promise<DemandResponseItem> {
  const res = await apiRequest<{ success: boolean; response: DemandResponseItem }>(
    `/api/demands/${encodeURIComponent(contentId)}/responses`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify(proposal),
    }
  );
  return res.response;
}

export async function fetchDemandResponsesApi(
  contentId: string
): Promise<DemandResponseItem[]> {
  const res = await apiRequest<{ success: boolean; responses: DemandResponseItem[] }>(
    `/api/demands/${encodeURIComponent(contentId)}/responses`,
    {
      requireAuth: true,
    }
  );
  return res.responses || [];
}

export async function updateDemandResponseStatusApi(params: {
  contentId: string;
  responseId: string;
  status: 'shortlisted' | 'accepted' | 'rejected';
  markFulfilled?: boolean;
}): Promise<DemandResponseItem> {
  const res = await apiRequest<{ success: boolean; response: DemandResponseItem }>(
    `/api/demands/${encodeURIComponent(params.contentId)}/responses/${encodeURIComponent(params.responseId)}/status`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify({ status: params.status, markFulfilled: params.markFulfilled }),
    }
  );
  return res.response;
}

export async function markDemandFulfilledApi(
  contentId: string,
  reason?: string
): Promise<SocialPost> {
  const res = await apiRequest<{ success: boolean; content: SocialPost }>(
    `/api/demands/${encodeURIComponent(contentId)}/complete`,
    {
      method: 'POST',
      requireAuth: true,
      json: true,
      body: JSON.stringify({ status: 'fulfilled', reason }),
    }
  );
  return res.content;
}

// 10. Analytics Events (PaikarMart view, embed play, external click)
export async function recordContentAnalyticsApi(params: {
  contentId: string;
  eventType: 'paikarmart_view' | 'youtube_embed_play' | 'youtube_external_click' | 'product_click' | 'demand_response' | 'offer_apply';
  surface?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await apiRequest(`/api/content/${encodeURIComponent(params.contentId)}/analytics`, {
      method: 'POST',
      json: true,
      body: JSON.stringify(params),
    });
  } catch {
    // Analytics telemetry should fail silently without interrupting UX
  }
}
