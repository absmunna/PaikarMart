import { Router, Request, Response } from 'express';
import { requireFirebaseAuth } from '../../../middleware/requireFirebaseAuth.js';
import { supabaseAdmin } from '../../../services/dbService.js';
import { encryptApiKey, decryptApiKey } from '../security/credentialVault.js';
import { logger } from '../../../services/logger.js';
import { executeGeminiRequest } from '../providers/gemini/geminiAdapter.js';
import { executeOpenAiRequest } from '../providers/openai/openaiAdapter.js';

export const aiConnectRouter = Router();

// 1. Get supported AI providers & capabilities
aiConnectRouter.get('/providers', requireFirebaseAuth, async (_req: Request, res: Response) => {
  return res.json({
    success: true,
    providers: [
      {
        id: 'gemini',
        name: 'Google Gemini',
        providerType: 'byok',
        icon: '✨',
        models: ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-nano-banana-2.1', 'gemini-omni-1.2-flash'],
        capabilities: ['text_generation', 'image_generation', 'video_generation', 'search_grounding', 'maps_grounding', 'audio_transcription']
      },
      {
        id: 'openai',
        name: 'OpenAI ChatGPT',
        providerType: 'byok',
        icon: '🤖',
        models: ['gpt-4o-mini', 'gpt-4o'],
        capabilities: ['text_generation', 'translation', 'data_analysis']
      }
    ]
  });
});

// 2. List user's connected providers
aiConnectRouter.get('/connections', requireFirebaseAuth, async (_req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid || !supabaseAdmin) return res.json({ success: true, connections: [] });

  try {
    const { data, error } = await supabaseAdmin
      .from('ai_provider_connections')
      .select('id, provider_id, connection_name, is_enabled, last_tested_at, test_status, created_at')
      .eq('owner_id', uid);

    if (error) throw error;

    // Fetch secrets hints
    const connectionsWithHints = await Promise.all(
      (data || []).map(async (conn) => {
        const { data: secret } = await supabaseAdmin
          .from('ai_connection_secrets')
          .select('key_hint')
          .eq('connection_id', conn.id)
          .single();
        return {
          ...conn,
          keyHint: secret?.key_hint || '****key'
        };
      })
    );

    return res.json({ success: true, connections: connectionsWithHints });
  } catch (err: any) {
    logger.error('Failed to list AI connections', { error: err?.message });
    return res.status(500).json({ error: 'Unable to load AI connections.' });
  }
});

// 3. Connect or update a provider API key (BYOK)
aiConnectRouter.post('/connections', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  const { providerId, apiKey, connectionName = 'My Personal Key' } = req.body;
  if (!providerId || !apiKey) {
    return res.status(400).json({ error: 'providerId and apiKey are required.' });
  }

  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Database service unavailable.' });
  }

  try {
    const connectionId = `conn_${uid}_${providerId}_${Date.now()}`;
    const { encryptedKey, iv, keyHint } = encryptApiKey(apiKey);

    // Upsert connection
    await supabaseAdmin.from('ai_provider_connections').upsert({
      id: connectionId,
      owner_type: 'user',
      owner_id: uid,
      provider_id: providerId,
      connection_name: connectionName,
      is_enabled: true,
      test_status: 'pending',
      updated_at: new Date().toISOString()
    });

    // Upsert secret
    await supabaseAdmin.from('ai_connection_secrets').upsert({
      connection_id: connectionId,
      encrypted_api_key: encryptedKey,
      iv,
      key_hint: keyHint
    });

    // Audit log
    await supabaseAdmin.from('ai_audit_logs').insert({
      id: `audit_${Date.now()}`,
      user_id: uid,
      action: 'CONNECT_AI_PROVIDER',
      provider_id: providerId,
      details: { connectionName, keyHint }
    });

    return res.json({
      success: true,
      connection: {
        id: connectionId,
        providerId,
        connectionName,
        keyHint,
        isEnabled: true
      }
    });
  } catch (err: any) {
    logger.error('Failed to save AI connection secret', { error: err?.message });
    return res.status(500).json({ error: 'Failed to securely store API key.' });
  }
});

// 4. Test connection
aiConnectRouter.post('/connections/:id/test', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  const connId = req.params.id;
  if (!uid || !supabaseAdmin) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const { data: conn } = await supabaseAdmin
      .from('ai_provider_connections')
      .select('*')
      .eq('id', connId)
      .eq('owner_id', uid)
      .single();

    if (!conn) return res.status(404).json({ error: 'Connection not found.' });

    const { data: secret } = await supabaseAdmin
      .from('ai_connection_secrets')
      .select('*')
      .eq('connection_id', connId)
      .single();

    if (!secret) return res.status(404).json({ error: 'Secret not found.' });

    const plainKey = decryptApiKey(secret.encrypted_api_key, secret.iv);

    let testSuccess = false;
    if (conn.provider_id === 'openai') {
      await executeOpenAiRequest({ apiKey: plainKey, prompt: 'Say test OK' });
      testSuccess = true;
    } else {
      await executeGeminiRequest({ apiKey: plainKey, model: 'gemini-3.1-flash-lite', prompt: 'Say test OK' });
      testSuccess = true;
    }

    await supabaseAdmin
      .from('ai_provider_connections')
      .update({ test_status: 'success', last_tested_at: new Date().toISOString() })
      .eq('id', connId);

    return res.json({ success: testSuccess, message: 'API connection tested successfully!' });
  } catch (err: any) {
    await supabaseAdmin
      .from('ai_provider_connections')
      .update({ test_status: 'failed', last_tested_at: new Date().toISOString() })
      .eq('id', connId);

    return res.status(400).json({ success: false, error: err?.message || 'Connection test failed.' });
  }
});

// 5. Disconnect / Delete connection
aiConnectRouter.delete('/connections/:id', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  const connId = req.params.id;
  if (!uid || !supabaseAdmin) return res.status(401).json({ error: 'Unauthorized' });

  try {
    await supabaseAdmin
      .from('ai_provider_connections')
      .delete()
      .eq('id', connId)
      .eq('owner_id', uid);

    return res.json({ success: true, message: 'Disconnected successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to disconnect.' });
  }
});

// 6. Get user usage ledger stats
aiConnectRouter.get('/usage', requireFirebaseAuth, async (req: Request, res: Response) => {
  const uid = res.locals.auth?.uid;
  if (!uid || !supabaseAdmin) return res.json({ success: true, usage: [], totalTokens: 0 });

  try {
    const { data, error } = await supabaseAdmin
      .from('ai_usage_ledger')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const totalTokens = (data || []).reduce((sum, item) => sum + (item.input_tokens || 0) + (item.output_tokens || 0), 0);

    return res.json({
      success: true,
      usage: data || [],
      totalTokens,
      dailyLimit: 100000
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Unable to load usage ledger.' });
  }
});
