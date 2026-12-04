import {
  resolveEligibleSurfacesForContent,
  type DistributionSurface,
} from '../../../../packages/shared/src/contentPublishing.js';
import type { CanonicalContentRecord, ContentDistributionRecord } from '../content/contentTypes.js';

export function buildDistributionsForContent(
  record: CanonicalContentRecord,
  requestedSurfaces?: DistributionSurface[],
  nowMs: number = Date.now()
): ContentDistributionRecord[] {
  const eligible = resolveEligibleSurfacesForContent({
    contentType: record.contentType,
    visibility: record.visibility,
    lifecycleStatus: record.lifecycleStatus,
    moderationStatus: record.moderationStatus,
    expiresAt: record.expiresAt,
    nowMs,
  });

  const targetSurfaces =
    Array.isArray(requestedSurfaces) && requestedSurfaces.length > 0
      ? eligible.filter((s) => requestedSurfaces.includes(s))
      : eligible;

  const nowIso = new Date(nowMs).toISOString();
  const isTerminal =
    record.lifecycleStatus === 'expired' ||
    record.lifecycleStatus === 'fulfilled' ||
    record.lifecycleStatus === 'completed';

  const distStatus: ContentDistributionRecord['status'] =
    record.lifecycleStatus === 'archived' || record.lifecycleStatus === 'deleted'
      ? 'archived'
      : record.lifecycleStatus === 'scheduled'
        ? 'scheduled'
        : isTerminal
          ? 'expired'
          : eligible.length === 0
            ? 'suppressed'
            : 'active';

  return targetSurfaces.map((surface) => ({
    id: `dist_${record.id}_${surface}`,
    contentId: record.id,
    surface,
    status: distStatus,
    priorityScore: record.businessId ? 10 : 0,
    createdAt: record.createdAt || nowIso,
    updatedAt: nowIso,
  }));
}
