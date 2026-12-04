import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import {
  isValidLifecycleStatus,
  resolveEligibleSurfacesForContent,
  validateUniversalContentInput,
  type ContentLifecycleStatus,
  type DistributionSurface,
  type VisibilityScope,
} from '../../../../packages/shared/src/contentPublishing.js';
import { optionalFirebaseAuth, requireFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { insertStoredPost, isUuidString } from '../../services/dbService.js';
import { isSafeMediaUrl } from '../../services/storageService.js';
import {
  appendActivityLog,
  findCanonicalContentById,
  getAnalyticsSummaryForContentAsync,
  insertCanonicalContent,
  listActivityLogsForContent,
  listAllCanonicalContentsFromStore,
  recordContentAnalyticsEvent,
  toSocialFeedPostProjection,
  updateCanonicalContentRecord,
  verifyUserPurchasedProduct,
} from './contentRepository.js';
import type { CanonicalContentRecord } from './contentTypes.js';
import {
  computeInitialLifecycleTiming,
  transitionContentLifecycle,
} from '../content-lifecycle/lifecycleService.js';
import {
  hasAllPermissionsForContentType,
  isContentOwnerOrModerator,
  isContentVisibleToViewer,
  verifyBusinessContextAccess,
} from '../content-permissions/permissionService.js';
import { fetchYouTubeOEmbedPreview } from '../youtube/youtubeService.js';
import { asyncRoute } from '../../utils/asyncRoute.js';

export const contentRouter = Router();

const VALID_VISIBILITIES = new Set<VisibilityScope>([
  'public',
  'followers',
  'private',
  'business_only',
  'unlisted',
]);

function normalizeVisibility(raw: unknown): VisibilityScope {
  const val = String(raw || 'public').trim().toLowerCase() as VisibilityScope;
  return VALID_VISIBILITIES.has(val) ? val : 'public';
}

function normalizeMediaUrls(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const safe: string[] = [];
  for (const item of raw) {
    const cleaned = isSafeMediaUrl(item);
    if (cleaned) safe.push(cleaned);
  }
  return safe.slice(0, 12);
}

function normalizeSurfaces(raw: unknown): DistributionSurface[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const valid = new Set<DistributionSurface>([
    'social_feed',
    'profile_timeline',
    'marketplace',
    'services_hub',
    'demand_board',
    'offers_hub',
    'creator_hub',
    'explore_feed',
  ]);
  const out = raw
    .map((s) => String(s || '').trim() as DistributionSurface)
    .filter((s) => valid.has(s));
  return out.length > 0 ? Array.from(new Set(out)) : undefined;
}

// GET /api/content/feed
contentRouter.get('/feed', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const nowMs = Date.now();
  const contentTypeFilter = String(req.query?.contentType || '').trim().toLowerCase();
  const categoryFilter = String(req.query?.category || '').trim().toLowerCase();
  const surfaceFilter = String(req.query?.surface || 'social_feed').trim().toLowerCase() as DistributionSurface;
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit || 30)));

  const all = await listAllCanonicalContentsFromStore();
  const visible = all
    .filter((item) => {
      if (!isContentVisibleToViewer(item, res.locals.auth, nowMs)) return false;
      const eligible = resolveEligibleSurfacesForContent({
        contentType: item.contentType,
        visibility: item.visibility,
        lifecycleStatus: item.lifecycleStatus,
        moderationStatus: item.moderationStatus,
        expiresAt: item.expiresAt,
        nowMs,
      });
      if (surfaceFilter && !eligible.includes(surfaceFilter)) return false;
      if (contentTypeFilter && item.contentType !== contentTypeFilter) return false;
      if (categoryFilter && item.category !== categoryFilter) return false;
      return true;
    })
    .slice(0, limit);

  res.json({
    success: true,
    items: visible.map(toSocialFeedPostProjection),
  });
}));

// GET /api/content/surface/:surface
contentRouter.get('/surface/:surface', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const nowMs = Date.now();
  const surface = String(req.params.surface || '').trim().toLowerCase() as DistributionSurface;
  const all = await listAllCanonicalContentsFromStore();
  const visible = all.filter((item) => {
    if (!isContentVisibleToViewer(item, res.locals.auth, nowMs)) return false;
    const eligible = resolveEligibleSurfacesForContent({
      contentType: item.contentType,
      visibility: item.visibility,
      lifecycleStatus: item.lifecycleStatus,
      moderationStatus: item.moderationStatus,
      expiresAt: item.expiresAt,
      nowMs,
    });
    return eligible.includes(surface);
  });

  res.json({
    success: true,
    surface,
    items: visible.map(toSocialFeedPostProjection),
  });
}));

