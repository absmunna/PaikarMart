import { Router, type Request, type Response } from 'express';
import { requireFirebaseAuth, requireRole } from '../../middleware/requireFirebaseAuth.js';
import {
  getContentJobByIdAsync,
  listContentJobsAsync,
  updateContentJobRecord,
} from '../content/contentRepository.js';
import { runContentLifecycleSweep } from './lifecycleJobService.js';
import { asyncRoute } from '../../utils/asyncRoute.js';

export const contentJobRouter = Router();

// GET /api/jobs/content-lifecycle/status
contentJobRouter.get(
  '/status',
  requireFirebaseAuth,
  requireRole(['moderator', 'admin', 'super_admin']),
  asyncRoute(async (_req: Request, res: Response) => {
    const jobs = await listContentJobsAsync(100);
    res.json({
      success: true,
      jobs,
      stats: {
        total: jobs.length,
        completed: jobs.filter((j) => j.status === 'completed').length,
        failed: jobs.filter((j) => j.status === 'failed').length,
        pending: jobs.filter((j) => j.status === 'pending').length,
      },
    });
  })
);

// POST /api/jobs/content-lifecycle/run
contentJobRouter.post(
  '/run',
  requireFirebaseAuth,
  requireRole(['moderator', 'admin', 'super_admin']),
  asyncRoute(async (req: Request, res: Response) => {
    const overrideNow =
      typeof req.body?.nowIso === 'string' && !Number.isNaN(Date.parse(req.body.nowIso))
        ? Date.parse(req.body.nowIso)
        : Date.now();
    const summary = await runContentLifecycleSweep(overrideNow);
    res.json({
      success: true,
      summary,
    });
  })
);

// POST /api/jobs/content-lifecycle/:id/retry
contentJobRouter.post(
  '/:id/retry',
  requireFirebaseAuth,
  requireRole(['moderator', 'admin', 'super_admin']),
  asyncRoute(async (req: Request, res: Response) => {
    const job = await getContentJobByIdAsync(String(req.params.id || '').trim());
    if (!job) {
      res.status(404).json({ success: false, error: 'Lifecycle job not found.' });
      return;
    }

    job.status = 'pending';
    job.attempts = 0;
    job.runAt = new Date().toISOString();
    job.lastError = null;
    await updateContentJobRecord(job);

    const summary = await runContentLifecycleSweep(Date.now());
    const refreshed = await getContentJobByIdAsync(job.id);
    res.json({
      success: true,
      job: refreshed,
      summary,
    });
  })
);
