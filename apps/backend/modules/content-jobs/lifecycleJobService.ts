import { getContentTypeDefinition } from '../../../../packages/shared/src/contentPublishing.js';
import { logger } from '../../services/logger.js';
import {
  appendActivityLog,
  createOrGetIdempotentJob,
  deleteOrphanedMediaRecord,
  listAllCanonicalContentsFromStore,
  listOrphanedMediaRecords,
  updateContentJobRecord,
} from '../content/contentRepository.js';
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

  if (alreadyExisted && (job.status === 'completed' || job.status === 'skipped')) {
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

  const allContents = await listAllCanonicalContentsFromStore();

  for (const item of allContents) {
    if (item.lifecycleStatus === 'deleted') continue;
    const def = getContentTypeDefinition(item.contentType);

    // 1. Publish Scheduled Content
    if (item.lifecycleStatus === 'scheduled' && item.scheduledAt) {
      const schedMs = Date.parse(item.scheduledAt);
      if (!Number.isNaN(schedMs) && schedMs <= nowMs) {
        const key = `publish_scheduled:${item.id}:${item.scheduledAt}`;
        const outcome = await runSingleJobWithIdempotency({
          jobType: 'publish_scheduled',
          contentId: item.id,
          idempotencyKey: key,
          nowMs,
          execute: async () => {
            if (item.businessId) {
              const bizCheck = await verifyBusinessContextAccess(
                { uid: item.authorUid, role: 'vendor', isVendor: true },
                item.businessId
              );
              if (!bizCheck.allowed) {
                await transitionContentLifecycle({
                  record: item,
                  targetStatus: 'paused',
                  actorUid: 'system:lifecycle_worker',
                  reason: bizCheck.reason || 'Business context no longer valid at scheduled publish time.',
                  nowMs,
                });
                void createUserNotification({
                  authUid: item.authorUid,
                  type: 'system',
                  title: 'Scheduled post paused',
                  message: `Your scheduled post could not publish automatically: ${bizCheck.reason || 'Business permission changed.'}`,
                  actionTab: 'feed',
                  linkId: item.id,
                });
                throw new Error(bizCheck.reason || 'Business context invalid at scheduled time.');
              }
            }

            let targetStatus = def?.defaultPublishStatus || 'published';
            if (item.startsAt && Date.parse(item.startsAt) > nowMs + 15_000) {
              targetStatus = 'upcoming';
            }

            const res = await transitionContentLifecycle({
              record: item,
              targetStatus,
              actorUid: 'system:lifecycle_worker',
              reason: 'Scheduled publish window reached.',
              nowMs,
            });
            if (!res.ok) {
              throw new Error(res.error || 'Scheduled publish transition failed.');
            }
            return 'completed';
          },
        });
        if (outcome === 'executed') summary.publishedScheduled += 1;
        else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
        else summary.failedJobs += 1;
      }
    }

    // 2. Activate Upcoming Offers / Events when startsAt arrives
    if (item.lifecycleStatus === 'upcoming' && item.startsAt) {
      const startMs = Date.parse(item.startsAt);
      if (!Number.isNaN(startMs) && startMs <= nowMs) {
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
              reason: 'Campaign or event start window reached.',
              nowMs,
            });
            if (!res.ok) throw new Error(res.error || 'Failed to activate upcoming item.');
            return 'completed';
          },
        });
        if (outcome === 'executed') summary.activatedUpcoming += 1;
        else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
        else summary.failedJobs += 1;
      }
    }

    // 3. Expire Temporary 24h Content (only temporary types with expiresAt)
    if (
      (item.contentType === 'temporary_photo' || item.contentType === 'service_availability') &&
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

    // 4. Expire Offers past expiresAt
    if (
      (item.contentType === 'special_offer' ||
        item.contentType === 'discount_campaign' ||
        item.contentType === 'service_promotion' ||
        item.contentType === 'wholesale_offer') &&
      (item.lifecycleStatus === 'active' || item.lifecycleStatus === 'published' || item.lifecycleStatus === 'upcoming') &&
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

    // 5. Expire Open Demands past expiresAt (never overrides fulfilled/completed)
    if (
      (item.category === 'demand' || item.contentType === 'service_request' || item.contentType === 'job_post') &&
      ['open', 'responses_received', 'under_negotiation', 'partially_fulfilled'].includes(item.lifecycleStatus) &&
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
              reason: 'Demand request deadline reached.',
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

    // 6. Auto-archive expired items after retention window
    if (item.lifecycleStatus === 'expired' && item.expiresAt) {
      const expMs = Date.parse(item.expiresAt);
      if (!Number.isNaN(expMs) && expMs + AUTO_ARCHIVE_GRACE_MS <= nowMs) {
        const key = `auto_archive:${item.id}:${item.expiresAt}`;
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
              reason: 'Expired item moved to archive after retention period.',
              nowMs,
            });
            if (!res.ok) throw new Error(res.error || 'Failed to auto-archive content.');
            return 'completed';
          },
        });
        if (outcome === 'executed') summary.autoArchived += 1;
        else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
        else summary.failedJobs += 1;
      }
    }
  }

  // 7. Cleanup orphaned media past retention period
  const orphans = listOrphanedMediaRecords(nowMs - ORPHAN_MEDIA_RETENTION_MS);
  for (const media of orphans) {
    const key = `cleanup_orphaned_media:${media.id}`;
    const outcome = await runSingleJobWithIdempotency({
      jobType: 'cleanup_orphaned_media',
      contentId: media.contentId || null,
      idempotencyKey: key,
      nowMs,
      execute: async () => {
        deleteOrphanedMediaRecord(media.id);
        await appendActivityLog({
          contentId: media.contentId || 'orphan_media',
          actorUid: 'system:lifecycle_worker',
          action: 'media:cleanup_orphaned',
          metadata: { mediaId: media.id, url: media.url },
        });
        return 'completed';
      },
    });
    if (outcome === 'executed') summary.cleanedMedia += 1;
    else if (outcome === 'duplicate') summary.skippedDuplicates += 1;
  }

  return summary;
}

let schedulerTimer: NodeJS.Timeout | null = null;

export function startContentLifecycleScheduler(intervalMs = 60_000): void {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    void runContentLifecycleSweep(Date.now()).catch((err) => {
      logger.warn('content-lifecycle sweep notice', {
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }, intervalMs);
  schedulerTimer.unref?.();
}

export function stopContentLifecycleScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
