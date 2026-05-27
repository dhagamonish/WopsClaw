import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  GEMINI_API_KEY: z.string().default(''),
  GROQ_API_KEY: z.string().default(''),
  DASHBOARD_PORT: z.string().default(process.env.PORT || '3000'),
  AUTHORIZED_USER_NUMBER: z.string().default(''),
  SUPABASE_URL: z.string().default(''),
  SUPABASE_ANON_KEY: z.string().default(''),
  // Google OAuth App Credentials
  // Developers: replace these with your own project's credentials in your open-source repo
  // so that your users can connect to Gmail/Calendar in one-click without creating their own Google Cloud Console projects.
  GOOGLE_CLIENT_ID: z.string().default('1082531631526-placeholder.apps.googleusercontent.com'),
  GOOGLE_CLIENT_SECRET: z.string().default('GOCSPX-placeholdersecret'),
  GOOGLE_REDIRECT_URI: z.string().default('http://localhost:3000/oauth2callback'),
  WA_PHONE_NUMBER: z.string().default(''),
  WA_SESSION_ID: z.string().default('wopsclaw_production_main'),
  
  // Local/Open-Source & Multi-Provider Additions
  LLM_PROVIDER: z.enum(['groq', 'openai', 'ollama', 'openrouter']).default('groq'),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  OPENAI_API_KEY: z.string().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  OLLAMA_HOST: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('llama3.3'),
  OPENROUTER_API_KEY: z.string().default(''),
  OPENROUTER_MODEL: z.string().default('openai/gpt-4o-mini'),
  EMBEDDING_PROVIDER: z.enum(['gemini', 'openai', 'ollama', 'none']).default('gemini'),
  OLLAMA_EMBEDDING_MODEL: z.string().default('nomic-embed-text'),
});

export const env = envSchema.parse(process.env);
