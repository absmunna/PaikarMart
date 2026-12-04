import { isLiveDatabaseConfigured } from '../../../config/env.js';
import { supabaseAdmin } from '../../../services/dbService.js';
import { logger } from '../../../services/logger.js';
import { decryptApiKey, encryptApiKey } from './credentialVault.js';
import { verifyBusinessContextAccess } from '../../content-permissions/permissionService.js';

function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.CONTENT_REQUIRE_DB === 'true';
}

export type AiProviderId = 'gemini' | 'openai' | 'anthropic';
export type AiConnectionScope = 'personal' | 'business';
export type AiPreferredProvider = 'auto' | AiProviderId;

export interface AiPortalCatalogItem {
  portalId: string;
  portalNameEn: string;
  portalNameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  category: 'utility' | 'commerce' | 'community' | 'services';
  defaultAllowed: boolean;
}

export const AI_PORTAL_CATALOG: AiPortalCatalogItem[] = [
  {
    portalId: 'ai-studio',
    portalNameEn: 'AI & Maps Studio',
    portalNameBn: 'এআই ও ম্যাপস স্টুডিও',
    descriptionEn: 'Image polish, Maps grounding, search research, and voice studio.',
    descriptionBn: 'ইমেজ পলিশ, ম্যাপস গ্রাউন্ডিং, সার্চ রিসার্চ ও ভয়েস স্টুডিও।',
    category: 'utility',
    defaultAllowed: true,
  },
  {
    portalId: 'seller-central',
    portalNameEn: 'Seller Central & Inventory',
    portalNameBn: 'সেলার সেন্ট্রাল ও ইনভেন্টরি',
    descriptionEn: 'Catalog descriptions, PMIN matching, and merchant copilot tips.',
    descriptionBn: 'ক্যাটালগ বিবরণ, পিএমআইএন ম্যাচিং ও মার্চেন্ট কোপাইলট।',
    category: 'utility',
    defaultAllowed: true,
  },
  {
    portalId: 'retail-portal',
    portalNameEn: 'Retail Marketplace',
    portalNameBn: 'রিটেইল মার্কেটপ্লেস',
    descriptionEn: 'Product comparison insights, Q&A answers, and smart search.',
    descriptionBn: 'পণ্য তুলনা, প্রশ্নোত্তর ও স্মার্ট সার্চ সহায়তা।',
    category: 'commerce',
    defaultAllowed: true,
  },
  {
    portalId: 'wholesale-portal',
    portalNameEn: 'Wholesale & B2B RFQ',
    portalNameBn: 'হোলসেল ও বিটুবি আরএফকিউ',
    descriptionEn: 'Bulk quote negotiation guidance and supplier sourcing.',
    descriptionBn: 'বাল্ক দরদাম পরামর্শ ও সাপ্লায়ার সোর্সিং।',
    category: 'commerce',
    defaultAllowed: true,
  },
  {
    portalId: 'messages',
    portalNameEn: 'Messages & Live Co-Pilot',
    portalNameBn: 'মেসেজ ও লাইভ কো-পাইলট',
    descriptionEn: 'Reply drafting, bilingual BN/EN translation, and thread summaries.',
    descriptionBn: 'রিপ্লাই ড্রাফট, বাংলা-ইংরেজি অনুবাদ ও চ্যাট সারাংশ।',
    category: 'community',
    defaultAllowed: true,
  },
  {
    portalId: 'community-feed',
    portalNameEn: 'Community & Creator Studio',
    portalNameBn: 'কমিউনিটি ও ক্রিয়েটর স্টুডিও',
    descriptionEn: 'Post captions, safety screening, and creator content assistance.',
    descriptionBn: 'পোস্ট ক্যাপশন, সেফটি স্ক্রিনিং ও ক্রিয়েটর সহায়তা।',
    category: 'community',
    defaultAllowed: false,
  },
  {
    portalId: 'composer-ai',
    portalNameEn: 'Universal Composer AI',
    portalNameBn: 'ইউনিভার্সাল কম্পোজার AI',
    descriptionEn: 'Context-aware post drafting, polishing, bilingual EN/BN translation, and tag suggestions.',
    descriptionBn: 'কম্পোজারের ভেতর ড্রাফট তৈরি, ভাষা উন্নয়ন, বাংলা-ইংরেজি অনুবাদ ও ট্যাগ পরামর্শ।',
    category: 'community',
    defaultAllowed: true,
  },
  {
    portalId: 'services-portal',
    portalNameEn: 'Local Services & Bookings',
    portalNameBn: 'লোকাল সার্ভিসেস ও বুকিং',
    descriptionEn: 'Technician matching and service scope recommendations.',
    descriptionBn: 'টেকনিশিয়ান ম্যাচিং ও সার্ভিস পরামর্শ।',
    category: 'services',
    defaultAllowed: false,
  },
  {
    portalId: 'transit-logistics',
    portalNameEn: 'Transit & Fleet Logistics',
    portalNameBn: 'ট্রানজিট ও ফ্লিট লজিস্টিকস',
    descriptionEn: 'Route planning, freight tariff estimation, and dispatch notes.',
    descriptionBn: 'রুট প্ল্যানিং, ভাড়া হিসাব ও ডিসপ্যাচ নোট।',
    category: 'services',
    defaultAllowed: false,
  },
];