// GET /api/content/mine
contentRouter.get('/mine', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const statusFilter = String(req.query?.status || '').trim().toLowerCase();
  const all = await listAllCanonicalContentsFromStore();
  const mine = all.filter((item) => {
    if (item.authorUid !== auth.uid) return false;
    if (item.lifecycleStatus === 'deleted') return false;
    if (statusFilter && item.lifecycleStatus !== statusFilter) return false;
    return true;
  });

  res.json({
    success: true,
    items: mine.map(toSocialFeedPostProjection),
  });
}));

// GET /api/content/user/:userId
contentRouter.get('/user/:userId', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const targetUserId = String(req.params.userId || '').trim();
  const nowMs = Date.now();
  const all = await listAllCanonicalContentsFromStore();

  const items = all.filter((item) => {
    if (item.authorUid !== targetUserId) return false;
    return isContentVisibleToViewer(item, res.locals.auth, nowMs);
  });

  res.json({
    success: true,
    items: items.map(toSocialFeedPostProjection),
  });
}));

// GET /api/content/:id
contentRouter.get('/:id', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  const item = await findCanonicalContentById(id);

  if (!item || item.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }

  if (!isContentVisibleToViewer(item, res.locals.auth)) {
    res.status(403).json({ success: false, error: 'You do not have permission to view this content.' });
    return;
  }

  res.json({
    success: true,
    content: toSocialFeedPostProjection(item),
    activityLogs: isContentOwnerOrModerator(item.authorUid, res.locals.auth)
      ? await listActivityLogsForContent(item.id)
      : undefined,
  });
}));

