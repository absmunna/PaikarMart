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
  providerId?: string;
  model?: string;
  prompt: string;
  systemInstruction?: string;
  responseSchema?: any;
  imagePart?: { data: string; mimeType: string };
  audioPart?: { data: string; mimeType: string };
  /** Explicit user consent for platform-billed AI (never implied). */
  platformAiConsent?: boolean;
  /** Server-side only: allow platform key when policy + consent are true. */
  allowPlatformBilling?: boolean;
  platformApiKey?: string;
}

/**
 * Fail-closed AI dispatch:
 * - BYOK lookup errors throw (no silent platform fallback).
 * - Platform key only when allowPlatformBilling && platformAiConsent && platformApiKey.
 * - Portal permission enforced via resolveActiveByokKeyForPortal.
 */
export async function dispatchAiRequest(req: AiGatewayRequest) {
  const {
    userId,
    portalId,
    featureName,
    providerId = 'gemini',
    model,
    prompt,
    systemInstruction,
    responseSchema,
    imagePart,
    audioPart,
    platformAiConsent = false,
    allowPlatformBilling = false,
    platformApiKey,
  } = req;

  const requestedProvider = normalizeProviderId(providerId) || 'gemini';
  let resolvedApiKey: string | undefined;
  let effectiveProvider = requestedProvider;

  const resolution = await resolveActiveByokKeyForPortal({
    uid: userId,
    portalId,
    requestedProvider,
  });

  if (!resolution.allowed) {
    throw new Error(`AI access is disabled for portal "${portalId}". Enable it in AI Connections settings.`);
  }

  effectiveProvider = resolution.providerId || requestedProvider;
  resolvedApiKey = resolution.apiKey;

  if (!resolvedApiKey) {
    if (allowPlatformBilling && platformAiConsent && platformApiKey) {
      resolvedApiKey = platformApiKey;
      logger.info('AI Gateway: using platform key with explicit consent', { userId, portalId, featureName });
    } else {
      throw new Error(
        `No API key available for provider "${effectiveProvider}". Connect a BYOK key or enable platform AI with explicit consent.`
      );
    }
  }

  let result: { text: string; candidates?: any[] };

  if (effectiveProvider === 'openai') {
    result = await executeOpenAiRequest({
      apiKey: resolvedApiKey,
      model: model || 'gpt-4o-mini',
      prompt,
      systemInstruction,
    });
  } else if (effectiveProvider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': resolvedApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model || 'claude-3-5-sonnet-20241022',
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
      model: model || 'gemini-2.0-flash',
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
    modelId:
      model ||
      (effectiveProvider === 'openai'
        ? 'gpt-4o-mini'
        : effectiveProvider === 'anthropic'
          ? 'claude-3-5-sonnet-20241022'
          : 'gemini-2.0-flash'),
    featureName,
    inputTokens: Math.round(estimatedTokens * 0.4),
    outputTokens: Math.round(estimatedTokens * 0.6),
  }).catch(() => {});

  return result;
}
