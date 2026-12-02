import { isLiveDatabaseConfigured } from '../../config/env.js';
import { isUuidString, supabaseAdmin } from '../../services/dbService.js';

function shouldUseSupabase(): boolean {
  return Boolean(supabaseAdmin && isLiveDatabaseConfigured());
}

function assertDbWriteOk(context: string, error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  throw new Error(`Database write failed (${context}): ${message}`);
}

/** Atomic claim: pending|failed -> running (multi-worker safe). */
export async function claimContentJobForExecution(jobId: string): Promise<boolean> {
  if (shouldUseSupabase() && supabaseAdmin && isUuidString(jobId)) {
    const { data: current } = await supabaseAdmin
      .from('content_jobs')
      .select('id, attempts, status')
      .eq('id', jobId)
      .maybeSingle();
    if (!current || !['pending', 'failed'].includes(String(current.status))) {
      return false;
    }
    const nextAttempts = Number(current.attempts || 0) + 1;
    const { data, error } = await supabaseAdmin
      .from('content_jobs')
      .update({ status: 'running', attempts: nextAttempts })
      .eq('id', jobId)
      .eq('status', current.status)
      .select('id')
      .maybeSingle();
    if (error) assertDbWriteOk('content_jobs.claim', error);
    return Boolean(data?.id);
  }
  return true;
}
