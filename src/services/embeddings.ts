import { GoogleGenerativeAI } from '@google/generative-ai';
import { OpenAI } from 'openai';
import { env } from '../config/env.js';
import logger from './logger.js';

export async function generateEmbedding(text: string): Promise<number[]> {
  const provider = env.EMBEDDING_PROVIDER || 'none';

  if (provider === 'gemini') {
    if (!env.GEMINI_API_KEY) {
      logger.warn('Gemini API Key missing, skipping embedding generation');
      return [];
    }
    try {
      const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
      const result = await model.embedContent(text);
      return result.embedding.values;
    } catch (err) {
      logger.error(err, 'Failed to generate embedding with Gemini');
      return [];
    }
  }

  if (provider === 'openai') {
    if (!env.OPENAI_API_KEY) {
      logger.warn('OpenAI API Key missing, skipping embedding generation');
      return [];
    }
    try {
      const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });
      const response = await openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: text,
      });
      return response.data[0].embedding;
    } catch (err) {
      logger.error(err, 'Failed to generate embedding with OpenAI');
      return [];
    }
  }

  if (provider === 'ollama') {
    try {
      const host = env.OLLAMA_HOST || 'http://localhost:11434';
      const model = env.OLLAMA_EMBEDDING_MODEL || 'nomic-embed-text';
      
      const response = await fetch(`${host}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: text,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama embedding call failed: ${response.statusText}`);
      }

      const data = await response.json() as any;
      return data.embedding || [];
    } catch (err) {
      logger.error(err, 'Failed to generate embedding with Ollama');
      return [];
    }
  }

  return [];
}
