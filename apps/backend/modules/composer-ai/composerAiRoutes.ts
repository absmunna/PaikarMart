import { Router, type Request, type Response } from 'express';
import {
  getContentTypeDefinition,
  listContentTypeDefinitions,
  type AiComposerAction,
} from '../../../../packages/shared/src/contentPublishing.js';
import { backendEnv } from '../../config/env.js';
import { requireFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { dispatchAiRequest } from '../ai-connect/gateway/aiGatewayService.js';
import {
  getUserAiUsageSummary,
  listUserAiConnections,
  listUserPortalPermissions,
  normalizeProviderId,
} from '../ai-connect/security/aiConnectRepository.js';
import { asyncRoute } from '../../utils/asyncRoute.js';

export const composerAiRouter = Router();

const COMPOSER_PORTAL_ID = 'composer-ai';

const GROUNDING_SYSTEM_RULE = `You are PaikarMart's Universal Content Composer Assistant for Bangladesh's social-commerce super app.
STRICT GROUNDING & HONESTY RULES:
1. NEVER fabricate product stock counts, unverified specifications, prices, warranty durations, certifications, or discounts that the user did not supply.
2. Output suggestions clearly for user review and editing. Keep copy authentic, helpful, and concise.
3. Never claim a purchase is verified or claim official brand affiliation unless explicitly stated by the user.`;

async function getComposerAiStatusForUser(uid: string) {
  const [connections, permissions, usage] = await Promise.all([
    listUserAiConnections(uid),
    listUserPortalPermissions(uid),
    getUserAiUsageSummary(uid),
  ]);

  const portalPerm = permissions.find((p) => p.portalId === COMPOSER_PORTAL_ID);
  const enabledConnections = connections.filter((c) => c.is_enabled);
  const hasPlatformGemini = Boolean(backendEnv.geminiApiKey);
  const portalAllowed = portalPerm ? portalPerm.allowed : true;
  const platformAiConsent = Boolean(portalPerm?.platformAiConsent);
  const quotaExceeded = usage.totalTokens >= usage.dailyLimit;

  return {
    portalId: COMPOSER_PORTAL_ID,
    portalAllowed,
    platformAiConsent,
    preferredProvider: portalPerm?.preferredProvider || 'auto',
    connectedProviders: enabledConnections.map((c) => ({
      id: c.id,
      providerId: c.provider_id,
      connectionName: c.connection_name,
      scope: c.scope,
      keyHint: c.keyHint,
      testStatus: c.test_status,
    })),
    hasUsableAiProvider:
      portalAllowed && !quotaExceeded && (enabledConnections.length > 0 || (hasPlatformGemini && platformAiConsent)),
    hasPlatformGemini,
    usage: {
      totalTokens: usage.totalTokens,
      dailyLimit: usage.dailyLimit,
      quotaExceeded,
    },
  };
}

// GET /api/composer-ai/status
composerAiRouter.get('/status', requireFirebaseAuth, asyncRoute(async (_req: Request, res: Response) => {
  const status = await getComposerAiStatusForUser(res.locals.auth.uid);
  res.json({
    success: true,
    ...status,
  });
}));

async function executeComposerAiAction(
  req: Request,
  res: Response,
  action: AiComposerAction
) {
  const auth = res.locals.auth;
  const uid = auth.uid;
  const contentType = String(req.body?.contentType || 'text_post').trim();
  const def = getContentTypeDefinition(contentType) || getContentTypeDefinition('text_post')!;
  const visibility = String(req.body?.visibility || 'public').toLowerCase();
  const allowExternalAiOnPrivate = Boolean(req.body?.consentGranted);

  // Enforce explicit privacy consent before sharing private/business-restricted content with external AI providers
  if ((visibility === 'private' || visibility === 'business_only') && !allowExternalAiOnPrivate) {
    res.status(403).json({
      success: false,
      requiresConsent: true,
      error:
        'Explicit consent is required before sending private or restricted content to an external AI provider.',
    });
    return;
  }

  const status = await getComposerAiStatusForUser(uid);
  if (!status.portalAllowed) {
    res.status(403).json({
      success: false,
      portalDisabled: true,
      error: 'AI access is disabled for Universal Composer AI. Enable it in Settings -> AI Connections.',
    });
    return;
  }

  if (status.usage.quotaExceeded) {
    res.status(429).json({
      success: false,
      quotaExceeded: true,
      error: 'Daily AI token budget reached. Increase quota or wait until tomorrow.',
    });
    return;
  }

  const requestedProvider = normalizeProviderId(req.body?.providerId) || undefined;
  const title = String(req.body?.title || '').trim().slice(0, 200);
  const body = String(req.body?.body || '').trim().slice(0, 4000);
  const promptNotes = String(req.body?.prompt || '').trim().slice(0, 1200);
  const languageHint = req.body?.language === 'bn' ? 'Bangla (বাংলা)' : 'English';
  const structuredContext =
    req.body?.structuredPayload && typeof req.body.structuredPayload === 'object'
      ? JSON.stringify(req.body.structuredPayload).slice(0, 800)
      : '';

  if (!body && !title && !promptNotes) {
    res.status(400).json({
      success: false,
      error: 'Enter some draft text, title, or instructions for PaikarMart AI to work with.',
    });
    return;
  }

  const contextBlock = [
    `Content Type: ${def.labelEn} (${def.labelBn})`,
    `Target Language: ${languageHint}`,
    title ? `Current Title: ${title}` : '',
    body ? `Current Body:\n${body}` : '',
    structuredContext ? `Structured Fields: ${structuredContext}` : '',
    promptNotes ? `User Request: ${promptNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  let instructionPrompt = '';
  switch (action) {
    case 'generate_draft':
      instructionPrompt = `Write a clear, natural ${def.labelEn} draft for PaikarMart based strictly on the provided details. Output JSON with fields: "title" (optional short string), "body" (ready-to-review draft), "tags" (array of 3-5 short tags), and "notes" (one short tip).`;
      break;
    case 'improve_clarity':
      instructionPrompt = `Polish and clarify the user's draft without inventing any new facts, prices, or specs. Output JSON: { "title": "...", "body": "...", "notes": "..." }.`;
      break;
    case 'improve_persuasion':
      instructionPrompt = `Make the copy engaging and shopper-friendly while staying 100% factual to the user's input. Output JSON: { "title": "...", "body": "...", "notes": "..." }.`;
      break;
    case 'translate_bn':
      instructionPrompt = `Translate the title and body into natural, polite Bangladeshi Bangla (বাংলা). Preserve all prices, codes, and facts accurately. Output JSON: { "title": "...", "body": "...", "notes": "Translated to Bangla" }.`;
      break;
    case 'translate_en':
      instructionPrompt = `Translate the title and body into clear natural English. Preserve all prices, codes, and facts accurately. Output JSON: { "title": "...", "body": "...", "notes": "Translated to English" }.`;
      break;
    case 'generate_title':
      instructionPrompt = `Suggest a crisp, scannable headline/title for this ${def.labelEn}. Output JSON: { "title": "...", "body": ${JSON.stringify(body)}, "notes": "..." }.`;
      break;
    case 'generate_offer_cta':
      instructionPrompt = `Create a compelling promotional announcement and clear terms summary using ONLY the discount details supplied. Output JSON: { "title": "...", "body": "...", "notes": "..." }.`;
      break;
    case 'extract_demand_requirements':
      instructionPrompt = `Organize this buyer demand clearly with bullet points for Quantity, Budget, and Location (use "Not specified" if absent — do not invent numbers). Output JSON: { "title": "...", "body": "...", "notes": "..." }.`;
      break;
    case 'summarize':
      instructionPrompt = `Create a concise 2-3 sentence summary suitable for preview cards. Output JSON: { "summary": "...", "body": ${JSON.stringify(body)}, "notes": "..." }.`;
      break;
    case 'suggest_tags':
    case 'suggest_category': {
      const availableList = listContentTypeDefinitions()
        .map((item) => `${item.id} (${item.labelEn})`)
        .join(', ');
      instructionPrompt = `Suggest the best matching PaikarMart contentType from [${availableList}] and 4-6 relevant search tags. Output JSON: { "suggestedContentType": "...", "tags": ["..."], "notes": "..." }.`;
      break;
    }
    case 'analyze_completeness':
      instructionPrompt = `Check if this ${def.labelEn} is missing important buyer info (e.g. price, location, clarity) and give 2-3 concise improvement tips without changing facts. Output JSON: { "completenessScore": 85, "missingFields": ["..."], "notes": "..." }.`;
      break;
    default:
      instructionPrompt = `Assist with this ${def.labelEn} draft. Output JSON: { "title": "...", "body": "...", "notes": "..." }.`;
  }

  try {
    const businessId =
      typeof req.body?.businessId === 'string' && req.body.businessId.trim()
        ? req.body.businessId.trim()
        : undefined;

    const aiResult = await dispatchAiRequest({
      userId: uid,
      businessId,
      auth,
      portalId: COMPOSER_PORTAL_ID,
      featureName: `composer_${action}`,
      providerId: requestedProvider,
      prompt: `${instructionPrompt}\n\n---\n${contextBlock}`,
      systemInstruction: GROUNDING_SYSTEM_RULE,
      serverPolicyAllowsPlatformBilling: true,
    });

    let parsed: Record<string, unknown> = {};
    const rawText = String(aiResult.text || '').trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0]);
      } catch {
        parsed = { body: rawText };
      }
    } else {
      parsed = { body: rawText };
    }

    res.json({
      success: true,
      action,
      suggestion: {
        title: typeof parsed.title === 'string' ? parsed.title : undefined,
        summary: typeof parsed.summary === 'string' ? parsed.summary : undefined,
        body: typeof parsed.body === 'string' ? parsed.body : undefined,
        suggestedContentType:
          typeof parsed.suggestedContentType === 'string' ? parsed.suggestedContentType : undefined,
        tags: Array.isArray(parsed.tags)
          ? parsed.tags.map((t) => String(t)).slice(0, 8)
          : undefined,
        missingFields: Array.isArray(parsed.missingFields)
          ? parsed.missingFields.map((f) => String(f)).slice(0, 6)
          : undefined,
        completenessScore:
          typeof parsed.completenessScore === 'number' ? parsed.completenessScore : undefined,
        notes: typeof parsed.notes === 'string' ? parsed.notes : undefined,
      },
      aiMetadata: {
        portalId: COMPOSER_PORTAL_ID,
        action,
        reviewedByUser: false,
      },
    });
  } catch (err: any) {
    const msg = err instanceof Error ? err.message : 'AI request failed.';
    if (msg.includes('AI access is disabled')) {
      res.status(403).json({ success: false, portalDisabled: true, error: msg });
      return;
    }
    if (msg.includes('API key is required') || msg.includes('API key required')) {
      res.status(424).json({
        success: false,
        missingProviderKey: true,
        error: msg,
      });
      return;
    }
    res.status(502).json({
      success: false,
      error: msg,
    });
  }
}

composerAiRouter.post('/generate', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const action = (req.body?.action as AiComposerAction) || 'generate_draft';
  await executeComposerAiAction(req, res, action);
}));

composerAiRouter.post('/improve', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const action = req.body?.mode === 'persuasion' ? 'improve_persuasion' : 'improve_clarity';
  await executeComposerAiAction(req, res, action);
}));

composerAiRouter.post('/translate', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const targetLang = String(req.body?.targetLanguage || 'bn').toLowerCase();
  await executeComposerAiAction(
    req,
    res,
    targetLang === 'en' ? 'translate_en' : 'translate_bn'
  );
}));

composerAiRouter.post('/suggest-category', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  await executeComposerAiAction(req, res, 'suggest_category');
}));

composerAiRouter.post('/analyze-content', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  await executeComposerAiAction(req, res, 'analyze_completeness');
}));
