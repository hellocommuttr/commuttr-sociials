import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import { config } from '../config.ts';

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: config.gemini.apiKey() }));

/**
 * Each model has its own free-tier quota (a few requests a minute, a few dozen a day), so when one
 * runs out or is overloaded the next one takes over instead of the draft failing.
 */
const models = () => [...new Set([config.gemini.model, ...config.gemini.fallbacks])];

const retryable = (e: unknown) => /\b(429|503|500|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|high demand)\b/i.test(String((e as Error)?.message ?? e));

export async function generate(params: Omit<GenerateContentParameters, 'model'>): Promise<GenerateContentResponse> {
  let last: unknown;
  for (const model of models()) {
    try {
      return await ai().models.generateContent({ ...params, model });
    } catch (e) {
      last = e;
      if (!retryable(e)) throw e;
      console.warn(`gemini: ${model} unavailable (${String((e as Error).message).slice(0, 80)}), trying the next model`);
    }
  }
  throw last;
}
