import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY!;

if (!GEMINI_API_KEY) {
  throw new Error('Please define the GEMINI_API_KEY environment variable in .env.local');
}

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

export const geminiModel = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash-exp',
  generationConfig: {
    temperature: 0.85,
    topP: 0.95,
    maxOutputTokens: 512,
  },
});

export async function generateResponse(prompt: string): Promise<string> {
  try {
    const result = await geminiModel.generateContent(prompt);
    const response = await result.response;
    return response.text().trim();
  } catch (error: unknown) {
    console.error('Gemini API error:', error);
    // Graceful fallback
    if (error instanceof Error && error.message.includes('429')) {
      return "I apologize for the brief pause. Could you please repeat your last point?";
    }
    throw error;
  }
}
