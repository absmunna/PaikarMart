import { Router, Request, Response } from 'express';
import { requireFirebaseAuth } from '../../../middleware/requireFirebaseAuth.js';
import { logger } from '../../../services/logger.js';
import { executeGeminiRequest } from '../providers/gemini/geminiAdapter.js';
import { executeOpenAiRequest } from '../providers/openai/openaiAdapter.js';
import {
  createUserAiConnection,
  deleteUserAiConnection,
  getDecryptedUserAiConnection,
  getUserAiUsageSummary,
  listUserAiConnections,
  listUserPortalPermissions,
  normalizePreferredProvider,
  normalizeProviderId,
  normalizeScope,
  recordConnectionTestResult,
  updateUserAiConnection,
  upsertUserPortalPermission,
  VALID_PORTAL_IDS,
} from '../security/aiConnectRepository.js';

export const aiConnectRouter = Router();

function sanitizeProviderTestError(rawError: unknown, apiKey: string): string {
  const raw = rawError instanceof Error ? rawError.message : String(rawError || 'Connection test failed.');
  const redacted = apiKey ? raw.split(apiKey).join('[REDACTED]') : raw;
  return redacted.slice(0, 240);
}

async function testAnthropicKey(apiKey: string): Promise<void> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-latest',
      max_tokens: 16,
      messages: [{ role: 'user', content: 'Reply OK' }],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Anthropic API error (${res.status}): ${body || res.statusText}`);
  }
}

// 1. Get supported AI providers & capabilities
aiConnectRouter.get('/providers', requireFirebaseAuth, async (_req: Request, res: Response) => {
  return res.json({
    success: true,
    providers: [
      {
        id: 'gemini',
        name: 'Google Gemini',
        providerType: 'byok',
        models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-nano-banana-2.1', 'gemini-omni-1.2-flash'],
        capabilities: [
          'text_generation',
          'image_generation',
          'video_generation',
          'search_grounding',
          'maps_grounding',
          'audio_transcription',
        ],
      },
      {
        id: 'openai',
        name: 'OpenAI ChatGPT',
        providerType: 'byok',
        models: ['gpt-4o-mini', 'gpt-4o'],
        capabilities: ['text_generation', 'translation', 'data_analysis'],
      },
      {
        id: 'anthropic',
        name: 'Anthropic Claude',
        providerType: 'byok',
        models: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
        capabilities: ['text_generation', 'negotiation_copilot', 'catalog_copywriting'],
      },
    ],
  });
});

// 2. List user's connected providers
aiConnectRouter.get('/connections', requireFirebaseAuth, async (_req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const connections = await listUserAiConnections(uid);
    return res.json({ success: true, connections });
  } catch (err: any) {
    logger.error('Failed to list AI connections', { error: err?.message });
    return res.status(500).json({ error: 'Unable to load AI connections.' });
  }
});

// 3. Connect a new provider API key (BYOK)
aiConnectRouter.post('/connections', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const normalizedProvider = normalizeProviderId(req.body?.providerId);
  const rawApiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  const rawName = typeof req.body?.connectionName === 'string'
    ? req.body.connectionName.trim()
    : typeof req.body?.label === 'string'
      ? req.body.label.trim()
      : '';
  const scope = normalizeScope(req.body?.scope);

  if (!normalizedProvider) {
    return res.status(400).json({ error: 'Unsupported AI provider. Choose Gemini, OpenAI, or Anthropic.' });
  }
  if (!rawApiKey || rawApiKey.length < 10 || rawApiKey.length > 512 || /\s/.test(rawApiKey)) {
    return res.status(400).json({ error: 'Please provide a valid API key (10-512 non-whitespace characters).' });
  }

  const defaultNames: Record<string, string> = {
    gemini: 'Google Gemini Key',
    openai: 'OpenAI API Key',
    anthropic: 'Anthropic Claude Key',
  };
  const connectionName = (rawName || defaultNames[normalizedProvider]).slice(0, 80);

  try {
    const connection = await createUserAiConnection({
      uid,
      providerId: normalizedProvider,
      apiKey: rawApiKey,
      connectionName,
      scope,
    });

    return res.status(201).json({
      success: true,
      connection,
    });
  } catch (err: any) {
    logger.error('Failed to save AI connection secret', { error: err?.message });
    return res.status(500).json({ error: 'Failed to securely store API key.' });
  }
});

// 4. Toggle or update connection settings (enable/disable, rename, scope)
aiConnectRouter.patch('/connections/:id', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  const connId = String(req.params.id || '').trim();
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });
  if (!connId) return res.status(400).json({ error: 'Connection ID is required.' });

  const isEnabled = typeof req.body?.isEnabled === 'boolean' ? req.body.isEnabled : undefined;
  const connectionName = typeof req.body?.connectionName === 'string' ? req.body.connectionName.trim() : undefined;
  const scope = req.body?.scope ? normalizeScope(req.body.scope) : undefined;

  if (isEnabled === undefined && !connectionName && !scope) {
    return res.status(400).json({ error: 'No valid update fields provided.' });
  }

  try {
    const updated = await updateUserAiConnection({
      uid,
      connectionId: connId,
      isEnabled,
      connectionName,
      scope,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Connection not found.' });
    }
    return res.json({ success: true, connection: updated });
  } catch (err: any) {
    logger.error('Failed to update AI connection', { error: err?.message });
    return res.status(500).json({ error: 'Failed to update AI connection.' });
  }
});

// 5. Test connection
aiConnectRouter.post('/connections/:id/test', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  const connId = String(req.params.id || '').trim();
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  let decryptedKey = '';
  try {
    const connSecret = await getDecryptedUserAiConnection({ uid, connectionId: connId });
    if (!connSecret) {
      return res.status(404).json({ error: 'Connection not found.' });
    }
    decryptedKey = connSecret.apiKey;

    if (connSecret.providerId === 'openai') {
      await executeOpenAiRequest({ apiKey: decryptedKey, prompt: 'Reply OK' });
    } else if (connSecret.providerId === 'anthropic') {
      await testAnthropicKey(decryptedKey);
    } else {
      await executeGeminiRequest({ apiKey: decryptedKey, model: 'gemini-3.5-flash-lite', prompt: 'Reply OK' });
    }

    await recordConnectionTestResult({ uid, connectionId: connId, status: 'success' });
    return res.json({ success: true, message: 'API connection tested successfully!' });
  } catch (err: any) {
    await recordConnectionTestResult({ uid, connectionId: connId, status: 'failed' });
    return res.status(400).json({
      success: false,
      error: sanitizeProviderTestError(err, decryptedKey),
    });
  }
});

// 6. Disconnect / Delete connection
aiConnectRouter.delete('/connections/:id', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  const connId = String(req.params.id || '').trim();
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const removed = await deleteUserAiConnection(uid, connId);
    if (!removed) {
      return res.status(404).json({ error: 'Connection not found.' });
    }
    return res.json({ success: true, message: 'Disconnected successfully.' });
  } catch (err: any) {
    logger.error('Failed to disconnect AI provider', { error: err?.message });
    return res.status(500).json({ error: 'Failed to disconnect.' });
  }
});

// 7. List per-portal AI permissions
aiConnectRouter.get('/permissions', requireFirebaseAuth, async (_req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const permissions = await listUserPortalPermissions(uid);
    return res.json({ success: true, permissions });
  } catch (err: any) {
    logger.error('Failed to list AI portal permissions', { error: err?.message });
    return res.status(500).json({ error: 'Unable to load portal permissions.' });
  }
});

// 8. Update a single portal permission
aiConnectRouter.put('/permissions/:portalId', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  const portalId = String(req.params.portalId || '').trim();
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  if (!VALID_PORTAL_IDS.has(portalId)) {
    return res.status(400).json({ error: 'Invalid portal ID.' });
  }
  if (typeof req.body?.allowed !== 'boolean' && typeof req.body?.platformAiConsent !== 'boolean') {
    return res.status(400).json({ error: 'Boolean allowed or platformAiConsent field is required.' });
  }

  try {
    const updated = await upsertUserPortalPermission({
      uid,
      portalId,
      allowed: typeof req.body?.allowed === 'boolean' ? req.body.allowed : true,
      preferredProvider: normalizePreferredProvider(req.body?.preferredProvider),
      platformAiConsent: typeof req.body?.platformAiConsent === 'boolean' ? req.body.platformAiConsent : undefined,
    });
    return res.json({ success: true, permission: updated });
  } catch (err: any) {
    logger.error('Failed to update portal permission', { error: err?.message });
    return res.status(500).json({ error: 'Failed to update portal permission.' });
  }
});

// 9. Bulk update portal permissions (e.g. Enable All / Disable All)
aiConnectRouter.put('/permissions', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const items = Array.isArray(req.body?.permissions) ? req.body.permissions : null;
  if (!items || items.length === 0 || items.length > 20) {
    return res.status(400).json({ error: 'permissions array (1-20 items) is required.' });
  }

  try {
    for (const item of items) {
      const portalId = String(item?.portalId || '').trim();
      const hasValidBool = typeof item?.allowed === 'boolean' || typeof item?.platformAiConsent === 'boolean';
      if (!VALID_PORTAL_IDS.has(portalId) || !hasValidBool) {
        return res.status(400).json({ error: `Invalid permission entry for portal: ${portalId || 'unknown'}` });
      }
    }

    const updatedList = await Promise.all(
      items.map((item: any) =>
        upsertUserPortalPermission({
          uid,
          portalId: String(item.portalId).trim(),
          allowed: typeof item?.allowed === 'boolean' ? item.allowed : true,
          preferredProvider: normalizePreferredProvider(item?.preferredProvider),
          platformAiConsent: typeof item?.platformAiConsent === 'boolean' ? item.platformAiConsent : undefined,
        })
      )
    );
    return res.json({ success: true, permissions: updatedList.filter(Boolean) });
  } catch (err: any) {
    logger.error('Failed to bulk update portal permissions', { error: err?.message });
    return res.status(500).json({ error: 'Failed to update portal permissions.' });
  }
});

// 10. Get user usage ledger stats
aiConnectRouter.get('/usage', requireFirebaseAuth, async (_req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const summary = await getUserAiUsageSummary(uid);
    return res.json({
      success: true,
      ...summary,
    });
  } catch (err: any) {
    logger.error('Failed to load AI usage ledger', { error: err?.message });
    return res.status(500).json({ error: 'Unable to load usage ledger.' });
  }
});