export const VALID_PORTAL_IDS = new Set(AI_PORTAL_CATALOG.map((p) => p.portalId));

export interface AiConnectionProjection {
  id: string;
  provider_id: AiProviderId;
  connection_name: string;
  scope: AiConnectionScope;
  is_enabled: boolean;
  last_tested_at: string | null;
  test_status: 'success' | 'failed' | 'pending';
  created_at: string;
  updated_at: string;
  keyHint: string;
}

export interface AiPortalPermissionRecord {
  portalId: string;
  portalNameEn: string;
  portalNameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  category: AiPortalCatalogItem['category'];
  allowed: boolean;
  preferredProvider: AiPreferredProvider;
  platformAiConsent: boolean;
  platformConsentAt?: string | null;
  updatedAt: string | null;
}

interface StoredMemoryConnection extends AiConnectionProjection {
  owner_id: string;
  encrypted_api_key: string;
  iv: string;
}

const memoryConnectionsByUser = new Map<string, StoredMemoryConnection[]>();
const memoryPermissionsByUser = new Map<
  string,
  Map<
    string,
    {
      allowed: boolean;
      preferredProvider: AiPreferredProvider;
      platformAiConsent: boolean;
      platformConsentAt?: string | null;
      updatedAt: string;
    }
  >
>();
const memoryUsageByUser = new Map<
  string,
  Array<{
    id: string;
    portal_id: string;
    provider_id: string;
    model_id: string;
    feature_name: string;
    input_tokens: number;
    output_tokens: number;
    estimated_cost_usd: number;
    billing_owner?: 'user_byok' | 'business_byok' | 'platform';
    business_id?: string | null;
    created_at: string;
  }>
>();

export function normalizeProviderId(raw: unknown): AiProviderId | null {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'gemini' || val === 'google-gemini') return 'gemini';
  if (val === 'openai') return 'openai';
  if (val === 'anthropic' || val === 'claude') return 'anthropic';
  return null;
}

export function normalizeScope(raw: unknown): AiConnectionScope {
  return String(raw || '').trim().toLowerCase() === 'business' ? 'business' : 'personal';
}

export function normalizePreferredProvider(raw: unknown): AiPreferredProvider {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'auto' || !val) return 'auto';
  return normalizeProviderId(val) || 'auto';
}

function toProjection(row: StoredMemoryConnection): AiConnectionProjection {
  return {
    id: row.id,
    provider_id: row.provider_id,
    connection_name: row.connection_name,
    scope: row.scope,
    is_enabled: row.is_enabled,
    last_tested_at: row.last_tested_at,
    test_status: row.test_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    keyHint: row.keyHint,
  };
}

function shouldUseSupabase(): boolean {
  return Boolean(supabaseAdmin && isLiveDatabaseConfigured());
}