async function handleCreateContent(
  req: Request,
  res: Response,
  forcedMode?: 'publish' | 'draft' | 'schedule'
) {
  const auth = res.locals.auth;
  const mode = forcedMode || (req.body?.mode === 'draft' ? 'draft' : req.body?.mode === 'schedule' ? 'schedule' : 'publish');
  const contentType = String(req.body?.contentType || 'text_post').trim();
  const visibility = normalizeVisibility(req.body?.visibility);
  const businessId = typeof req.body?.businessId === 'string' && req.body.businessId.trim() ? req.body.businessId.trim() : null;
  const mediaUrls = normalizeMediaUrls(req.body?.mediaUrls);
  const singleMedia = isSafeMediaUrl(req.body?.mediaUrl);
  if (singleMedia && !mediaUrls.includes(singleMedia)) {
    mediaUrls.unshift(singleMedia);
  }

  const structuredPayload =
    req.body?.structuredPayload && typeof req.body.structuredPayload === 'object'
      ? (req.body.structuredPayload as Record<string, unknown>)
      : {};

  const validation = validateUniversalContentInput({
    contentType,
    title: req.body?.title,
    summary: req.body?.summary,
    body: req.body?.body ?? req.body?.content,
    structuredPayload,
    visibility,
    mode,
    scheduledAt: req.body?.scheduledAt,
    startsAt: req.body?.startsAt,
    expiresAt: req.body?.expiresAt,
    mediaUrls,
    externalUrl: req.body?.externalUrl,
    taggedProductId: req.body?.taggedProductId ?? req.body?.taggedProduct?.id,
    businessId,
  });

  if (!validation.valid) {
    res.status(400).json({
      success: false,
      error: validation.errors[0],
      errors: validation.errors,
    });
    return;
  }

  const def = validation.normalizedType;
  if (!hasAllPermissionsForContentType(auth, def)) {
    res.status(403).json({
      success: false,
      error: 'You do not have permission to create this content type.',
    });
    return;
  }

  const bizCheck = await verifyBusinessContextAccess(auth, businessId);
  if (!bizCheck.allowed) {
    res.status(403).json({
      success: false,
      error: bizCheck.reason || 'Forbidden business publishing context.',
    });
    return;
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const timing = computeInitialLifecycleTiming({
    def,
    mode,
    scheduledAt: req.body?.scheduledAt,
    startsAt: req.body?.startsAt,
    expiresAt: req.body?.expiresAt,
    nowMs,
  });

  // External YouTube enrichment & validation
  let externalPlatform: CanonicalContentRecord['externalPlatform'] = null;
  let externalUrl: string | null = null;
  let externalVideoId: string | null = null;
  let externalMetadata: Record<string, unknown> = {};

  if (req.body?.externalUrl) {
    const ytPreview = await fetchYouTubeOEmbedPreview(req.body.externalUrl);
    if (!ytPreview.valid || !ytPreview.videoId) {
      res.status(400).json({
        success: false,
        error: ytPreview.error || 'Only valid official youtube.com or youtu.be URLs are permitted.',
      });
      return;
    }
    externalPlatform = 'youtube';
    externalUrl = ytPreview.canonicalUrl || String(req.body.externalUrl);
    externalVideoId = ytPreview.videoId;
    externalMetadata = {
      videoId: ytPreview.videoId,
      canonicalUrl: ytPreview.canonicalUrl,
      embedUrl: ytPreview.embedUrl,
      thumbnailUrl: ytPreview.thumbnailUrl,
      title: ytPreview.title,
      authorName: ytPreview.authorName,
      authorUrl: ytPreview.authorUrl,
      isShort: ytPreview.isShort,
    };
  }

  const taggedProductId =
    typeof req.body?.taggedProductId === 'string' && req.body.taggedProductId.trim()
      ? req.body.taggedProductId.trim()
      : typeof req.body?.taggedProduct?.id === 'string' && req.body.taggedProduct.id.trim()
        ? req.body.taggedProduct.id.trim()
        : null;

  // Never trust client-asserted verifiedPurchase; compute exclusively from real orders
  const verifiedPurchase = taggedProductId
    ? await verifyUserPurchasedProduct({ authUid: auth.uid, productId: taggedProductId })
    : false;

  const rawRisk = String(req.body?.aiRiskAssessment || 'safe');
  const moderationStatus: CanonicalContentRecord['moderationStatus'] =
    rawRisk === 'high_risk_flagged' ? 'pending_review' : 'approved';

  const id = crypto.randomUUID();
  const body = String(req.body?.body ?? req.body?.content ?? '').trim().slice(0, 8000);
  const title = req.body?.title ? String(req.body.title).trim().slice(0, 180) : null;
  const summary = req.body?.summary ? String(req.body.summary).trim().slice(0, 400) : null;
  const authorName = String(req.body?.authorName || auth.email?.split('@')[0] || 'PaikarMart Member').slice(0, 100);
  const authorAvatar = isSafeMediaUrl(req.body?.authorAvatar) || null;
  const requestedSurfaces = normalizeSurfaces(req.body?.surfaces);

  // Sync to legacy social_posts only when public/visible immediately so existing social queries continue seamlessly
  let legacyPostId: string | null = null;
  if (mode === 'publish' && (visibility === 'public' || visibility === 'followers')) {
    const legacyInserted = await insertStoredPost({
      authorId: auth.uid,
      authorEmail: auth.email,
      authorName,
      authorAvatar: authorAvatar || undefined,
      content: title ? `${title}\n${body}` : body,
      mediaUrl: mediaUrls[0] || (externalMetadata.thumbnailUrl ? String(externalMetadata.thumbnailUrl) : undefined),
      taggedProductId: taggedProductId || undefined,
      postType: def.legacyPostType,
      expiresAt: timing.expiresAt || undefined,
      citizenCategory: typeof req.body?.citizenCategory === 'string' ? req.body.citizenCategory : 'general',
      aiSafetyStatus: moderationStatus === 'pending_review' ? 'high_risk_flagged' : 'safe',
    });
    if (legacyInserted?.id && isUuidString(legacyInserted.id)) {
      legacyPostId = legacyInserted.id;
    }
  }

  const record: CanonicalContentRecord = {
    id,
    authorUid: auth.uid,
    authorName,
    authorHandle: typeof req.body?.authorHandle === 'string' ? req.body.authorHandle.slice(0, 64) : null,
    authorAvatar,
    authorVerified: Boolean(auth.isVendor || auth.emailVerified),
    businessId,
    contentType: def.id,
    category: def.category,
    title,
    summary,
    body,
    structuredPayload,
    mediaUrls,
    visibility,
    lifecycleStatus: timing.lifecycleStatus,
    moderationStatus,
    aiAssisted: Boolean(req.body?.aiAssisted),
    aiMetadata: req.body?.aiMetadata && typeof req.body.aiMetadata === 'object' ? req.body.aiMetadata : {},
    scheduledAt: timing.scheduledAt,
    publishedAt: timing.publishedAt,
    startsAt: timing.startsAt,
    expiresAt: timing.expiresAt,
    completedAt: null,
    archivedAt: null,
    deletedAt: null,
    externalPlatform,
    externalUrl,
    externalVideoId,
    externalMetadata,
    taggedProductId,
    taggedProduct:
      req.body?.taggedProduct && typeof req.body.taggedProduct === 'object'
        ? req.body.taggedProduct
        : null,
    citizenCategory: typeof req.body?.citizenCategory === 'string' ? req.body.citizenCategory : 'general',
    legacySocialPostId: legacyPostId,
    verifiedPurchase,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    viewsCount: 0,
    responsesCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await insertCanonicalContent(record, requestedSurfaces);
  await appendActivityLog({
    contentId: saved.id,
    actorUid: auth.uid,
    action: `content:${mode}`,
    toStatus: saved.lifecycleStatus,
    metadata: { contentType: saved.contentType, visibility: saved.visibility, aiAssisted: saved.aiAssisted },
  });

  res.status(201).json({
    success: true,
    content: toSocialFeedPostProjection(saved),
  });
}

// POST /api/content
contentRouter.post('/', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  await handleCreateContent(req, res);
}));

