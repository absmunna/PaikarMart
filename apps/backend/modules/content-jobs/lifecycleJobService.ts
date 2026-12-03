import { getContentTypeDefinition, CONTENT_TYPE_REGISTRY } from '../../../../packages/shared/src/contentPublishing.js';
import { logger } from '../../services/logger.js';
import {
  appendActivityLog,
  createOrGetIdempotentJob,
  deleteOrphanedMediaRecord,
  listAllCanonicalContentsFromStore,
  listOrphanedMediaRecords,
  updateContentJobRecord,
} from '../content/contentRepository.js';
import { claimContentJobForExecution } from '../content/contentJobClaim.js';
import { transitionContentLifecycle } from '../content-lifecycle/lifecycleService.js';
import { verifyBusinessContextAccess } from '../content-permissions/permissionService.js';
import { createUserNotification } from '../notifications/notificationService.js';

export interface LifecycleSweepSummary {
  processedAt: string;
  publishedScheduled: number;
  activatedUpcoming: number;
  expiredTemporary: number;
  expiredOffers: number;
  expiredDemands: number;
  autoArchived: number;
  cleanedMedia: number;
  failedJobs: number;
  skippedDuplicates: number;
}

const AUTO_ARCHIVE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
const ORPHAN_MEDIA_RETENTION_MS = 24 * 60 * 60 * 1000;

async function runSingleJobWithIdempotency(params: {
  jobType:
    | 'publish_scheduled'
    | 'expire_temporary'
    | 'activate_offer'
    | 'expire_offer'
    | 'expire_demand'
    | 'auto_archive'
    | 'cleanup_orphaned_media';
  contentId?: string | null;
  idempotencyKey: string;
  nowMs: number;
  execute: () => Promise<'completed' | 'skipped'>;
}): Promise<'executed' | 'duplicate' | 'failed'> {
  const { job, alreadyExisted } = await createOrGetIdempotentJob({
    jobType: params.jobType,
    contentId: params.contentId || null,
    runAt: new Date(params.nowMs).toISOString(),
    idempotencyKey: params.idempotencyKey,
  });

  if (alreadyExisted && (job.status === 'completed' || job.status === 'skipped' || job.status === 'processing')) {
    return 'duplicate';
  }

  const claimed = await claimContentJobForExecution(job.id);
  if (!claimed && alreadyExisted) {
    return 'duplicate';
  }
  job.status = 'processing';
  job.attempts += 1;
  await updateContentJobRecord(job);

  try {
    const outcome = await params.execute();
    job.status = outcome;
    job.processedAt = new Date().toISOString();
    job.lastError = null;
    await updateContentJobRecord(job);
    return outcome === 'completed' ? 'executed' : 'duplicate';
  } catch (err: any) {
    job.status = 'failed';
    job.lastError = err instanceof Error ? err.message : String(err || 'Job execution failed');
    job.processedAt = new Date().toISOString();
    await updateContentJobRecord(job);
    return 'failed';
  }
}