async function ensureProviderSeedRow(providerId: AiProviderId): Promise<void> {
  if (!supabaseAdmin) return;
  const names: Record<AiProviderId, string> = {
    gemini: 'Google Gemini',
    openai: 'OpenAI ChatGPT',
    anthropic: 'Anthropic Claude',
  };
  await supabaseAdmin.from('ai_providers').upsert(
    {
      id: providerId,
      name: names[providerId],
      provider_type: 'byok',
      is_active: true,
    },
    { onConflict: 'id' }
  );
}

export async function listUserAiConnections(uid: string): Promise<AiConnectionProjection[]> {
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('ai_provider_connections')
        .select('id, provider_id, connection_name, scope, is_enabled, last_tested_at, test_status, created_at, updated_at')
        .eq('owner_id', uid)
        .order('created_at', { ascending: false });

      if (error) {
        if (isProductionRuntime()) {
          throw new Error(`Database read failed (ai_provider_connections.list): ${error.message}`);
        }
      } else if (Array.isArray(data)) {
        const withHints = await Promise.all(
          data.map(async (conn: any) => {
            const { data: secret } = await supabaseAdmin!
              .from('ai_connection_secrets')
              .select('key_hint')
              .eq('connection_id', conn.id)
              .maybeSingle();

            return {
              id: String(conn.id),
              provider_id: normalizeProviderId(conn.provider_id) || 'gemini',
              connection_name: String(conn.connection_name || 'AI Key'),
              scope: normalizeScope(conn.scope),
              is_enabled: Boolean(conn.is_enabled),
              last_tested_at: conn.last_tested_at ? String(conn.last_tested_at) : null,
              test_status: (conn.test_status || 'pending') as AiConnectionProjection['test_status'],
              created_at: String(conn.created_at || new Date().toISOString()),
              updated_at: String(conn.updated_at || conn.created_at || new Date().toISOString()),
              keyHint: String(secret?.key_hint || '****key'),
            };
          })
        );
        return withHints;
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.listUserAiConnections supabase fallback', { error: err?.message });
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_provider_connections.list).');
  }

  return (memoryConnectionsByUser.get(uid) || []).map(toProjection);
}

export async function createUserAiConnection(params: {
  uid: string;
  providerId: AiProviderId;
  apiKey: string;
  connectionName: string;
  scope: AiConnectionScope;
}): Promise<AiConnectionProjection> {
  const { uid, providerId, apiKey, connectionName, scope } = params;
  const nowIso = new Date().toISOString();
  const connectionId = `conn_${uid.slice(0, 12)}_${providerId}_${Date.now()}`;
  const { encryptedKey, iv, keyHint } = encryptApiKey(apiKey);

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      await ensureProviderSeedRow(providerId);

      const { error: connErr } = await supabaseAdmin.from('ai_provider_connections').upsert({
        id: connectionId,
        owner_type: 'user',
        owner_id: uid,
        provider_id: providerId,
        connection_name: connectionName,
        scope,
        is_enabled: true,
        test_status: 'pending',
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (connErr) throw connErr;

      const { error: secretErr } = await supabaseAdmin.from('ai_connection_secrets').upsert({
        connection_id: connectionId,
        encrypted_api_key: encryptedKey,
        iv,
        key_hint: keyHint,
      });

      if (secretErr) {
        try {
          await supabaseAdmin
            .from('ai_provider_connections')
            .delete()
            .eq('id', connectionId)
            .eq('owner_id', uid);
        } catch {
          // Best-effort rollback of orphaned connection row
        }
        throw secretErr;
      }

      await supabaseAdmin.from('ai_audit_logs').insert({
        id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        user_id: uid,
        action: 'CONNECT_AI_PROVIDER',
        provider_id: providerId,
        details: { connectionName, scope, keyHint },
      });

      return {
        id: connectionId,
        provider_id: providerId,
        connection_name: connectionName,
        scope,
        is_enabled: true,
        last_tested_at: null,
        test_status: 'pending',
        created_at: nowIso,
        updated_at: nowIso,
        keyHint,
      };
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.createUserAiConnection supabase fallback', { error: err?.message });
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_provider_connections.create).');
  }

  const record: StoredMemoryConnection = {
    id: connectionId,
    owner_id: uid,
    provider_id: providerId,
    connection_name: connectionName,
    scope,
    is_enabled: true,
    last_tested_at: null,
    test_status: 'pending',
    created_at: nowIso,
    updated_at: nowIso,
    keyHint,
    encrypted_api_key: encryptedKey,
    iv,
  };
  const existing = memoryConnectionsByUser.get(uid) || [];
  memoryConnectionsByUser.set(uid, [record, ...existing]);
  return toProjection(record);
}

