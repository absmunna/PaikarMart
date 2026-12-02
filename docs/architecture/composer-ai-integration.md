# Composer AI Integration Architecture

## 1. Central AI Connect Integration

The Universal Composer does **not** create a separate AI provider registry or embed API keys in frontend code. All AI assistance inside `UniversalComposerModal` routes through:

- Frontend UI: `apps/frontend/src/features/content-publishing/components/ComposerAiAssistantPanel.tsx`
- Backend Router: `apps/backend/modules/composer-ai/composerAiRoutes.ts` (`portalId = 'composer-ai'`)
- Central AI Gateway & Security Repository:
  - `apps/backend/modules/ai-connect/gateway/aiGatewayService.ts` (`dispatchAiRequest`)
  - `apps/backend/modules/ai-connect/security/aiConnectRepository.ts` (`listUserAiConnections`, `listUserPortalPermissions`, `getUserAiUsageSummary`)

This inherits PaikarMart's central encrypted credential vault, user/business-owned provider connections (Gemini, OpenAI, and future adapters), daily token budget limits, per-portal enable/disable permissions (`Settings → AI Connections`), and usage logging.

---

## 2. Supported Composer AI Actions

Available actions dynamically adapt to the selected `ContentTypeDefinition.aiCapabilities`:

| Action ID | Purpose | Backend Route |
| :--- | :--- | :--- |
| `generate_draft` | Draft title, body, and 3–5 search tags from brief notes | `POST /api/composer-ai/generate` |
| `generate_title` | Suggest crisp headline preserving factual body | `POST /api/composer-ai/generate` |
| `summarize` | Produce a concise 2–3 sentence preview summary | `POST /api/composer-ai/generate` |
| `suggest_tags` | Suggest 4–6 relevant discovery tags | `POST /api/composer-ai/generate` |
| `generate_offer_cta` | Draft promotional copy strictly from user-supplied discount values | `POST /api/composer-ai/generate` |
| `extract_demand_requirements` | Structure quantity, budget, and location ("Not specified" if absent) | `POST /api/composer-ai/generate` |
| `improve_clarity` / `improve_persuasion` | Polish wording without adding new claims (`mode: 'clarity' \| 'persuasion'`) | `POST /api/composer-ai/improve` |
| `translate_bn` / `translate_en` | Bilingual Bengali ↔ English translation (`targetLanguage: 'bn' \| 'en'`) | `POST /api/composer-ai/translate` |
| `suggest_category` | Recommend best matching `contentType` from `CONTENT_TYPE_REGISTRY` + tags | `POST /api/composer-ai/suggest-category` |
| `analyze_completeness` | Return `completenessScore` and `missingFields` hints without altering facts | `POST /api/composer-ai/analyze-content` |

---

## 3. Grounding, Honesty & Safety Rules

1. **No Fabrication**: `GROUNDING_SYSTEM_RULE` explicitly prohibits inventing stock quantities, prices, warranties, certifications, brand names, or verified-purchase claims.
2. **External YouTube Content**: AI operates only on user-provided notes or accessible metadata; it never downloads or bypasses YouTube access controls.
3. **Human-in-the-Loop Review UX**: `ComposerAiAssistantPanel` never auto-publishes or silently overwrites user input. Users see:
   - Side-by-side **Original vs. AI Suggestion** comparison (`suggestion.title`, `suggestion.body`, `suggestion.summary`, `suggestion.tags`, `suggestion.missingFields`)
   - **Apply to draft** (explicit confirmation, sets `reviewedByUser = true` and `aiAssisted = true`)
   - **Discard** (rejects suggestion cleanly)
   - **Undo** (restores pre-AI title/body/summary snapshot)

---

## 4. Privacy Consent, Quotas & Error Semantics

- **Private / Restricted Content Consent Gate**: When `visibility === 'private'` or `visibility === 'business_only'`, `composerAiRoutes.ts` returns HTTP `403` (`{ requiresConsent: true }`) unless `consentGranted: true` was explicitly confirmed by the user in `ComposerAiAssistantPanel`.
- **Portal Access Toggle**: If `composer-ai` is disabled in `ai-connect` portal permissions (`portalAllowed === false`), the backend returns HTTP `403` (`{ portalDisabled: true }`).
- **Quota Enforcement**: If `usage.totalTokens >= usage.dailyLimit`, the backend rejects calls with HTTP `429` (`{ quotaExceeded: true }`).
- **Missing Provider Key**: If neither a user connection nor platform fallback key is available, the gateway returns HTTP `424` (`{ missingProviderKey: true }`).
