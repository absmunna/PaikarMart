import { executeGeminiRequest } from '../providers/gemini/geminiAdapter.js';
import { executeOpenAiRequest } from '../providers/openai/openaiAdapter.js';
import { logger } from '../../../services/logger.js';
import {
  logUserAiUsage,
  normalizeProviderId,
  resolveActiveByokKeyForPortal,
} from '../security/aiConnectRepository.js';

export interface AiGatewayRequest {
  userId: string;
  businessId?: string;
  portalId: string;
  featureName: string;
  providerId?: string; // 'gemini' | 'openai' | 'anthropic'
  model?: string;
  prompt: string;
  systemInstruction?: string;
  responseSchema?: any;
  imagePart?: { data: string; mimeType: string };
  audioPart?: { data: string; mimeType: string };
}

export async function dispatchAiRequest(req: AiGatewayRequest) {
  const { userId, portalId, featureName, providerId = 'gemini', model, prompt, systemInstruction, responseSchema, imagePart, audioPart } = req;

  const requestedProvider = normalizeProviderId(providerId) || 'gemini';
  let resolvedApiKey: string | undefined;
  let effectiveProvider = requestedProvider;

  try {
    const resolution = await resolveActiveByokKeyForPortal({
      uid: userId,
      portalId,
      requestedProvider,
    });
    if (!resolution.allowed) {
      throw new Error(`AI access is disabled for portal "${portalId}". Enable it in AI Connections settings.`);
    }
    effectiveProvider = resolution.providerId;
    resolvedApiKey = resolution.apiKey;
  } catch (err: any) {
    if (err?.message?.includes('AI access is disabled')) {
      throw err;
    }
    logger.warn('AI Gateway: BYOK key lookup skipped; falling back to platform key', { userId, portalId });
  }

  let result: { text: string; candidates?: any[] };

  if (effectiveProvider === 'openai') {
    if (!resolvedApiKey) {
      throw new Error('OpenAI API key required. Please add your OpenAI API key in AI Connections settings.');
    }
    result = await executeOpenAiRequest({
      apiKey: resolvedApiKey,
      model: model || 'gpt-4o-mini',
      prompt,
      systemInstruction,
    });
  } else if (effectiveProvider === 'anthropic') {
    if (!resolvedApiKey) {
      throw new Error('Anthropic API key required. Please add your Anthropic API key in AI Connections settings.');
    }
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': resolvedApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model || 'claude-3-5-sonnet-latest',
        max_tokens: 1024,
        ...(systemInstruction ? { system: systemInstruction } : {}),
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Anthropic API Error (${res.status})`);
    }
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    result = { text: data.content?.[0]?.text || '', candidates: [] };
  } else {
    result = await executeGeminiRequest({
      apiKey: resolvedApiKey,
      model: model || 'gemini-4-hydrogen',
      prompt,
      systemInstruction,
      responseSchema,
      imagePart,
      audioPart,
    });
  }

  const estimatedTokens = Math.round((prompt.length + result.text.length) / 4);
  await logUserAiUsage({
    uid: userId,
    portalId,
    providerId: effectiveProvider,
    modelId: model || (effectiveProvider === 'openai' ? 'gpt-4o-mini' : effectiveProvider === 'anthropic' ? 'claude-3-5-sonnet-latest' : 'gemini-4-hydrogen'),
    featureName,
    inputTokens: Math.round(estimatedTokens * 0.4),
    outputTokens: Math.round(estimatedTokens * 0.6),
  }).catch(() => {});

  return result;
}