export async function updateUserAiConnection(params: {
  uid: string;
  connectionId: string;
  isEnabled?: boolean;
  connectionName?: string;
  scope?: AiConnectionScope;
}): Promise<AiConnectionProjection | null> {
  const { uid, connectionId, isEnabled, connectionName, scope } = params;
  const nowIso = new Date().toISOString();

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const updates: Record<string, any> = { updated_at: nowIso };
      if (typeof isEnabled === 'boolean') updates.is_enabled = isEnabled;
      if (typeof connectionName === 'string' && connectionName.trim()) {
        updates.connection_name = connectionName.trim().slice(0, 80);
      }
      if (scope) updates.scope = scope;

      const { data, error } = await supabaseAdmin
        .from('ai_provider_connections')
        .update(updates)
        .eq('id', connectionId)
        .eq('owner_id', uid)
        .select('id, provider_id, connection_name, scope, is_enabled, last_tested_at, test_status, created_at, updated_at')
        .maybeSingle();

      if (error) {
        if (isProductionRuntime()) {
          throw new Error(`Database write failed (ai_provider_connections.update): ${error.message}`);
        }
      } else {
        if (!data) return null;
        const { data: secret } = await supabaseAdmin
          .from('ai_connection_secrets')
          .select('key_hint')
          .eq('connection_id', connectionId)
          .maybeSingle();

        return {
          id: String(data.id),
          provider_id: normalizeProviderId(data.provider_id) || 'gemini',
          connection_name: String(data.connection_name),
          scope: normalizeScope(data.scope),
          is_enabled: Boolean(data.is_enabled),
          last_tested_at: data.last_tested_at ? String(data.last_tested_at) : null,
          test_status: (data.test_status || 'pending') as AiConnectionProjection['test_status'],
          created_at: String(data.created_at),
          updated_at: String(data.updated_at),
          keyHint: String(secret?.key_hint || '****key'),
        };
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.updateUserAiConnection supabase fallback', { error: err?.message });
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_provider_connections.update).');
  }

  const list = memoryConnectionsByUser.get(uid) || [];
  const target = list.find((c) => c.id === connectionId);
  if (!target) return null;

  if (typeof isEnabled === 'boolean') target.is_enabled = isEnabled;
  if (typeof connectionName === 'string' && connectionName.trim()) {
    target.connection_name = connectionName.trim().slice(0, 80);
  }
  if (scope) target.scope = scope;
  target.updated_at = nowIso;
  return toProjection(target);
}

export async function getDecryptedUserAiConnection(params: {
  uid: string;
  connectionId: string;
}): Promise<{ providerId: AiProviderId; apiKey: string } | null> {
  const { uid, connectionId } = params;

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data: conn, error: connErr } = await supabaseAdmin
        .from('ai_provider_connections')
        .select('id, provider_id')
        .eq('id', connectionId)
        .eq('owner_id', uid)
        .maybeSingle();

      if (connErr && isProductionRuntime()) {
        throw new Error(`Database read failed (ai_provider_connections.get): ${connErr.message}`);
      }

      if (conn) {
        const { data: secret, error: secretErr } = await supabaseAdmin
          .from('ai_connection_secrets')
          .select('encrypted_api_key, iv')
          .eq('connection_id', connectionId)
          .maybeSingle();

        if (secretErr && isProductionRuntime()) {
          throw new Error(`Database read failed (ai_connection_secrets.get): ${secretErr.message}`);
        }
        if (!secret) return null;
        return {
          providerId: normalizeProviderId(conn.provider_id) || 'gemini',
          apiKey: decryptApiKey(secret.encrypted_api_key, secret.iv),
        };
      }
      if (!connErr) return null;
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.getDecryptedUserAiConnection supabase fallback', { error: err?.message });
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_provider_connections.decrypt).');
  }

  const list = memoryConnectionsByUser.get(uid) || [];
  const target = list.find((c) => c.id === connectionId);
  if (!target) return null;
  return {
    providerId: target.provider_id,
    apiKey: decryptApiKey(target.encrypted_api_key, target.iv),
  };
}

