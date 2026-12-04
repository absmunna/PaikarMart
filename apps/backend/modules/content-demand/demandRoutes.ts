import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { optionalFirebaseAuth, requireFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { isSafeMediaUrl } from '../../services/storageService.js';
import {
  addDemandResponseRecord,
  findCanonicalContentById,
  listAllCanonicalContentsFromStore,
  listDemandResponsesForContent,
  recordContentAnalyticsEvent,
  toSocialFeedPostProjection,
  updateDemandResponseStatus,
} from '../content/contentRepository.js';
import type { DemandResponseRecord } from '../content/contentTypes.js';
import { transitionContentLifecycle } from '../content-lifecycle/lifecycleService.js';
import {
  isContentOwnerOrModerator,
  isContentVisibleToViewer,
} from '../content-permissions/permissionService.js';
import { createUserNotification } from '../notifications/notificationService.js';
import { asyncRoute } from '../../utils/asyncRoute.js';

export const demandRouter = Router();

const CLOSED_DEMAND_STATUSES = new Set([
  'fulfilled',
  'completed',
  'expired',
  'cancelled',
  'archived',
  'deleted',
  'draft',
  'scheduled',
]);

// GET /api/demands/open
demandRouter.get('/open', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const all = await listAllCanonicalContentsFromStore();
  const nowMs = Date.now();
  const domain = String(req.query?.domain || '').trim().toLowerCase();

  const openDemands = all.filter((item) => {
    const isDemandKind =
      item.category === 'demand' ||
      item.contentType === 'service_request' ||
      item.contentType === 'job_post';
    if (!isDemandKind) return false;
    if (CLOSED_DEMAND_STATUSES.has(item.lifecycleStatus)) return false;
    if (!isContentVisibleToViewer(item, res.locals.auth, nowMs)) return false;
    if (domain && domain !== 'all') {
      if (domain === 'services' && item.contentType !== 'service_demand' && item.contentType !== 'service_request') {
        return false;
      }
      if (domain === 'products' && item.contentType === 'service_demand') {
        return false;
      }
    }
    return true;
  });

  res.json({
    success: true,
    demands: openDemands.map(toSocialFeedPostProjection),
  });
}));

// POST /api/demands/:contentId/responses
demandRouter.post('/:contentId/responses', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const contentId = String(req.params.contentId || '').trim();
  const content = await findCanonicalContentById(contentId);

  if (!content || content.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Demand post not found.' });
    return;
  }

  const isDemandKind =
    content.category === 'demand' ||
    content.contentType === 'service_request' ||
    content.contentType === 'job_post';
  if (!isDemandKind) {
    res.status(400).json({ success: false, error: 'This content item does not accept demand proposals.' });
    return;
  }

  if (content.authorUid === auth.uid) {
    res.status(400).json({ success: false, error: 'You cannot submit a quote to your own demand post.' });
    return;
  }

  if (CLOSED_DEMAND_STATUSES.has(content.lifecycleStatus)) {
    res.status(409).json({
      success: false,
      error: `This demand is already ${content.lifecycleStatus} and no longer accepting responses.`,
    });
    return;
  }

  if (content.expiresAt && Date.parse(content.expiresAt) <= Date.now()) {
    res.status(409).json({
      success: false,
      error: 'This demand has expired and is no longer accepting proposals.',
    });
    return;
  }

  if (!isContentVisibleToViewer(content, auth)) {
    res.status(403).json({ success: false, error: 'Not authorized to respond to this demand.' });
    return;
  }

  const message = String(req.body?.message || '').trim().slice(0, 1200);
  if (message.length < 3) {
    res.status(400).json({ success: false, error: 'Proposal message (at least 3 characters) is required.' });
    return;
  }

  const rawPrice = req.body?.proposedPriceBdt;
  const proposedPriceBdt =
    rawPrice !== undefined && rawPrice !== null && rawPrice !== ''
      ? Number(rawPrice)
      : null;

  if (proposedPriceBdt !== null && (!Number.isFinite(proposedPriceBdt) || proposedPriceBdt < 0)) {
    res.status(400).json({ success: false, error: 'Proposed price must be a non-negative number.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const responseRecord: DemandResponseRecord = {
    id: crypto.randomUUID(),
    contentId: content.id,
    responderUid: auth.uid,
    responderName: String(req.body?.responderName || auth.email?.split('@')[0] || 'PaikarMart Member').slice(0, 100),
    responderAvatar: isSafeMediaUrl(req.body?.responderAvatar) || null,
    proposedPriceBdt,
    message,
    deliveryEta: req.body?.deliveryEta ? String(req.body.deliveryEta).trim().slice(0, 80) : null,
    taggedProductId: req.body?.taggedProductId ? String(req.body.taggedProductId).trim().slice(0, 120) : null,
    status: 'submitted',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await addDemandResponseRecord(responseRecord);
  await recordContentAnalyticsEvent({
    contentId: content.id,
    viewerUid: auth.uid,
    surface: 'demand_board',
    eventType: 'demand_response',
    metadata: { responseId: saved.id },
  });

  if (content.authorUid !== auth.uid) {
    void createUserNotification({
      authUid: content.authorUid,
      type: 'social',
      title: `New quote received${content.title ? ` · ${content.title.slice(0, 40)}` : ''}`,
      message: `${saved.responderName} responded${proposedPriceBdt ? ` with ৳${proposedPriceBdt.toLocaleString()}` : ''}.`,
      actionTab: 'demand',
      linkId: content.id,
    });
  }

  res.status(201).json({
    success: true,
    response: saved,
    content: toSocialFeedPostProjection(content),
  });
}));

// GET /api/demands/:contentId/responses
demandRouter.get('/:contentId/responses', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const content = await findCanonicalContentById(String(req.params.contentId || '').trim());

  if (!content || content.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Demand post not found.' });
    return;
  }

  const allResponses = await listDemandResponsesForContent(content.id);
  const canViewAll = isContentOwnerOrModerator(content.authorUid, auth);
  const visibleResponses = canViewAll
    ? allResponses
    : allResponses.filter((r) => r.responderUid === auth.uid);

  res.json({
    success: true,
    responses: visibleResponses,
    totalCount: content.responsesCount,
  });
}));

