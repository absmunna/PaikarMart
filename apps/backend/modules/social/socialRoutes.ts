import { Router } from 'express';
import type { Request, Response } from 'express';
import { optionalFirebaseAuth, requireFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import {
  computePostExpiresAt,
  getStoredFeedPosts,
  insertStoredPost,
  updateStoredPostEngagement,
} from '../../services/dbService.js';
import { isSafeMediaUrl } from '../../services/storageService.js';
import {
  listAllCanonicalContentsFromStore,
  toSocialFeedPostProjection,
} from '../content/contentRepository.js';
import { isContentVisibleToViewer } from '../content-permissions/permissionService.js';
import { logger } from '../../services/logger.js';
import { asyncRoute, isMissingSchemaTableError } from '../../utils/asyncRoute.js';

export const socialRouter = Router();
let loggedMissingContentsTable = false;

const serverPosts: any[] = [
  {
    id: 'post_srv_1',
    authorName: 'PaikarMart System',
    authorAvatar:
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
    timestamp: 'Just now',
    content:
      'Welcome to PaikarMart Social Commerce Super App! Powered by Vercel Frontend, Express API on Render, Supabase PostgreSQL, and Firebase Auth.',
    reactionsCount: { like: 12, love: 5, care: 2 },
    sharesCount: 1,
    comments: [],
  },
];

socialRouter.get('/', optionalFirebaseAuth, asyncRoute(async (_req: Request, res: Response) => {
  const [legacyPosts, canonicalAll] = await Promise.all([
    getStoredFeedPosts(serverPosts),
    listAllCanonicalContentsFromStore().catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (isMissingSchemaTableError(err) || /Database connection required in production|migration pending/i.test(msg)) {
        if (!loggedMissingContentsTable) {
          loggedMissingContentsTable = true;
          logger.info('social.contents_unavailable_fallback_to_legacy', {
            module: 'social',
            reason: 'universal_content_migration_pending',
            migration: '20261202_universal_content_publishing.sql',
          });
        }
        return [];
      }
      throw err;
    }),
  ]);

  const nowMs = Date.now();
  const visibleCanonical = canonicalAll
    .filter((item) => isContentVisibleToViewer(item, res.locals.auth, nowMs))
    .filter((item) => item.visibility === 'public' || item.visibility === 'followers')
    .map(toSocialFeedPostProjection);

  const canonicalByLegacyId = new Map<string, (typeof visibleCanonical)[number]>();
  const hiddenLegacyIds = new Set<string>();
  for (const item of canonicalAll) {
    if (item.legacySocialPostId && !isContentVisibleToViewer(item, res.locals.auth, nowMs)) {
      hiddenLegacyIds.add(item.legacySocialPostId);
    }
  }
  for (const proj of visibleCanonical) {
    if (proj.id) canonicalByLegacyId.set(proj.id, proj);
  }

  const seenIds = new Set<string>();
  const mergedPosts: any[] = [];

  for (const proj of visibleCanonical) {
    if (!seenIds.has(proj.id)) {
      seenIds.add(proj.id);
      mergedPosts.push(proj);
    }
  }
  for (const legacy of legacyPosts) {
    if (!legacy?.id) continue;
    if (hiddenLegacyIds.has(legacy.id)) continue;
    if (seenIds.has(legacy.id)) continue;
    seenIds.add(legacy.id);
    mergedPosts.push(legacy);
  }

  res.json({ posts: mergedPosts });
}));