export async function runContentLifecycleSweep(nowMs: number = Date.now()): Promise<LifecycleSweepSummary> {
  const summary: LifecycleSweepSummary = {
    processedAt: new Date(nowMs).toISOString(),
    publishedScheduled: 0,
    activatedUpcoming: 0,
    expiredTemporary: 0,
    expiredOffers: 0,
    expiredDemands: 0,
    autoArchived: 0,
    cleanedMedia: 0,
    failedJobs: 0,
    skippedDuplicates: 0,
  };

  try {
    const items = await listAllCanonicalContentsFromStore();
    for (const item of items) {
      const def = getContentTypeDefinition(item.contentType);

      if (item.lifecycleStatus === 'scheduled' && item.scheduledAt) {
        const at = Date.parse(item.scheduledAt);
        if (!Number.isNaN(at) && at <= nowMs) {
          const key = `publish_scheduled:${item.id}:${item.scheduledAt}`;
          const outcome = await runSingleJobWithIdempotency({
            jobType: 'publish_scheduled',
            contentId: item.id,
            idempotencyKey: key,
            nowMs,
            execute: async () => {
              const res = await transitionContentLifecycle({
                record: item,
                targetStatus: 'published',
                actorUid: 'system:lifecycle_worker',
                reason: 'Scheduled publish time reached.',
                nowMs,
              });
              if (!res.ok) throw new Error(res.error || 'Failed to publish scheduled content.');
              return 'completed';
            },
          });
          if (outcome === 'executed') summary.publishedScheduled += 1;
          else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
          else summary.failedJobs += 1;
        }
      }

      if (
        def?.category === 'social' &&
        CONTENT_TYPE_REGISTRY[item.contentType]?.id &&
        (item.contentType === 'temporary_photo' ||
          (def as { legacyPostType?: string }).legacyPostType === 'story') &&
        (item.lifecycleStatus === 'active' || item.lifecycleStatus === 'published') &&
        item.expiresAt
      ) {
        const expMs = Date.parse(item.expiresAt);
        if (!Number.isNaN(expMs) && expMs <= nowMs) {
          const key = `expire_temporary:${item.id}:${item.expiresAt}`;
          const outcome = await runSingleJobWithIdempotency({
            jobType: 'expire_temporary',
            contentId: item.id,
            idempotencyKey: key,
            nowMs,
            execute: async () => {
              const res = await transitionContentLifecycle({
                record: item,
                targetStatus: 'expired',
                actorUid: 'system:lifecycle_worker',
                reason: '24-hour temporary story expired.',
                nowMs,
              });
              if (!res.ok) throw new Error(res.error || 'Failed to expire temporary item.');
              return 'completed';
            },
          });
          if (outcome === 'executed') summary.expiredTemporary += 1;
          else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
          else summary.failedJobs += 1;
        }
      }

      if (
        (item.contentType === 'special_offer' ||
          item.contentType === 'discount_campaign' ||
          item.contentType === 'service_promotion' ||
          item.contentType === 'wholesale_offer') &&
        (item.lifecycleStatus === 'active' ||
          item.lifecycleStatus === 'published' ||
          item.lifecycleStatus === 'upcoming') &&
        item.expiresAt
      ) {
        const expMs = Date.parse(item.expiresAt);
        if (!Number.isNaN(expMs) && expMs <= nowMs) {
          const key = `expire_offer:${item.id}:${item.expiresAt}`;
          const outcome = await runSingleJobWithIdempotency({
            jobType: 'expire_offer',
            contentId: item.id,
            idempotencyKey: key,
            nowMs,
            execute: async () => {
              const res = await transitionContentLifecycle({
                record: item,
                targetStatus: 'expired',
                actorUid: 'system:lifecycle_worker',
                reason: 'Offer campaign end window passed.',
                nowMs,
              });
              if (!res.ok) throw new Error(res.error || 'Failed to expire offer.');
              return 'completed';
            },
          });
          if (outcome === 'executed') summary.expiredOffers += 1;
          else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
          else summary.failedJobs += 1;
        }
      }
    }

    const orphaned = await listOrphanedMediaRecords();
    for (const media of orphaned) {
      const created = Date.parse(media.createdAt || '');
      if (!Number.isNaN(created) && nowMs - created > ORPHAN_MEDIA_RETENTION_MS) {
        const key = `cleanup_orphaned_media:${media.id}`;
        const outcome = await runSingleJobWithIdempotency({
          jobType: 'cleanup_orphaned_media',
          contentId: media.contentId || null,
          idempotencyKey: key,
          nowMs,
          execute: async () => {
            await deleteOrphanedMediaRecord(media.id);
            return 'completed';
          },
        });
        if (outcome === 'executed') summary.cleanedMedia += 1;
        else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
        else summary.failedJobs += 1;
      }
    }
  } catch (err) {
    logger.error('lifecycle.sweep_failed', {
      module: 'content-jobs',
      error: err instanceof Error ? err.message : String(err),
    });
    summary.failedJobs += 1;
  }

  return summary;
}

let schedulerTimer: ReturnType<typeof setInterval> | null = null;

export function startContentLifecycleScheduler(intervalMs: number = 60_000): void {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    runContentLifecycleSweep().catch((err) => {
      logger.error('lifecycle.scheduler_tick_failed', {
        module: 'content-jobs',
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }, intervalMs);
  if (typeof schedulerTimer === 'object' && 'unref' in schedulerTimer) {
    try {
      (schedulerTimer as any).unref?.();
    } catch {
      // ignore
    }
  }
}