export async function recordConnectionTestResult(params: {
  uid: string;
  connectionId: string;
  status: 'success' | 'failed';
}): Promise<void> {
  const nowIso = new Date().toISOString();

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { error } = await supabaseAdmin
        .from('ai_provider_connections')
        .update({ test_status: params.status, last_tested_at: nowIso, updated_at: nowIso })
        .eq('id', params.connectionId)
        .eq('owner_id', params.uid);
      if (error && isProductionRuntime()) {
        throw new Error(`Database write failed (ai_provider_connections.test): ${error.message}`);
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_provider_connections.test).');
  }

  const list = memoryConnectionsByUser.get(params.uid) || [];
  const target = list.find((c) => c.id === params.connectionId);
  if (target) {
    target.test_status = params.status;
    target.last_tested_at = nowIso;
    target.updated_at = nowIso;
  }
}

export async function deleteUserAiConnection(uid: string, connectionId: string): Promise<boolean> {
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('ai_provider_connections')
        .delete()
        .eq('id', connectionId)
        .eq('owner_id', uid)
        .select('id');
      if (error) {
        if (isProductionRuntime()) {
          throw new Error(`Database delete failed (ai_provider_connections.delete): ${error.message}`);
        }
      } else {
        return Array.isArray(data) && data.length > 0;
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.deleteUserAiConnection supabase fallback', { error: err?.message });
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_provider_connections.delete).');
  }

  const list = memoryConnectionsByUser.get(uid) || [];
  const next = list.filter((c) => c.id !== connectionId);
  const removed = next.length !== list.length;
  memoryConnectionsByUser.set(uid, next);
  return removed;
}

export async function listUserPortalPermissions(uid: string): Promise<AiPortalPermissionRecord[]> {
  let overrides = new Map<
    string,
    {
      allowed: boolean;
      preferredProvider: AiPreferredProvider;
      platformAiConsent: boolean;
      platformConsentAt?: string | null;
      updatedAt: string | null;
    }
  >();

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      let { data, error } = await supabaseAdmin
        .from('ai_portal_permissions')
        .select('portal_id, allowed, preferred_provider, platform_ai_consent, platform_consent_at, updated_at')
        .eq('user_id', uid);

      if (error && (error.code === '42703' || String(error.message).includes('column'))) {
        const fallback = await supabaseAdmin
          .from('ai_portal_permissions')
          .select('portal_id, allowed, preferred_provider, updated_at')
          .eq('user_id', uid);
        data = fallback.data as any;
        error = fallback.error;
      }

      if (error && isProductionRuntime()) {
        throw new Error(`Database read failed (ai_portal_permissions.list): ${error.message}`);
      }

      if (!error && Array.isArray(data)) {
        for (const row of data) {
          overrides.set(String(row.portal_id), {
            allowed: Boolean(row.allowed),
            preferredProvider: normalizePreferredProvider(row.preferred_provider),
            platformAiConsent: Boolean(row.platform_ai_consent),
            platformConsentAt: row.platform_consent_at ? String(row.platform_consent_at) : null,
            updatedAt: row.updated_at ? String(row.updated_at) : null,
          });
        }
        return AI_PORTAL_CATALOG.map((item) => {
          const override = overrides.get(item.portalId);
          return {
            portalId: item.portalId,
            portalNameEn: item.portalNameEn,
            portalNameBn: item.portalNameBn,
            descriptionEn: item.descriptionEn,
            descriptionBn: item.descriptionBn,
            category: item.category,
            allowed: override ? override.allowed : item.defaultAllowed,
            preferredProvider: override ? override.preferredProvider : 'auto',
            platformAiConsent: override ? override.platformAiConsent : false,
            platformConsentAt: override ? override.platformConsentAt : null,
            updatedAt: override ? override.updatedAt : null,
          };
        });
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.listUserPortalPermissions supabase fallback', { error: err?.message });
    }
  } else if (isProductionRuntime()) {
    throw new Error('Database connection required in production (ai_portal_permissions.list).');
  }

  const mem = memoryPermissionsByUser.get(uid);
  if (mem) {
    for (const [k, v] of mem.entries()) {
      overrides.set(k, v);
    }
  }

  return AI_PORTAL_CATALOG.map((item) => {
    const override = overrides.get(item.portalId);
    return {
      portalId: item.portalId,
      portalNameEn: item.portalNameEn,
      portalNameBn: item.portalNameBn,
      descriptionEn: item.descriptionEn,
      descriptionBn: item.descriptionBn,
      category: item.category,
      allowed: override ? override.allowed : item.defaultAllowed,
      preferredProvider: override ? override.preferredProvider : 'auto',
      platformAiConsent: override ? override.platformAiConsent : false,
      platformConsentAt: override ? override.platformConsentAt : null,
      updatedAt: override ? override.updatedAt : null,
    };
  });
}