// POST /api/content/draft
contentRouter.post('/draft', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  await handleCreateContent(req, res, 'draft');
}));

// PATCH /api/content/:id
contentRouter.patch('/:id', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const existing = await findCanonicalContentById(String(req.params.id || '').trim());
  if (!existing || existing.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }
  if (!isContentOwnerOrModerator(existing.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden: Only the owner can edit this content.' });
    return;
  }

  const nextVisibility = req.body?.visibility !== undefined ? normalizeVisibility(req.body.visibility) : existing.visibility;
  const nextTitle = req.body?.title !== undefined ? (req.body.title ? String(req.body.title).trim().slice(0, 180) : null) : existing.title;
  const nextSummary = req.body?.summary !== undefined ? (req.body.summary ? String(req.body.summary).trim().slice(0, 400) : null) : existing.summary;
  const nextBody = req.body?.body !== undefined ? String(req.body.body).trim().slice(0, 8000) : existing.body;
  const nextStructured =
    req.body?.structuredPayload && typeof req.body.structuredPayload === 'object'
      ? { ...existing.structuredPayload, ...req.body.structuredPayload }
      : existing.structuredPayload;
  const nextMedia = req.body?.mediaUrls !== undefined ? normalizeMediaUrls(req.body.mediaUrls) : existing.mediaUrls;

  if (req.body?.businessId !== undefined) {
    const bizCheck = await verifyBusinessContextAccess(auth, req.body.businessId);
    if (!bizCheck.allowed) {
      res.status(403).json({ success: false, error: bizCheck.reason || 'Invalid business context.' });
      return;
    }
    existing.businessId = req.body.businessId || null;
  }

  existing.visibility = nextVisibility;
  existing.title = nextTitle;
  existing.summary = nextSummary;
  existing.body = nextBody;
  existing.structuredPayload = nextStructured;
  existing.mediaUrls = nextMedia;

  if (req.body?.expiresAt !== undefined) {
    if (req.body.expiresAt && !Number.isNaN(Date.parse(req.body.expiresAt))) {
      existing.expiresAt = new Date(Date.parse(req.body.expiresAt)).toISOString();
    } else if (req.body.expiresAt === null) {
      existing.expiresAt = null;
    }
  }

  const updated = await updateCanonicalContentRecord(existing, normalizeSurfaces(req.body?.surfaces));
  await appendActivityLog({
    contentId: updated.id,
    actorUid: auth.uid,
    action: 'content:update',
    fromStatus: existing.lifecycleStatus,
    toStatus: updated.lifecycleStatus,
  });

  res.json({
    success: true,
    content: toSocialFeedPostProjection(updated),
  });
}));

// POST /api/content/:id/publish
contentRouter.post('/:id/publish', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const existing = await findCanonicalContentById(String(req.params.id || '').trim());
  if (!existing || existing.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }
  if (!isContentOwnerOrModerator(existing.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden.' });
    return;
  }

  const bizCheck = await verifyBusinessContextAccess(auth, existing.businessId);
  if (!bizCheck.allowed) {
    res.status(403).json({ success: false, error: bizCheck.reason || 'Business context no longer permitted.' });
    return;
  }

  const timing = computeInitialLifecycleTiming({
    def: validateUniversalContentInput({ contentType: existing.contentType, body: existing.body }).normalizedType,
    mode: 'publish',
    startsAt: existing.startsAt,
    expiresAt: existing.expiresAt,
  });

  const result = await transitionContentLifecycle({
    record: existing,
    targetStatus: timing.lifecycleStatus,
    actorUid: auth.uid,
    reason: 'Published by owner.',
  });

  if (!result.ok || !result.content) {
    res.status(400).json({ success: false, error: result.error || 'Could not publish content.' });
    return;
  }

  res.json({
    success: true,
    content: toSocialFeedPostProjection(result.content),
  });
}));

