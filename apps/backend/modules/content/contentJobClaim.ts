import {
  claimInMemoryJobForTests,
  getContentDbClient,
  isProductionRuntime,
} from './contentRepository.js';
import { isUuidString } from '../../services/dbService.js';

export const DEFAULT_JOB_LEASE_TIMEOUT_MS = 5 * 60 * 1000;
export const MAX_JOB_ATTEMPTS = 5;

/**
 * Multi-worker safe atomic conditional job claim:
 * - Transitions pending|failed|stale-running -> running.
 * - Prevents concurrent workers from executing the same job.
 * - Recovers abandoned running jobs after lease timeout.
 * - Enforces bounded retries.
 */
export async function claimContentJobForExecution(
  jobId: string,
  nowMs: number = Date.now(),
  leaseTimeoutMs: number = DEFAULT_JOB_LEASE_TIMEOUT_MS,
  maxAttempts: number = MAX_JOB_ATTEMPTS
): Promise<boolean> {
  const db = getContentDbClient();

  if (db) {
    if (!isUuidString(jobId)) return false;

    const { data: current, error: readErr } = await db
      .from('content_jobs')
      .select('id, attempts, status, run_at, executed_at, created_at')
      .eq('id', jobId)
      .maybeSingle();

    if (readErr) {
      if (isProductionRuntime()) {
        throw new Error(`Database read failed (content_jobs.claimRead): ${readErr.message}`);
      }
      return false;
    }

    if (!current) return false;

    const runAtMs = current.run_at ? Date.parse(current.run_at) : NaN;
    const isPendingDue =
      current.status === 'pending' && (Number.isNaN(runAtMs) || runAtMs <= nowMs);
    const isRetryDue =
      current.status === 'failed' &&
      Number(current.attempts || 0) < maxAttempts &&
      (Number.isNaN(runAtMs) || runAtMs <= nowMs);

    const leaseRefMs = Date.parse(current.executed_at || current.created_at || '');
    const isStaleLease =
      current.status === 'running' &&
      Number(current.attempts || 0) < maxAttempts &&
      !Number.isNaN(leaseRefMs) &&
      leaseRefMs + leaseTimeoutMs <= nowMs;

    if (!isPendingDue && !isRetryDue && !isStaleLease) {
      return false;
    }

    const nextAttempts = Number(current.attempts || 0) + 1;
    const nowIso = new Date(nowMs).toISOString();

    const { data, error: updateErr } = await db
      .from('content_jobs')
      .update({
        status: 'running',
        attempts: nextAttempts,
        executed_at: nowIso,
      })
      .eq('id', jobId)
      .eq('status', current.status)
      .eq('attempts', current.attempts)
      .select('id')
      .maybeSingle();

    if (updateErr) {
      if (isProductionRuntime()) {
        throw new Error(`Database write failed (content_jobs.claim): ${updateErr.message}`);
      }
      return false;
    }

    return Boolean(data?.id);
  }

  if (isProductionRuntime()) {
    throw new Error('Database connection required in production (content_jobs.claim).');
  }

  const inMem = await claimInMemoryJobForTests({
    jobId,
    nowMs,
    leaseTimeoutMs,
    maxAttempts,
  });
  return Boolean(inMem);
}
