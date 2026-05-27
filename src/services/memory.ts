import logger from './logger.js';
import { generateEmbedding } from './embeddings.js';
import { insertMemory, getMemories } from './db.js';

export interface Memory {
  id?: string;
  user_jid: string;
  content: string;
  type: 'COMMITMENT' | 'INFO' | 'LINK';
  due_at?: string;
  created_at?: string;
  embedding?: number[];
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function addMemory(memory: Memory) {
  // Generate embedding for semantic search
  const embedding = await generateEmbedding(memory.content);
  
  const dbMemory = {
    ...memory,
    embedding: embedding && embedding.length > 0 ? JSON.stringify(embedding) : undefined
  };

  const data = insertMemory(dbMemory);
  
  return {
    ...data,
    embedding: data.embedding ? JSON.parse(data.embedding) : []
  };
}

export async function searchMemories(jid: string, query: string) {
  const queryEmbedding = await generateEmbedding(query);
  const localMemories = getMemories(jid);

  if (queryEmbedding.length === 0 || localMemories.length === 0) {
    // Fallback to text search if embedding fails or no embeddings stored
    const lowerQuery = query.toLowerCase();
    const data = localMemories
      .filter(m => m.content.toLowerCase().includes(lowerQuery))
      .sort((a, b) => new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime());
    return data.slice(0, 5);
  }

  // Calculate similarity for local memories
  const scored = localMemories
    .map(m => {
      let similarity = 0;
      if (m.embedding) {
        try {
          const emb = JSON.parse(m.embedding);
          similarity = cosineSimilarity(queryEmbedding, emb);
        } catch (err) {
          logger.warn(err, 'Failed to parse stored memory embedding');
        }
      }
      return { ...m, similarity };
    })
    .filter(m => m.similarity >= 0.5) // 50% similarity threshold
    .sort((a, b) => b.similarity - a.similarity);

  return scored.slice(0, 5);
}