// POST /api/content/:id/schedule
contentRouter.post('/:id/schedule', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const existing = await findCanonicalContentById(String(req.params.id || '').trim());
  if (!existing || existing.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }
  if (!isContentOwnerOrModerator(existing.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden.' });
    return;
  }

  const result = await transitionContentLifecycle({
    record: existing,
    targetStatus: 'scheduled',
    actorUid: auth.uid,
    scheduledAt: req.body?.scheduledAt,
    reason: 'Scheduled by owner.',
  });

  if (!result.ok || !result.content) {
    res.status(400).json({ success: false, error: result.error || 'Could not schedule content.' });
    return;
  }

  res.json({
    success: true,
    content: toSocialFeedPostProjection(result.content),
  });
}));

// POST /api/content/:id/lifecycle
contentRouter.post('/:id/lifecycle', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const existing = await findCanonicalContentById(String(req.params.id || '').trim());
  if (!existing || existing.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }
  if (!isContentOwnerOrModerator(existing.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden: Only owner or moderator can change lifecycle state.' });
    return;
  }

  const targetStatus = req.body?.status;
  if (!isValidLifecycleStatus(targetStatus)) {
    res.status(400).json({ success: false, error: 'Invalid lifecycle status.' });
    return;
  }

  const result = await transitionContentLifecycle({
    record: existing,
    targetStatus: targetStatus as ContentLifecycleStatus,
    actorUid: auth.uid,
    reason: req.body?.reason ? String(req.body.reason).slice(0, 240) : undefined,
    expiresAt: req.body?.expiresAt,
  });

  if (!result.ok || !result.content) {
    res.status(400).json({ success: false, error: result.error || 'Lifecycle transition rejected.' });
    return;
  }

  res.json({
    success: true,
    content: toSocialFeedPostProjection(result.content),
  });
}));

// POST /api/content/:id/archive
contentRouter.post('/:id/archive', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const existing = await findCanonicalContentById(String(req.params.id || '').trim());
  if (!existing || existing.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }
  if (!isContentOwnerOrModerator(existing.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden.' });
    return;
  }

  const result = await transitionContentLifecycle({
    record: existing,
    targetStatus: 'archived',
    actorUid: auth.uid,
    reason: 'Archived by owner.',
  });

  if (!result.ok || !result.content) {
    res.status(400).json({ success: false, error: result.error || 'Could not archive content.' });
    return;
  }

  res.json({
    success: true,
    content: toSocialFeedPostProjection(result.content),
  });
}));

// DELETE /api/content/:id (soft delete)
contentRouter.delete('/:id', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const existing = await findCanonicalContentById(String(req.params.id || '').trim());
  if (!existing || existing.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Content not found.' });
    return;
  }
  if (!isContentOwnerOrModerator(existing.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Forbidden: Cannot delete another user’s content.' });
    return;
  }

  const result = await transitionContentLifecycle({
    record: existing,
    targetStatus: 'deleted',
    actorUid: auth.uid,
    reason: 'Deleted by owner.',
  });

  res.json({
    success: true,
    deletedId: existing.id,
    content: result.content ? toSocialFeedPostProjection(result.content) : undefined,
  });
}));

// POST /api/content/:id/analytics
contentRouter.post('/:id/analytics', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const contentId = String(req.params.id || '').trim();
  const validEvents = new Set([
    'paikarmart_view',
    'youtube_embed_play',
    'youtube_external_click',
    'product_click',
    'demand_response',
    'offer_apply',
  ]);
  const eventType = String(req.body?.eventType || '').trim();
  if (!validEvents.has(eventType)) {
    res.status(400).json({ success: false, error: 'Invalid analytics event type.' });
    return;
  }

  const recorded = await recordContentAnalyticsEvent({
    contentId,
    viewerUid: res.locals.auth?.uid || null,
    surface: String(req.body?.surface || 'social_feed').slice(0, 40),
    eventType: eventType as any,
    metadata: req.body?.metadata && typeof req.body.metadata === 'object' ? req.body.metadata : {},
  });

  res.status(201).json({
    success: true,
    event: recorded,
    summary: await getAnalyticsSummaryForContentAsync(contentId),
  });
}));

// GET /api/content/:id/analytics
contentRouter.get('/:id/analytics', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const summary = await getAnalyticsSummaryForContentAsync(String(req.params.id || '').trim());
  res.json({ success: true, summary });
}));
