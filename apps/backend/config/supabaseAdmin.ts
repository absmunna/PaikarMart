import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import { backendEnv } from './env.js';

/**
 * Newer @supabase/supabase-js initializes Realtime on createClient().
 * Node 20 has no global WebSocket → crash on Render unless we:
 *  - run Node 22+, or
 *  - pass the `ws` package as realtime transport (server-safe).
 * Backend paths use REST/PostgREST; realtime is not required at boot.
 */
const nodeRealtimeOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  realtime: {
    transport: ws as unknown as typeof WebSocket,
  },
};

const hasValidSupabaseUrl = Boolean(
  backendEnv.supabaseUrl && !backendEnv.supabaseUrl.includes('xyzcompany')
);

export const supabase =
  hasValidSupabaseUrl && backendEnv.supabaseAnonKey
    ? createClient(backendEnv.supabaseUrl, backendEnv.supabaseAnonKey, nodeRealtimeOptions)
    : null;

/** Server-only client for Firebase-verified profile synchronization & authoritative reads. */
export const supabaseAdmin =
  hasValidSupabaseUrl && backendEnv.supabaseServiceRoleKey
    ? createClient(backendEnv.supabaseUrl, backendEnv.supabaseServiceRoleKey, nodeRealtimeOptions)
    : null;