export async function upsertUserPortalPermission(params: {
  uid: string;
  portalId: string;
  allowed: boolean;
  preferredProvider?: AiPreferredProvider;
  platformAiConsent?: boolean;
}): Promise<AiPortalPermissionRecord | null> {
  if (!VALID_PORTAL_IDS.has(params.portalId)) return null;
  const nowIso = new Date().toISOString();
  const preferredProvider = normalizePreferredProvider(params.preferredProvider);
  const platformAiConsent = Boolean(params.platformAiConsent);

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const payload: Record<string, any> = {
        user_id: params.uid,
        portal_id: params.portalId,
        allowed: params.allowed,
        preferred_provider: preferredProvider,
        platform_ai_consent: platformAiConsent,
        platform_consent_at: platformAiConsent ? nowIso : null,
        updated_at: nowIso,
      };

      let { error } = await supabaseAdmin.from('ai_portal_permissions').upsert(
        payload,
        { onConflict: 'user_id,portal_id' }
      );

      if (error && (error.code === '42703' || String(error.message).includes('column'))) {
        delete payload.platform_ai_consent;
        delete payload.platform_consent_at;
        const retry = await supabaseAdmin.from('ai_portal_permissions').upsert(
          payload,
          { onConflict: 'user_id,portal_id' }
        );
        error = retry.error;
      }

      if (error) {
        if (isProductionRuntime()) {
          throw new Error(`Database write failed (ai_portal_permissions.upsert): ${error.message}`);
        }
        logger.warn('aiConnectRepository.upsertUserPortalPermission supabase error', { error: error.message });
      } else {
        await supabaseAdmin.from('ai_audit_logs').insert({
          id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          user_id: params.uid,
          action: 'UPDATE_PORTAL_AI_PERMISSION',
          provider_id: preferredProvider === 'auto' ? null : preferredProvider,
          details: { portalId: params.portalId, allowed: params.allowed, preferredProvider, platformAiConsent },
        });
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.upsertUserPortalPermission supabase fallback', { error: err?.message });
    }
  }

  let userMap = memoryPermissionsByUser.get(params.uid);
  if (!userMap) {
    userMap = new Map();
    memoryPermissionsByUser.set(params.uid, userMap);
  }
  userMap.set(params.portalId, {
    allowed: params.allowed,
    preferredProvider,
    platformAiConsent,
    platformConsentAt: platformAiConsent ? nowIso : null,
    updatedAt: nowIso,
  });

  const catalogItem = AI_PORTAL_CATALOG.find((p) => p.portalId === params.portalId)!;
  return {
    portalId: catalogItem.portalId,
    portalNameEn: catalogItem.portalNameEn,
    portalNameBn: catalogItem.portalNameBn,
    descriptionEn: catalogItem.descriptionEn,
    descriptionBn: catalogItem.descriptionBn,
    category: catalogItem.category,
    allowed: params.allowed,
    preferredProvider,
    platformAiConsent,
    platformConsentAt: platformAiConsent ? nowIso : null,
    updatedAt: nowIso,
  };
}

