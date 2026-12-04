import { getContentTypeDefinition, CONTENT_TYPE_REGISTRY } from '../../../../packages/shared/src/contentPublishing.js';
import { logger } from '../../services/logger.js';
import {
  appendActivityLog,
  createOrGetIdempotentJob,
  deleteOrphanedMediaRecord,
  getContentJobByIdAsync,
  listAllCanonicalContentsFromStore,
  listOrphanedMediaRecords,
  updateContentJobRecord,
} from '../content/contentRepository.js';
import { claimContentJobForExecution } from '../content/contentJobClaim.js';
import { transitionContentLifecycle } from '../content-lifecycle/lifecycleService.js';
import { verifyBusinessContextAccess } from '../content-permissions/permissionService.js';
import { createUserNotification } from '../notifications/notificationService.js';
import { isMissingSchemaTableError } from '../../utils/asyncRoute.js';

let loggedMissingSchemaWarning = false;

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

  if (alreadyExisted && (job.status === 'completed' || job.status === 'skipped')) {
    return 'duplicate';
  }

  const claimed = await claimContentJobForExecution(job.id, params.nowMs);
  if (!claimed) {
    return 'duplicate';
  }

  const activeJob = (await getContentJobByIdAsync(job.id)) || { ...job, status: 'running' as const };
  activeJob.status = 'running';

  try {
    const outcome = await params.execute();
    activeJob.status = outcome;
    activeJob.processedAt = new Date().toISOString();
    activeJob.lastError = null;
    await updateContentJobRecord(activeJob);
    return outcome === 'completed' ? 'executed' : 'duplicate';
  } catch (err: any) {
    activeJob.status = 'failed';
    activeJob.lastError = err instanceof Error ? err.message : String(err || 'Job execution failed');
    activeJob.processedAt = new Date().toISOString();
    if (activeJob.attempts < 5) {
      const backoffMs = Math.min(3_600_000, 15_000 * Math.pow(2, Math.max(0, activeJob.attempts - 1)));
      activeJob.runAt = new Date(Date.now() + backoffMs).toISOString();
    }
    await updateContentJobRecord(activeJob);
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

      // 1. Scheduled publish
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

      // 2. Activate upcoming offers whose start window has opened
      if (
        item.lifecycleStatus === 'upcoming' &&
        item.startsAt &&
        (item.contentType === 'special_offer' ||
          item.contentType === 'discount_campaign' ||
          item.contentType === 'service_promotion' ||
          item.contentType === 'wholesale_offer')
      ) {
        const startAt = Date.parse(item.startsAt);
        const expAt = item.expiresAt ? Date.parse(item.expiresAt) : NaN;
        if (!Number.isNaN(startAt) && startAt <= nowMs && (Number.isNaN(expAt) || expAt > nowMs)) {
          const key = `activate_offer:${item.id}:${item.startsAt}`;
          const outcome = await runSingleJobWithIdempotency({
            jobType: 'activate_offer',
            contentId: item.id,
            idempotencyKey: key,
            nowMs,
            execute: async () => {
              const res = await transitionContentLifecycle({
                record: item,
                targetStatus: 'active',
                actorUid: 'system:lifecycle_worker',
                reason: 'Upcoming offer start time reached.',
                nowMs,
              });
              if (!res.ok) throw new Error(res.error || 'Failed to activate upcoming offer.');
              return 'completed';
            },
          });
          if (outcome === 'executed') summary.activatedUpcoming += 1;
          else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
          else summary.failedJobs += 1;
        }
      }

      // 3. Expire temporary stories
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

      // 4. Expire offers whose end window passed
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

      // 5. Expire active demands whose deadline passed
      if (
        (item.category === 'demand' ||
          item.contentType === 'service_request' ||
          item.contentType === 'job_post') &&
        (item.lifecycleStatus === 'open' ||
          item.lifecycleStatus === 'responses_received' ||
          item.lifecycleStatus === 'under_negotiation') &&
        item.expiresAt
      ) {
        const expMs = Date.parse(item.expiresAt);
        if (!Number.isNaN(expMs) && expMs <= nowMs) {
          const key = `expire_demand:${item.id}:${item.expiresAt}`;
          const outcome = await runSingleJobWithIdempotency({
            jobType: 'expire_demand',
            contentId: item.id,
            idempotencyKey: key,
            nowMs,
            execute: async () => {
              const res = await transitionContentLifecycle({
                record: item,
                targetStatus: 'expired',
                actorUid: 'system:lifecycle_worker',
                reason: 'Demand post sourcing deadline passed.',
                nowMs,
              });
              if (!res.ok) throw new Error(res.error || 'Failed to expire demand.');
              return 'completed';
            },
          });
          if (outcome === 'executed') summary.expiredDemands += 1;
          else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
          else summary.failedJobs += 1;
        }
      }

      // 6. Auto-archive past expired, fulfilled, or completed items beyond retention grace
      if (
        (item.lifecycleStatus === 'expired' ||
          item.lifecycleStatus === 'fulfilled' ||
          item.lifecycleStatus === 'completed')
      ) {
        const refTime = Date.parse(
          item.completedAt || item.archivedAt || item.expiresAt || item.updatedAt || ''
        );
        if (!Number.isNaN(refTime) && nowMs - refTime >= AUTO_ARCHIVE_GRACE_MS) {
          const key = `auto_archive:${item.id}:${refTime}`;
          const outcome = await runSingleJobWithIdempotency({
            jobType: 'auto_archive',
            contentId: item.id,
            idempotencyKey: key,
            nowMs,
            execute: async () => {
              const res = await transitionContentLifecycle({
                record: item,
                targetStatus: 'archived',
                actorUid: 'system:lifecycle_worker',
                reason: 'Auto-archived after retention grace period.',
                nowMs,
              });
              if (!res.ok) throw new Error(res.error || 'Failed to auto-archive item.');
              return 'completed';
            },
          });
          if (outcome === 'executed') summary.autoArchived += 1;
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
    const errMsg = err instanceof Error ? err.message : String(err);
    if (isMissingSchemaTableError(err) || /Database connection required in production|migration pending/i.test(errMsg)) {
      if (!loggedMissingSchemaWarning) {
        loggedMissingSchemaWarning = true;
        logger.info('lifecycle.sweep_skipped_db_unavailable_or_unmigrated', {
          module: 'content-jobs',
          reason: 'universal_content_migration_pending',
          migration: '20261202_universal_content_publishing.sql',
        });
      }
    } else {
      logger.error('lifecycle.sweep_failed', {
        module: 'content-jobs',
        error: errMsg,
      });
    }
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
