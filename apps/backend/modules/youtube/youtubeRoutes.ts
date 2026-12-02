import { Router, type Request, type Response } from 'express';
import { parseAndValidateYouTubeUrl } from '../../../../packages/shared/src/contentPublishing.js';
import { optionalFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { verifyUserPurchasedProduct } from '../content/contentRepository.js';
import { fetchYouTubeOEmbedPreview } from './youtubeService.js';

export const youtubeRouter = Router();

// POST /api/youtube/validate
youtubeRouter.post('/validate', (req: Request, res: Response) => {
  const result = parseAndValidateYouTubeUrl(req.body?.url);
  if (!result.valid) {
    res.status(400).json({ success: false, ...result });
    return;
  }
  res.json({ success: true, ...result });
});

// POST /api/youtube/preview
youtubeRouter.post('/preview', optionalFirebaseAuth, async (req: Request, res: Response) => {
  const preview = await fetchYouTubeOEmbedPreview(req.body?.url);
  if (!preview.valid) {
    res.status(400).json({ success: false, ...preview });
    return;
  }

  let verifiedPurchase = false;
  const taggedProductId = typeof req.body?.taggedProductId === 'string' ? req.body.taggedProductId.trim() : '';
  if (taggedProductId && res.locals.auth?.uid) {
    verifiedPurchase = await verifyUserPurchasedProduct({
      authUid: res.locals.auth.uid,
      productId: taggedProductId,
    });
  }

  res.json({
    success: true,
    preview: {
      ...preview,
      verifiedPurchase,
    },
  });
});
