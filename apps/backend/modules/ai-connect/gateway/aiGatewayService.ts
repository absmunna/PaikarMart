import { executeGeminiRequest } from '../providers/gemini/geminiAdapter.js';
import { executeOpenAiRequest } from '../providers/openai/openaiAdapter.js';
import { decryptApiKey } from '../security/credentialVault.js';
import { supabaseAdmin } from '../../../services/dbService.js';
import { logger } from '../../../services/logger.js';

export interface AiGatewayRequest {
  userId: string;
  businessId?: string;
  portalId: string;
  featureName: string;
  providerId?: string; // 'gemini' | 'openai'
  model?: string;
  prompt: string;
  systemInstruction?: string;
  responseSchema?: any;
  imagePart?: { data: string; mimeType: string };
  audioPart?: { data: string; mimeType: string };
}

export async function dispatchAiRequest(req: AiGatewayRequest) {
  const { userId, portalId, featureName, providerId = 'gemini', model, prompt, systemInstruction, responseSchema, imagePart, audioPart } = req;

  let resolvedApiKey: string | undefined = undefined;
  let effectiveProvider = providerId;

  // 1. Check if user has an active BYOK connection for this provider
  if (supabaseAdmin) {
    try {
      const { data: conn } = await supabaseAdmin
        .from('ai_provider_connections')
        .select('id')
        .eq('owner_id', userId)
        .eq('provider_id', effectiveProvider)
        .eq('is_enabled', true)
        .single();

      if (conn?.id) {
        const { data: secret } = await supabaseAdmin
          .from('ai_connection_secrets')
          .select('encrypted_api_key, iv')
          .eq('connection_id', conn.id)
          .single();

        if (secret?.encrypted_api_key && secret?.iv) {
          resolvedApiKey = decryptApiKey(secret.encrypted_api_key, secret.iv);
        }
      }
    } catch (err) {
      logger.warn('AI Gateway: BYOK key lookup skipped or failed; falling back to platform key', { userId, providerId });
    }
  }

  let result: { text: string; candidates?: any[] };

  // 2. Route to appropriate adapter
  if (effectiveProvider === 'openai') {
    if (!resolvedApiKey) {
      throw new Error('OpenAI API key required. Please add your OpenAI API key in AI Connect Settings.');
    }
    result = await executeOpenAiRequest({
      apiKey: resolvedApiKey,
      model: model || 'gpt-4o-mini',
      prompt,
      systemInstruction
    });
  } else {
    // Default to Gemini (BYOK or platform default)
    result = await executeGeminiRequest({
      apiKey: resolvedApiKey,
      model: model || 'gemini-4-hydrogen',
      prompt,
      systemInstruction,
      responseSchema,
      imagePart,
      audioPart
    });
  }

  // 3. Log usage ledger
  if (supabaseAdmin) {
    try {
      const estimatedTokens = Math.round((prompt.length + result.text.length) / 4);
      await supabaseAdmin.from('ai_usage_ledger').insert({
        id: `usage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        portal_id: portalId,
        provider_id: effectiveProvider,
        model_id: model || (effectiveProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-4-hydrogen'),
        feature_name: featureName,
        input_tokens: Math.round(estimatedTokens * 0.4),
        output_tokens: Math.round(estimatedTokens * 0.6),
        estimated_cost_usd: 0.0002
      });
    } catch (ledgerErr) {
      logger.warn('AI Gateway usage ledger log failed', { ledgerErr });
    }
  }

  return result;
}