export async function resolveActiveByokKeyForPortal(params: {
  uid: string;
  portalId: string;
  requestedProvider?: AiProviderId;
  businessId?: string | null;
  auth?: any;
}): Promise<{
  allowed: boolean;
  providerId: AiProviderId;
  apiKey?: string;
  billingOwner?: 'user_byok' | 'business_byok' | 'platform';
  businessId?: string | null;
  platformAiConsent: boolean;
}> {
  const permissions = await listUserPortalPermissions(params.uid);
  const portalPerm = permissions.find((p) => p.portalId === params.portalId);
  const platformAiConsent = Boolean(portalPerm?.platformAiConsent);

  if (portalPerm && !portalPerm.allowed) {
    return {
      allowed: false,
      providerId: params.requestedProvider || 'gemini',
      platformAiConsent,
    };
  }

  const effectiveProvider: AiProviderId =
    portalPerm && portalPerm.preferredProvider !== 'auto'
      ? portalPerm.preferredProvider
      : params.requestedProvider || 'gemini';

  // 1. If business context specified, verify business access before using business BYOK key
  if (params.businessId && params.businessId.trim()) {
    const cleanBizId = params.businessId.trim();
    const bizCheck = await verifyBusinessContextAccess(params.auth || params.uid, cleanBizId);
    if (!bizCheck.allowed) {
      throw new Error(bizCheck.reason || 'Forbidden: Unauthorized business AI access context.');
    }

    if (shouldUseSupabase() && supabaseAdmin) {
      try {
        const { data: conn, error: connErr } = await supabaseAdmin
          .from('ai_provider_connections')
          .select('id')
          .eq('owner_type', 'business')
          .eq('owner_id', cleanBizId)
          .eq('provider_id', effectiveProvider)
          .eq('is_enabled', true)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (connErr && isProductionRuntime()) {
          throw new Error(`Database read failed (ai_provider_connections.business): ${connErr.message}`);
        }

        if (conn?.id) {
          const { data: secret, error: secErr } = await supabaseAdmin
            .from('ai_connection_secrets')
            .select('encrypted_api_key, iv')
            .eq('connection_id', conn.id)
            .maybeSingle();

          if (secErr && isProductionRuntime()) {
            throw new Error(`Database read failed (ai_connection_secrets.business): ${secErr.message}`);
          }

          if (secret?.encrypted_api_key && secret?.iv) {
            return {
              allowed: true,
              providerId: effectiveProvider,
              apiKey: decryptApiKey(secret.encrypted_api_key, secret.iv),
              billingOwner: 'business_byok',
              businessId: cleanBizId,
              platformAiConsent,
            };
          }
        }
      } catch (err: any) {
        if (isProductionRuntime()) throw err;
      }
    }

    const bizMemConn = (memoryConnectionsByUser.get(cleanBizId) || []).find(
      (c) => c.scope === 'business' && c.provider_id === effectiveProvider && c.is_enabled
    );
    if (bizMemConn) {
      return {
        allowed: true,
        providerId: effectiveProvider,
        apiKey: decryptApiKey(bizMemConn.encrypted_api_key, bizMemConn.iv),
        billingOwner: 'business_byok',
        businessId: cleanBizId,
        platformAiConsent,
      };
    }
  }

  // 2. Personal BYOK key
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data: conn, error: connErr } = await supabaseAdmin
        .from('ai_provider_connections')
        .select('id')
        .eq('owner_id', params.uid)
        .eq('provider_id', effectiveProvider)
        .eq('is_enabled', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (connErr && isProductionRuntime()) {
        throw new Error(`Database read failed (ai_provider_connections.user): ${connErr.message}`);
      }

      if (conn?.id) {
        const { data: secret, error: secErr } = await supabaseAdmin
          .from('ai_connection_secrets')
          .select('encrypted_api_key, iv')
          .eq('connection_id', conn.id)
          .maybeSingle();

        if (secErr && isProductionRuntime()) {
          throw new Error(`Database read failed (ai_connection_secrets.user): ${secErr.message}`);
        }

        if (secret?.encrypted_api_key && secret?.iv) {
          return {
            allowed: true,
            providerId: effectiveProvider,
            apiKey: decryptApiKey(secret.encrypted_api_key, secret.iv),
            billingOwner: 'user_byok',
            platformAiConsent,
          };
        }
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
    }
  }

  const memConn = (memoryConnectionsByUser.get(params.uid) || []).find(
    (c) => c.provider_id === effectiveProvider && c.is_enabled
  );
  if (memConn) {
    return {
      allowed: true,
      providerId: effectiveProvider,
      apiKey: decryptApiKey(memConn.encrypted_api_key, memConn.iv),
      billingOwner: 'user_byok',
      platformAiConsent,
    };
  }

  return {
    allowed: true,
    providerId: effectiveProvider,
    platformAiConsent,
  };
}

