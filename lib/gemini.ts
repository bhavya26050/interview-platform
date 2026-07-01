import { GoogleGenerativeAI } from '@google/generative-ai';

let cachedGenAI: GoogleGenerativeAI | null = null;
let geminiUnavailableUntil = 0;
let geminiUnavailableReason: string | null = null;

const GEMINI_COOLDOWN_MS = 15 * 60 * 1000;
const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function getGenAI(): GoogleGenerativeAI {
  if (cachedGenAI) return cachedGenAI;
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  cachedGenAI = new GoogleGenerativeAI(key);
  return cachedGenAI;
}

function markGeminiUnavailable(reason: string) {
  geminiUnavailableReason = reason;
  geminiUnavailableUntil = Date.now() + GEMINI_COOLDOWN_MS;
}

function getUnavailableError(): Error | null {
  if (!geminiUnavailableReason) return null;
  if (Date.now() >= geminiUnavailableUntil) {
    geminiUnavailableReason = null;
    geminiUnavailableUntil = 0;
    return null;
  }

  return new Error(geminiUnavailableReason);
}

async function callWithRetry(prompt: string): Promise<string> {
  const unavailable = getUnavailableError();
  if (unavailable) throw unavailable;

  try {
    const model = getGenAI().getGenerativeModel({
      model: PRIMARY_MODEL,
      generationConfig: { temperature: 0.85, topP: 0.95, maxOutputTokens: 700 },
    });
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    if (text) return text;
    throw new Error('Gemini returned an empty response.');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';

    if (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted')) {
      markGeminiUnavailable('Gemini quota is temporarily exhausted. Please try again later.');
      throw new Error('Gemini quota is temporarily exhausted. Please try again later.');
    }

    if (msg.includes('api_key') || msg.includes('401') || msg.includes('403') || msg.includes('invalid')) {
      markGeminiUnavailable('Gemini auth failed. Check your GEMINI_API_KEY.');
      throw new Error(`Gemini auth failed. Check your GEMINI_API_KEY. Details: ${err instanceof Error ? err.message : err}`);
    }

    throw err instanceof Error ? err : new Error('Gemini request failed.');
  }
}

export async function generateResponse(prompt: string): Promise<string> {
  return callWithRetry(prompt);
}
