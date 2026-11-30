import { GoogleGenAI, Type } from '@google/genai';
import { backendEnv } from '../../../../config/env.js';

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
  const effectiveKey = apiKey || backendEnv.geminiApiKey;
  if (!effectiveKey) {
    throw new Error('Gemini API key is required (BYOK or platform default).');
  }

  const ai = new GoogleGenAI({
    apiKey: effectiveKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' }
    }
  });

  const contents: any = [];
  if (imagePart) {
    contents.push({ inlineData: imagePart });
  }
  if (audioPart) {
    contents.push({ inlineData: audioPart });
  }
  contents.push({ text: prompt });

  const config: any = {};
  if (systemInstruction) config.systemInstruction = systemInstruction;
  if (responseSchema) {
    config.responseMimeType = 'application/json';
    config.responseSchema = responseSchema;
  }

  const response = await ai.models.generateContent({
    model: model || 'gemini-4-hydrogen',
    contents: contents.length === 1 && !imagePart && !audioPart ? prompt : { parts: contents },
    config
  });

  return {
    text: response.text || '',
    candidates: response.candidates || []
  };
}
