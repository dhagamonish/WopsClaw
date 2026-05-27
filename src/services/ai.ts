import { OpenAI } from 'openai';
import Groq from 'groq-sdk';
import { env } from '../config/env.js';
import logger from './logger.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Clients are created lazily or based on presence of API keys
let groqClient: Groq | null = null;
let openaiClient: OpenAI | null = null;
let openrouterClient: OpenAI | null = null;

function getGroqClient() {
  if (!groqClient && env.GROQ_API_KEY) {
    groqClient = new Groq({ apiKey: env.GROQ_API_KEY });
  }
  return groqClient;
}

function getOpenAIClient() {
  if (!openaiClient && env.OPENAI_API_KEY) {
    openaiClient = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  }
  return openaiClient;
}

function getOpenRouterClient() {
  if (!openrouterClient && env.OPENROUTER_API_KEY) {
    openrouterClient = new OpenAI({
      apiKey: env.OPENROUTER_API_KEY,
      baseURL: 'https://openrouter.ai/api/v1'
    });
  }
  return openrouterClient;
}

export type IntentType = 'CALENDAR' | 'GMAIL' | 'REMINDER' | 'CLARIFY' | 'MEMORY_QUERY' | 'UNKNOWN';

export interface WopsclawIntent {
  type: IntentType;
  summary: string;
  data: any;
  confidence: number;
  suggested_actions?: any[];
  extracted_memories?: any[];
}

const SYSTEM_PROMPT = `
You are Wopsclaw EA, a stoic and efficient executive assistant.
Your task is to parse user input into structured JSON intents.

Supported Intent Types:
1. CALENDAR: Scheduling or checking meetings.
2. GMAIL: Sending, drafting, or searching emails.
3. REMINDER: Setting follow-up tasks.
4. CLARIFY: When critical info is missing.
5. MEMORY_QUERY: When the user asks about past promises, information, or "what did I say/do".
6. UNKNOWN: Chatter or unintelligible.

Output JSON Format:
{
  "type": "INTENT_TYPE",
  "summary": "Short summary",
  "data": { ... },
  "confidence": 0.0 to 1.0,
  "suggested_actions": [
    { "id": "1", "label": "🚀 Send Now", "type": "GMAIL", "summary": "Draft and send email", "data": { ... } }
  ],
}

IMPORTANT RULES:
- ALWAYS include a "summary" field in every suggested_action.
- ALWAYS use the exact keys "id", "label", "type", and "summary" in suggested_actions.
- ALWAYS provide at least 2-3 'suggested_actions' for GMAIL and CALENDAR requests.
- For GMAIL, include both 'send' and 'draft' as separate options.
- Use high-impact emojis in the 'label'.
- ALWAYS look for implicit promises (e.g. "I'll call you later") or facts (e.g. "My flight is tomorrow") and include them in 'extracted_memories'.
- Output ONLY valid JSON.
`;

export async function getChatCompletion(
  messages: any[],
  jsonMode: boolean = false
): Promise<string> {
  const provider = env.LLM_PROVIDER || 'groq';

  if (provider === 'groq') {
    const client = getGroqClient();
    if (!client) {
      throw new Error('Groq client requested but GROQ_API_KEY is not configured.');
    }
    const completion = await client.chat.completions.create({
      model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      messages,
      response_format: jsonMode ? { type: 'json_object' } : undefined,
      temperature: 0.1,
    });
    return completion.choices[0].message.content || '';
  }

  if (provider === 'openai') {
    const client = getOpenAIClient();
    if (!client) {
      throw new Error('OpenAI client requested but OPENAI_API_KEY is not configured.');
    }
    const completion = await client.chat.completions.create({
      model: env.OPENAI_MODEL || 'gpt-4o-mini',
      messages,
      response_format: jsonMode ? { type: 'json_object' } : undefined,
      temperature: 0.1,
    });
    return completion.choices[0].message.content || '';
  }

  if (provider === 'openrouter') {
    const client = getOpenRouterClient();
    if (!client) {
      throw new Error('OpenRouter client requested but OPENROUTER_API_KEY is not configured.');
    }
    const completion = await client.chat.completions.create({
      model: env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
      messages,
      response_format: jsonMode ? { type: 'json_object' } : undefined,
      temperature: 0.1,
    });
    return completion.choices[0].message.content || '';
  }

  if (provider === 'ollama') {
    try {
      const response = await fetch(`${env.OLLAMA_HOST}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.OLLAMA_MODEL || 'llama3.3',
          messages,
          stream: false,
          format: jsonMode ? 'json' : undefined,
          options: {
            temperature: 0.1,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama Chat API returned status ${response.status}: ${response.statusText}`);
      }

      const data = await response.json() as any;
      return data.message?.content || '';
    } catch (err: any) {
      logger.error(err, 'Failed to complete chat via Ollama');
      throw err;
    }
  }

  throw new Error(`Unsupported LLM provider: ${provider}`);
}

export async function parseIntent(text: string): Promise<WopsclawIntent> {
  const now = new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const dynamicPrompt = `${SYSTEM_PROMPT}\n\nCURRENT_TIME_IN_INDIA: ${now}\nIMPORTANT: For reminders, always calculate the 'dueAt' field as a UTC ISO string based on the current time provided above.`;

  try {
    const content = await getChatCompletion([
      { role: 'system', content: dynamicPrompt },
      { role: 'user', content: text }
    ], true);

    const parsed = JSON.parse(content || '{}') as WopsclawIntent;
    logger.info({ intent: parsed.type, confidence: parsed.confidence }, 'Intent Parsed via LLM');
    return parsed;
  } catch (err: any) {
    logger.error({ message: err.message }, 'Failed to parse intent');
    return { type: 'UNKNOWN', summary: 'Error parsing intent', data: {}, confidence: 0 };
  }
}

export async function processVoiceNote(audioBuffer: Buffer): Promise<WopsclawIntent> {
  let transcriptionText = '';
  const tempFile = path.join(os.tmpdir(), `wopsclaw_voice_${Date.now()}.ogg`);
  fs.writeFileSync(tempFile, audioBuffer);

  try {
    const groqCl = getGroqClient();
    const openaiCl = getOpenAIClient();

    if (groqCl) {
      logger.info('Transcribing audio via Groq Whisper...');
      const transcription = await groqCl.audio.transcriptions.create({
        file: fs.createReadStream(tempFile),
        model: 'whisper-large-v3-turbo',
      });
      transcriptionText = transcription.text;
    } else if (openaiCl) {
      logger.info('Transcribing audio via OpenAI Whisper...');
      const transcription = await openaiCl.audio.transcriptions.create({
        file: fs.createReadStream(tempFile),
        model: 'whisper-1',
      });
      transcriptionText = transcription.text;
    } else {
      logger.warn('No transcription provider configured (neither Groq nor OpenAI API key is set)');
      fs.unlinkSync(tempFile);
      return { type: 'UNKNOWN', summary: 'Voice processing disabled (No API Key)', data: {}, confidence: 0 };
    }

    fs.unlinkSync(tempFile);
    logger.info({ text: transcriptionText }, 'Audio Transcribed successfully');
    return await parseIntent(transcriptionText);
  } catch (err: any) {
    if (fs.existsSync(tempFile)) {
      try {
        fs.unlinkSync(tempFile);
      } catch {}
    }
    logger.error({ message: err.message }, 'Failed to process voice note');
    return { type: 'UNKNOWN', summary: 'Error processing audio', data: {}, confidence: 0 };
  }
}
