import { apiRequest } from '@/shared/services/apiClient';

export type AiProviderId = 'gemini' | 'openai' | 'anthropic';
export type AiConnectionScope = 'personal' | 'business';
export type AiPreferredProvider = 'auto' | AiProviderId;

export interface AiProviderInfo {
  id: AiProviderId;
  name: string;
  providerType: 'byok';
  models: string[];
  capabilities: string[];
}

export interface AiConnectionItem {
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

export interface AiPortalPermission {
  portalId: string;
  portalNameEn: string;
  portalNameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  category: 'utility' | 'commerce' | 'community' | 'services';
  allowed: boolean;
  preferredProvider: AiPreferredProvider;
  updatedAt: string | null;
}

export interface AiUsageEntry {
  id: string;
  portal_id: string;
  provider_id: string;
  model_id: string;
  feature_name: string;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: number;
  created_at: string;
}

export interface AiUsageSummary {
  usage: AiUsageEntry[];
  totalTokens: number;
  dailyLimit: number;
}

export async function fetchAiProviders(): Promise<AiProviderInfo[]> {
  const res = await apiRequest<{ success: boolean; providers: AiProviderInfo[] }>('/api/ai/connect/providers', {
    requireAuth: true,
  });
  return res.providers || [];
}

export async function fetchAiConnections(): Promise<AiConnectionItem[]> {
  const res = await apiRequest<{ success: boolean; connections: AiConnectionItem[] }>('/api/ai/connect/connections', {
    requireAuth: true,
  });
  return res.connections || [];
}

export async function createAiConnection(payload: {
  providerId: AiProviderId;
  apiKey: string;
  connectionName: string;
  scope: AiConnectionScope;
}): Promise<AiConnectionItem> {
  const res = await apiRequest<{ success: boolean; connection: AiConnectionItem }>('/api/ai/connect/connections', {
    method: 'POST',
    json: true,
    requireAuth: true,
    body: JSON.stringify(payload),
  });
  return res.connection;
}

export async function updateAiConnection(
  connectionId: string,
  payload: { isEnabled?: boolean; connectionName?: string; scope?: AiConnectionScope }
): Promise<AiConnectionItem> {
  const res = await apiRequest<{ success: boolean; connection: AiConnectionItem }>(
    `/api/ai/connect/connections/${encodeURIComponent(connectionId)}`,
    {
      method: 'PATCH',
      json: true,
      requireAuth: true,
      body: JSON.stringify(payload),
    }
  );
  return res.connection;
}

export async function testAiConnection(connectionId: string): Promise<{ success: boolean; message?: string }> {
  return await apiRequest<{ success: boolean; message?: string }>(
    `/api/ai/connect/connections/${encodeURIComponent(connectionId)}/test`,
    {
      method: 'POST',
      json: true,
      requireAuth: true,
    }
  );
}

export async function deleteAiConnection(connectionId: string): Promise<void> {
  await apiRequest<{ success: boolean }>(
    `/api/ai/connect/connections/${encodeURIComponent(connectionId)}`,
    {
      method: 'DELETE',
      requireAuth: true,
    }
  );
}

export async function fetchPortalPermissions(): Promise<AiPortalPermission[]> {
  const res = await apiRequest<{ success: boolean; permissions: AiPortalPermission[] }>(
    '/api/ai/connect/permissions',
    { requireAuth: true }
  );
  return res.permissions || [];
}

export async function updatePortalPermission(
  portalId: string,
  payload: { allowed: boolean; preferredProvider?: AiPreferredProvider }
): Promise<AiPortalPermission> {
  const res = await apiRequest<{ success: boolean; permission: AiPortalPermission }>(
    `/api/ai/connect/permissions/${encodeURIComponent(portalId)}`,
    {
      method: 'PUT',
      json: true,
      requireAuth: true,
      body: JSON.stringify(payload),
    }
  );
  return res.permission;
}

export async function bulkUpdatePortalPermissions(
  permissions: Array<{ portalId: string; allowed: boolean; preferredProvider?: AiPreferredProvider }>
): Promise<AiPortalPermission[]> {
  const res = await apiRequest<{ success: boolean; permissions: AiPortalPermission[] }>(
    '/api/ai/connect/permissions',
    {
      method: 'PUT',
      json: true,
      requireAuth: true,
      body: JSON.stringify({ permissions }),
    }
  );
  return res.permissions || [];
}

export async function fetchAiUsageSummary(): Promise<AiUsageSummary> {
  const res = await apiRequest<{ success: boolean } & AiUsageSummary>('/api/ai/connect/usage', {
    requireAuth: true,
  });
  return {
    usage: res.usage || [],
    totalTokens: res.totalTokens || 0,
    dailyLimit: res.dailyLimit || 100000,
  };
}
