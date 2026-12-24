import 'server-only';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createGoogleVertex } from '@ai-sdk/google-vertex';

const modelId = process.env.GEMINI_MODEL ?? 'gemini-3.8-flash';

const useVertex =
  process.env.USE_VERTEX_AI === 'true' ||
  Boolean(process.env.GOOGLE_VERTEX_PROJECT) ||
  Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);

const googleApiKey =
  process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
  process.env.GOOGLE_VERTEX_API_KEY;

export const model = useVertex
  ? createGoogleVertex({
      apiKey: process.env.GOOGLE_VERTEX_API_KEY,
    })(modelId)
  : createGoogleGenerativeAI({
      apiKey: googleApiKey,
    })(modelId);

export function isVertexConfigured(): boolean {
  return Boolean(
    googleApiKey ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.GOOGLE_VERTEX_PROJECT
  );
}
