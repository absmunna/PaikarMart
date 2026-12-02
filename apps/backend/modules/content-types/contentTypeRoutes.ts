import { Router, type Request, type Response } from 'express';
import {
  getContentTypeDefinition,
  listContentTypeDefinitions,
  type ContentCategory,
} from '../../../../packages/shared/src/contentPublishing.js';
import { optionalFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { filterContentTypesForUser } from '../content-permissions/permissionService.js';

export const contentTypeRouter = Router();

const CATEGORY_META: Array<{ id: ContentCategory; labelEn: string; labelBn: string }> = [
  { id: 'social', labelEn: 'Social & Community', labelBn: 'সামাজিক ও কমিউনিটি' },
  { id: 'commerce', labelEn: 'Commerce & Offers', labelBn: 'পণ্য ও অফার' },
  { id: 'services', labelEn: 'Services', labelBn: 'সার্ভিস' },
  { id: 'demand', labelEn: 'Demand & Requests', labelBn: 'চাহিদা ও অনুরোধ' },
  { id: 'media', labelEn: 'Media & YouTube', labelBn: 'ব্লগ ও ইউটিউব' },
  { id: 'other', labelEn: 'Jobs, Events & More', labelBn: 'চাকরি, ইভেন্ট ও অন্যান্য' },
];

// GET /api/content-types
contentTypeRouter.get('/', optionalFirebaseAuth, (req: Request, res: Response) => {
  const category = String(req.query?.category || '').trim().toLowerCase();
  const baseTypes = res.locals.auth
    ? filterContentTypesForUser(res.locals.auth)
    : listContentTypeDefinitions();

  const filtered = category
    ? baseTypes.filter((item) => item.category === category)
    : baseTypes;

  res.json({
    success: true,
    categories: CATEGORY_META,
    contentTypes: filtered,
  });
});

// GET /api/content-types/:type
contentTypeRouter.get('/:type', optionalFirebaseAuth, (req: Request, res: Response) => {
  const def = getContentTypeDefinition(req.params.type);
  if (!def) {
    res.status(404).json({ success: false, error: 'Content type not found.' });
    return;
  }
  res.json({
    success: true,
    contentType: def,
  });
});
