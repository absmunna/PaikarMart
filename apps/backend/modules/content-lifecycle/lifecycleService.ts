import type {
  ContentLifecycleStatus,
  ContentTypeDefinition,
  DistributionSurface,
} from '../../../../packages/shared/src/contentPublishing.js';
import {
  canTransitionLifecycleStatus,
  getContentTypeDefinition,
} from '../../../../packages/shared/src/contentPublishing.js';
import {
  appendActivityLog,
  findCanonicalContentById,
  markMediaRecordsOrphanedForContent,
  updateCanonicalContentRecord,
} from '../content/contentRepository.js';
import type { CanonicalContentRecord } from '../content/contentTypes.js';

export interface ComputedLifecycleTiming {
  lifecycleStatus: ContentLifecycleStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  startsAt: string | null;
  expiresAt: string | null;
}

export function computeInitialLifecycleTiming(params: {
  def: ContentTypeDefinition;
  mode: 'publish' | 'draft' | 'schedule';
  scheduledAt?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  nowMs?: number;
}): ComputedLifecycleTiming {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const startsAtIso =
    params.startsAt && !Number.isNaN(Date.parse(params.startsAt))
      ? new Date(Date.parse(params.startsAt)).toISOString()
      : null;

  let expiresAtIso: string | null = null;
  if (params.expiresAt && !Number.isNaN(Date.parse(params.expiresAt))) {
    expiresAtIso = new Date(Date.parse(params.expiresAt)).toISOString();
  } else if (params.def.allowExpiry && params.def.defaultDurationHours && params.mode !== 'draft') {
    const baseMs =
      params.mode === 'schedule' && params.scheduledAt && !Number.isNaN(Date.parse(params.scheduledAt))
        ? Date.parse(params.scheduledAt)
        : startsAtIso && Date.parse(startsAtIso) > nowMs
          ? Date.parse(startsAtIso)
          : nowMs;
    expiresAtIso = new Date(baseMs + params.def.defaultDurationHours * 60 * 60 * 1000).toISOString();
  }

  if (params.mode === 'draft') {
    return {
      lifecycleStatus: 'draft',
      scheduledAt: null,
      publishedAt: null,
      startsAt: startsAtIso,
      expiresAt: expiresAtIso,
    };
  }

  if (params.mode === 'schedule' && params.scheduledAt) {
    return {
      lifecycleStatus: 'scheduled',
      scheduledAt: new Date(Date.parse(params.scheduledAt)).toISOString(),
      publishedAt: null,
      startsAt: startsAtIso,
      expiresAt: expiresAtIso,
    };
  }

  // Immediate publish mode: check if startsAt is in the future for offers/events
  let lifecycleStatus: ContentLifecycleStatus = params.def.defaultPublishStatus;
  if (startsAtIso && Date.parse(startsAtIso) > nowMs + 15_000) {
    lifecycleStatus = 'upcoming';
  }

  return {
    lifecycleStatus,
    scheduledAt: null,
    publishedAt: nowIso,
    startsAt: startsAtIso || (params.def.category === 'commerce' || params.def.id === 'service_promotion' ? nowIso : null),
    expiresAt: expiresAtIso,
  };
}

export async function transitionContentLifecycle(
  paramOrId:
    | {
        record: CanonicalContentRecord;
        targetStatus: ContentLifecycleStatus;
        actorUid?: string | null;
        reason?: string | null;
        requestedSurfaces?: DistributionSurface[];
        scheduledAt?: string | null;
        expiresAt?: string | null;
        nowMs?: number;
      }
    | string,
  targetStatusArg?: ContentLifecycleStatus,
  actorUidArg?: string | null,
  reasonArg?: string | null
): Promise<CanonicalContentRecord & { ok: boolean; content?: CanonicalContentRecord; error?: string }> {
  let record: CanonicalContentRecord;
  let targetStatus: ContentLifecycleStatus;
  let actorUid: string | null = null;
  let reason: string | null = null;
  let requestedSurfaces: DistributionSurface[] | undefined = undefined;
  let scheduledAt: string | null | undefined = null;
  let expiresAt: string | null | undefined = null;
  let nowMs = Date.now();
  const isPositional = typeof paramOrId === 'string';

  if (typeof paramOrId === 'string') {
    const found = await findCanonicalContentById(paramOrId);
    if (!found) {
      throw new Error(`Content with ID "${paramOrId}" not found.`);
    }
    record = found;
    targetStatus = targetStatusArg!;
    actorUid = actorUidArg || null;
    reason = reasonArg || null;
  } else {
    record = paramOrId.record;
    targetStatus = paramOrId.targetStatus;
    actorUid = paramOrId.actorUid || null;
    reason = paramOrId.reason || null;
    requestedSurfaces = paramOrId.requestedSurfaces;
    scheduledAt = paramOrId.scheduledAt;
    expiresAt = paramOrId.expiresAt;
    nowMs = paramOrId.nowMs ?? Date.now();
  }

  const fromStatus = record.lifecycleStatus;

  if (!canTransitionLifecycleStatus(fromStatus, targetStatus)) {
    if (isPositional) {
      throw new Error(`Invalid lifecycle transition from "${fromStatus}" to "${targetStatus}".`);
    }
    return {
      ok: false,
      error: `Cannot transition content from "${fromStatus}" to "${targetStatus}".`,
    } as any;
  }

  const nowIso = new Date(nowMs).toISOString();
  const def = getContentTypeDefinition(record.contentType);

  record.lifecycleStatus = targetStatus;

  if (targetStatus === 'scheduled' && scheduledAt) {
    const schedMs = Date.parse(scheduledAt);
    if (Number.isNaN(schedMs) || schedMs <= nowMs) {
      if (isPositional) throw new Error('Scheduled time must be in the future.');
      return { ok: false, error: 'Scheduled time must be in the future.' } as any;
    }
    record.scheduledAt = new Date(schedMs).toISOString();
  }

  if (
    (targetStatus === 'published' || targetStatus === 'active' || targetStatus === 'open') &&
    !record.publishedAt
  ) {
    record.publishedAt = nowIso;
    record.scheduledAt = null;
    if (!record.expiresAt && def?.allowExpiry && def.defaultDurationHours) {
      record.expiresAt = new Date(nowMs + def.defaultDurationHours * 60 * 60 * 1000).toISOString();
    }
  }

  if (expiresAt && !Number.isNaN(Date.parse(expiresAt))) {
    record.expiresAt = new Date(Date.parse(expiresAt)).toISOString();
  }

  if (targetStatus === 'fulfilled' || targetStatus === 'completed') {
    record.completedAt = nowIso;
  }

  if (targetStatus === 'archived') {
    record.archivedAt = nowIso;
  }

  if (targetStatus === 'deleted') {
    record.deletedAt = nowIso;
    markMediaRecordsOrphanedForContent(record.id);
  }

  const updated = await updateCanonicalContentRecord(record, requestedSurfaces);

  await appendActivityLog({
    contentId: record.id,
    actorUid: actorUid || 'system',
    action: `lifecycle:${targetStatus}`,
    fromStatus,
    toStatus: targetStatus,
    reason: reason || null,
  });

  return Object.assign(updated, { ok: true, content: updated });
}