export async function getUserAiUsageSummary(uid: string) {
  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('ai_usage_ledger')
        .select('id, portal_id, provider_id, model_id, feature_name, input_tokens, output_tokens, estimated_cost_usd, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error && isProductionRuntime()) {
        throw new Error(`Database read failed (ai_usage_ledger.summary): ${error.message}`);
      }

      if (!error && Array.isArray(data)) {
        const totalTokens = data.reduce(
          (sum, item: any) => sum + Number(item.input_tokens || 0) + Number(item.output_tokens || 0),
          0
        );
        return {
          usage: data,
          totalTokens,
          dailyLimit: 100000,
        };
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
    }
  }

  const memUsage = memoryUsageByUser.get(uid) || [];
  const totalTokens = memUsage.reduce((sum, item) => sum + item.input_tokens + item.output_tokens, 0);
  return {
    usage: memUsage,
    totalTokens,
    dailyLimit: 100000,
  };
}

export async function logUserAiUsage(params: {
  uid: string;
  portalId: string;
  providerId: string;
  modelId: string;
  featureName: string;
  inputTokens: number;
  outputTokens: number;
  billingOwner?: 'user_byok' | 'business_byok' | 'platform';
  businessId?: string | null;
}): Promise<void> {
  const inCostPerM = params.providerId === 'anthropic' ? 0.80 : params.providerId === 'openai' ? 0.15 : 0.10;
  const outCostPerM = params.providerId === 'anthropic' ? 4.00 : params.providerId === 'openai' ? 0.60 : 0.40;
  const calculatedCost = Number(
    (((params.inputTokens * inCostPerM) + (params.outputTokens * outCostPerM)) / 1_000_000).toFixed(6)
  );
  const estimatedCostUsd = Math.max(0.000001, calculatedCost);

  const entry = {
    id: `usage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    portal_id: params.portalId,
    provider_id: params.providerId,
    model_id: params.modelId,
    feature_name: params.featureName,
    input_tokens: params.inputTokens,
    output_tokens: params.outputTokens,
    estimated_cost_usd: estimatedCostUsd,
    billing_owner: params.billingOwner || 'user_byok',
    business_id: params.businessId || null,
    created_at: new Date().toISOString(),
  };

  if (shouldUseSupabase() && supabaseAdmin) {
    try {
      const payload: Record<string, any> = {
        ...entry,
        user_id: params.uid,
      };

      let { error } = await supabaseAdmin.from('ai_usage_ledger').insert(payload);

      if (error && (error.code === '42703' || String(error.message).includes('column'))) {
        delete payload.billing_owner;
        const retry = await supabaseAdmin.from('ai_usage_ledger').insert(payload);
        error = retry.error;
      }

      if (error) {
        if (isProductionRuntime()) {
          throw new Error(`Database write failed (ai_usage_ledger.insert): ${error.message}`);
        }
        logger.warn('aiConnectRepository.logUserAiUsage supabase error', { error: error.message });
      } else {
        return;
      }
    } catch (err: any) {
      if (isProductionRuntime()) throw err;
      logger.warn('aiConnectRepository.logUserAiUsage supabase fallback', { error: err?.message });
    }
  }

  const list = memoryUsageByUser.get(params.uid) || [];
  list.unshift(entry);
  if (list.length > 50) list.length = 50;
  memoryUsageByUser.set(params.uid, list);
}
