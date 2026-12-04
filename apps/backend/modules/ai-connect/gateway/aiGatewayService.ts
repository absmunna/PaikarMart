import { backendEnv } from '../../../config/env.js';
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
  auth?: any;
  portalId: string;
  featureName: string;
  providerId?: string;
  model?: string;
  prompt: string;
  systemInstruction?: string;
  responseSchema?: any;
  imagePart?: { data: string; mimeType: string };
  audioPart?: { data: string; mimeType: string };
  /** Server-side only policy flag: allows platform billing if user has server-persisted consent. */
  serverPolicyAllowsPlatformBilling?: boolean;
  /** Deprecated server alias; client-supplied value is ignored. */
  allowPlatformBilling?: boolean;
}

/**
 * Fail-closed AI dispatch:
 * - Never trusts client-supplied platformApiKey, allowPlatformBilling, or platformAiConsent.
 * - BYOK lookup errors throw (no silent platform fallback).
 * - Business BYOK credentials require verified business context access.
 * - Platform key used ONLY when server policy allows AND user has persisted platformAiConsent.
 * - BYOK and platform billing remain strictly distinct with billing_owner in ledger.
 */
export async function dispatchAiRequest(req: AiGatewayRequest) {
  const {
    userId,
    businessId,
    auth,
    portalId,
    featureName,
    providerId = 'gemini',
    model,
    prompt,
    systemInstruction,
    responseSchema,
    imagePart,
    audioPart,
    serverPolicyAllowsPlatformBilling,
    allowPlatformBilling,
  } = req;

  const requestedProvider = normalizeProviderId(providerId) || 'gemini';
  let resolvedApiKey: string | undefined;
  let effectiveProvider = requestedProvider;

  // Resolve BYOK key and persisted server-side platform consent
  const resolution = await resolveActiveByokKeyForPortal({
    uid: userId,
    portalId,
    requestedProvider,
    businessId,
    auth,
  });

  if (!resolution.allowed) {
    throw new Error(`AI access is disabled for portal "${portalId}". Enable it in AI Connections settings.`);
  }

  effectiveProvider = resolution.providerId || requestedProvider;
  resolvedApiKey = resolution.apiKey;
  let billingOwner: 'user_byok' | 'business_byok' | 'platform' = resolution.billingOwner || 'user_byok';

  if (!resolvedApiKey) {
    // Platform billing requires:
    // 1. Server-side policy allows it
    // 2. Authenticated user has persisted platformAiConsent on this portal
    // 3. Server has backendEnv.geminiApiKey configured
    const isServerPolicyAllowed = Boolean(serverPolicyAllowsPlatformBilling ?? allowPlatformBilling);
    const hasPersistedConsent = Boolean(resolution.platformAiConsent);
    const platformKey = backendEnv.geminiApiKey;

    if (isServerPolicyAllowed && hasPersistedConsent && platformKey) {
      resolvedApiKey = platformKey;
      effectiveProvider = 'gemini';
      billingOwner = 'platform';
      logger.info('AI Gateway: using server-configured platform key with persisted user consent', {
        userId,
        portalId,
        featureName,
        billingOwner,
      });
    } else {
      throw new Error(
        `No API key available for provider "${effectiveProvider}". Connect a BYOK key or grant platform AI consent.`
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
    billingOwner,
    businessId: resolution.businessId || businessId,
  });

  return result;
}
