import { GoogleGenAI } from '@google/genai';

/** Supported Gemini model IDs (fail closed on unknown in gateway). */
export const GEMINI_SUPPORTED_MODELS = [
  'gemini-2.0-flash',
  'gemini-2.0-flash-001',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-1.5-flash-8b',
] as const;

export async function executeGeminiRequest(params: {
  apiKey?: string;
  model: string;
  prompt: string;
  systemInstruction?: string;
  responseSchema?: any;
  imagePart?: { data: string; mimeType: string };
  audioPart?: { data: string; mimeType: string };
}) {
  const { apiKey, model, prompt, systemInstruction, responseSchema, imagePart, audioPart } = params;
  // Fail closed: no silent platform-key fallback. Caller must supply BYOK or explicit platform policy key.
  if (!apiKey) {
    throw new Error(
      'Gemini API key is required. Connect a personal/business key (BYOK) or enable platform AI with consent.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'paikarmart-ai-connect' },
    },
  });

  const contents: any = [];
  if (imagePart) contents.push({ inlineData: imagePart });
  if (audioPart) contents.push({ inlineData: audioPart });
  contents.push({ text: prompt });

  const config: any = {};
  if (systemInstruction) config.systemInstruction = systemInstruction;
  if (responseSchema) {
    config.responseMimeType = 'application/json';
    config.responseSchema = responseSchema;
  }

  const safeModel =
    model && (GEMINI_SUPPORTED_MODELS as readonly string[]).includes(model)
      ? model
      : 'gemini-2.0-flash';

  const response = await ai.models.generateContent({
    model: safeModel,
    contents: contents.length === 1 && !imagePart && !audioPart ? prompt : { parts: contents },
    config,
  });

  return {
    text: response.text || '',
    candidates: response.candidates || [],
  };
}