const handleCreatePost = async (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) || undefined : undefined;
  const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim().slice(0, 400) || undefined : undefined;
  const content = String(req.body?.content || summary || title || '').trim().slice(0, 4000);
  const safeMediaUrl = isSafeMediaUrl(req.body?.mediaUrl) || undefined;
  const taggedProduct = req.body?.taggedProduct && typeof req.body.taggedProduct === 'object'
    ? req.body.taggedProduct
    : undefined;

  if (!content && !title && !summary && !safeMediaUrl && !taggedProduct) {
    res.status(400).json({ error: 'Post content, heading, or media is required.' });
    return;
  }

  const rawPostType = String(req.body?.postType || 'regular').toLowerCase();
  const postType = (['regular', 'demand', 'sale', 'story', 'offer_promo'].includes(rawPostType)
    ? rawPostType
    : rawPostType === 'demand_post'
      ? 'demand'
      : 'regular') as 'regular' | 'demand' | 'sale' | 'story' | 'offer_promo';

  const citizenCategory = ['general', 'homemade', 'bid', 'property_rent', 'used_goods'].includes(
    String(req.body?.citizenCategory || '')
  )
    ? String(req.body.citizenCategory)
    : 'general';

  const aiRiskAssessment = ['safe', 'low_risk', 'high_risk_flagged'].includes(
    String(req.body?.aiRiskAssessment || '')
  )
    ? String(req.body.aiRiskAssessment)
    : 'safe';

  const nowIso = new Date().toISOString();
  const expiresAt = computePostExpiresAt(postType, nowIso);
  const taggedProductId =
    typeof req.body?.taggedProductId === 'string'
      ? req.body.taggedProductId
      : typeof taggedProduct?.id === 'string'
        ? taggedProduct.id
        : undefined;

  const persisted = await insertStoredPost({
    authorId: res.locals.auth.uid,
    authorEmail: res.locals.auth.email,
    authorName: String(req.body?.authorName || 'PaikarMart Member').slice(0, 100),
    authorAvatar: isSafeMediaUrl(req.body?.authorAvatar) || undefined,
    title,
    summary,
    content,
    mediaUrl: safeMediaUrl,
    fileAssetId: typeof req.body?.fileAssetId === 'string' ? req.body.fileAssetId : undefined,
    taggedProductId,
    postType,
    expiresAt,
    citizenCategory,
    aiSafetyStatus: aiRiskAssessment === 'safe' ? 'safe' : aiRiskAssessment,
  });

  const fallbackPost = {
    id: `post_${Date.now()}`,
    authorId: res.locals.auth.uid,
    authorName: String(req.body?.authorName || 'PaikarMart Member').slice(0, 100),
    authorHandle: typeof req.body?.authorHandle === 'string' ? req.body.authorHandle.slice(0, 64) : undefined,
    authorAvatar:
      isSafeMediaUrl(req.body?.authorAvatar) ||
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
    ...(title ? { title } : {}),
    ...(summary ? { summary } : {}),
    content,
    mediaUrl: safeMediaUrl,
    postType,
    citizenCategory,
    aiSafetyVerified: aiRiskAssessment === 'safe',
    aiRiskAssessment,
    taggedProduct,
    timestamp: 'Just now',
    createdAt: nowIso,
    ...(expiresAt ? { expiresAt } : {}),
    reactionsCount: { like: 0, love: 0, care: 0 },
    sharesCount: 0,
    comments: [],
  };

  const finalPost = persisted
    ? {
        ...persisted,
        ...(title ? { title } : {}),
        ...(summary ? { summary } : {}),
        ...(taggedProduct && !persisted.taggedProduct ? { taggedProduct } : {}),
      }
    : fallbackPost;

  if (!persisted) {
    serverPosts.unshift(finalPost);
  }

  res.status(201).json({
    success: true,
    persisted: Boolean(persisted),
    post: finalPost,
  });
};

socialRouter.post('/post', requireFirebaseAuth, asyncRoute(handleCreatePost));
socialRouter.post('/posts', requireFirebaseAuth, asyncRoute(handleCreatePost));

socialRouter.post('/:id/react', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const postId = String(req.params.id || '').trim();
  const rawDelta = Number(req.body?.delta ?? 1);
  const likesDelta = Number.isFinite(rawDelta) ? Math.max(-1, Math.min(1, Math.trunc(rawDelta))) : 1;

  const dbResult = await updateStoredPostEngagement(postId, { likesDelta });
  const memoryPost = serverPosts.find((p) => p.id === postId);
  if (memoryPost) {
    memoryPost.reactionsCount = {
      ...memoryPost.reactionsCount,
      like: Math.max(0, Number(memoryPost.reactionsCount?.like ?? 0) + likesDelta),
    };
  }

  res.json({
    success: true,
    persisted: Boolean(dbResult),
    likesCount: dbResult?.likesCount ?? memoryPost?.reactionsCount?.like ?? 0,
  });
}));

socialRouter.post('/:id/share', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const postId = String(req.params.id || '').trim();
  const dbResult = await updateStoredPostEngagement(postId, { sharesDelta: 1 });
  const memoryPost = serverPosts.find((p) => p.id === postId);
  if (memoryPost) {
    memoryPost.sharesCount = Math.max(0, Number(memoryPost.sharesCount ?? 0) + 1);
  }

  res.json({
    success: true,
    persisted: Boolean(dbResult),
    sharesCount: dbResult?.sharesCount ?? memoryPost?.sharesCount ?? 0,
  });
}));