// POST /api/demands/:contentId/responses/:responseId/status
demandRouter.post(
  '/:contentId/responses/:responseId/status',
  requireFirebaseAuth,
  asyncRoute(async (req: Request, res: Response) => {
    const auth = res.locals.auth;
    const content = await findCanonicalContentById(String(req.params.contentId || '').trim());
    if (!content || content.lifecycleStatus === 'deleted') {
      res.status(404).json({ success: false, error: 'Demand post not found.' });
      return;
    }

    if (!isContentOwnerOrModerator(content.authorUid, auth)) {
      res.status(403).json({ success: false, error: 'Only the demand owner can manage proposals.' });
      return;
    }

    const nextStatus = String(req.body?.status || '').trim() as DemandResponseRecord['status'];
    if (!['shortlisted', 'accepted', 'rejected'].includes(nextStatus)) {
      res.status(400).json({ success: false, error: 'Status must be shortlisted, accepted, or rejected.' });
      return;
    }

    const updatedResp = await updateDemandResponseStatus({
      contentId: content.id,
      responseId: String(req.params.responseId || '').trim(),
      status: nextStatus,
    });
    if (!updatedResp) {
      res.status(404).json({ success: false, error: 'Demand response not found.' });
      return;
    }

    if (nextStatus === 'accepted') {
      const targetLifecycle = req.body?.markFulfilled ? 'fulfilled' : 'under_negotiation';
      await transitionContentLifecycle({
        record: content,
        targetStatus: targetLifecycle,
        actorUid: auth.uid,
        reason: req.body?.markFulfilled ? 'Proposal accepted and demand fulfilled.' : 'Proposal accepted for negotiation.',
      });

      void createUserNotification({
        authUid: updatedResp.responderUid,
        type: 'social',
        title: 'Your demand proposal was accepted!',
        message: `${content.authorName} accepted your offer${content.title ? ` for "${content.title}"` : ''}.`,
        actionTab: 'demand',
        linkId: content.id,
      });
    }

    res.json({
      success: true,
      response: updatedResp,
      content: toSocialFeedPostProjection(content),
    });
  })
);

// POST /api/demands/:contentId/complete (Owner or admin marks fulfilled/completed -> closes active board & stops proposals)
demandRouter.post('/:contentId/complete', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const auth = res.locals.auth;
  const content = await findCanonicalContentById(String(req.params.contentId || '').trim());
  if (!content || content.lifecycleStatus === 'deleted') {
    res.status(404).json({ success: false, error: 'Demand post not found.' });
    return;
  }

  if (!isContentOwnerOrModerator(content.authorUid, auth)) {
    res.status(403).json({ success: false, error: 'Only the demand owner can mark this demand as fulfilled.' });
    return;
  }

  const targetStatus = req.body?.status === 'completed' ? 'completed' : 'fulfilled';
  const result = await transitionContentLifecycle({
    record: content,
    targetStatus,
    actorUid: auth.uid,
    reason: String(req.body?.reason || 'Marked fulfilled by owner.').slice(0, 240),
  });

  if (!result.ok || !result.content) {
    res.status(400).json({ success: false, error: result.error || 'Could not complete demand.' });
    return;
  }

  res.json({
    success: true,
    content: toSocialFeedPostProjection(result.content),
  });
}));
