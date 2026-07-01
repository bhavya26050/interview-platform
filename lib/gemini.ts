import { GoogleGenerativeAI } from '@google/generative-ai';

let cachedGenAI: GoogleGenerativeAI | null = null;

function getGenAI(): GoogleGenerativeAI {
  if (cachedGenAI) return cachedGenAI;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY environment variable is not set');
  }
  cachedGenAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  return cachedGenAI;
}

// Try multiple models in order of preference (free tier compatible)
const MODEL_FALLBACKS = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-pro',
];

export async function generateResponse(prompt: string): Promise<string> {
  const genAI = getGenAI();
  let lastError: Error | null = null;

  for (const modelName of MODEL_FALLBACKS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: 0.85,
          topP: 0.95,
          maxOutputTokens: 600,
        },
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();
      if (text) return text;
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const msg = lastError.message.toLowerCase();

      // Rate limit — return graceful fallback immediately
      if (msg.includes('429') || msg.includes('quota')) {
        return "I appreciate your response. Could you please elaborate a bit more on that point?";
      }

      // Model not found — try next fallback
      if (msg.includes('not found') || msg.includes('404') || msg.includes('invalid')) {
        continue;
      }

      // Auth error — key is invalid
      if (msg.includes('api key') || msg.includes('401') || msg.includes('403')) {
        throw new Error(`Invalid Gemini API key. Please check your GEMINI_API_KEY environment variable. Details: ${lastError.message}`);
      }

      // Other errors — try next model
      continue;
    }
  }

  // All models failed — return a graceful interview fallback
  console.error('All Gemini models failed:', lastError);
  return "That's an interesting point. Could you walk me through your thinking on that in more detail?";
}
