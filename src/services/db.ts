import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import logger from './logger.js';

// Ensure data directory exists (only for file-based database)
const dataDir = path.resolve('data');
// Check if we should use in-memory database (for testing)
const useInMemory = process.env.USE_IN_MEMORY_DB === 'true';
const dbPath = useInMemory ? ':memory:' : path.join(dataDir, 'wopsclaw.db');

// Only create directory if using file-based database
if (!useInMemory && !fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

logger.info(`Initializing SQLite Database at: ${dbPath}`);

const db = new Database(dbPath);

// Enable WAL journal mode for performance and write concurrency
db.pragma('journal_mode = WAL');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS google_tokens (
    user_id TEXT PRIMARY KEY,
    tokens TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memories (
    id TEXT PRIMARY KEY,
    user_jid TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL,
    due_at TEXT,
    created_at TEXT NOT NULL,
    embedding TEXT
  );

  CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    user_jid TEXT NOT NULL,
    text TEXT NOT NULL,
    due_at TEXT NOT NULL,
    status TEXT NOT NULL
  );
`);

export interface DBMemory {
  id?: string;
  user_jid: string;
  content: string;
  type: 'COMMITMENT' | 'INFO' | 'LINK';
  due_at?: string;
  created_at?: string;
  embedding?: string; // JSON string representing number[]
}

export interface DBReminder {
  id?: string;
  user_jid: string;
  text: string;
  due_at: string;
  status: 'PENDING' | 'SENT' | 'CANCELLED';
}

// Google Tokens DAO
export function getGoogleTokens(userId: string = 'wopsclaw_owner'): any | null {
  try {
    const row = db.prepare('SELECT tokens FROM google_tokens WHERE user_id = ?').get(userId) as { tokens: string } | undefined;
    if (!row) return null;
    return JSON.parse(row.tokens);
  } catch (err) {
    logger.error(err, 'Failed to read Google tokens from SQLite');
    return null;
  }
}

export function saveGoogleTokens(tokens: any, userId: string = 'wopsclaw_owner'): void {
  try {
    const stmt = db.prepare(`
      INSERT INTO google_tokens (user_id, tokens, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        tokens = excluded.tokens,
        updated_at = excluded.updated_at
    `);
    stmt.run(userId, JSON.stringify(tokens), new Date().toISOString());
  } catch (err) {
    logger.error(err, 'Failed to save Google tokens to SQLite');
    throw err;
  }
}

// Memories DAO
export function insertMemory(memory: DBMemory): DBMemory {
  try {
    const id = memory.id || crypto.randomUUID();
    const createdAt = memory.created_at || new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO memories (id, user_jid, content, type, due_at, created_at, embedding)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id,
      memory.user_jid,
      memory.content,
      memory.type,
      memory.due_at || null,
      createdAt,
      memory.embedding || null
    );
    return { ...memory, id, created_at: createdAt };
  } catch (err) {
    logger.error(err, 'Failed to insert memory into SQLite');
    throw err;
  }
}

export function getMemories(jid: string): DBMemory[] {
  try {
    const rows = db.prepare('SELECT * FROM memories WHERE user_jid = ?').all(jid) as DBMemory[];
    return rows;
  } catch (err) {
    logger.error(err, 'Failed to get memories from SQLite');
    return [];
  }
}

// Reminders DAO
export function insertReminder(reminder: DBReminder): DBReminder {
  try {
    const id = reminder.id || crypto.randomUUID();
    const stmt = db.prepare(`
      INSERT INTO reminders (id, user_jid, text, due_at, status)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, reminder.user_jid, reminder.text, reminder.due_at, reminder.status);
    return { ...reminder, id };
  } catch (err) {
    logger.error(err, 'Failed to insert reminder into SQLite');
    throw err;
  }
}

export function updateReminderStatus(id: string, status: DBReminder['status']): void {
  try {
    db.prepare('UPDATE reminders SET status = ? WHERE id = ?').run(status, id);
  } catch (err) {
    logger.error(err, 'Failed to update reminder status in SQLite');
    throw err;
  }
}

export function getPendingReminders(): DBReminder[] {
  try {
    return db.prepare("SELECT * FROM reminders WHERE status = 'PENDING'").all() as DBReminder[];
  } catch (err) {
    logger.error(err, 'Failed to fetch pending reminders from SQLite');
    return [];
  }
}

// Google Tokens DAO (continued)
export function deleteGoogleTokens(userId: string = 'wopsclaw_owner'): void {
  try {
    db.prepare('DELETE FROM google_tokens WHERE user_id = ?').run(userId);
  } catch (err) {
    logger.error(err, 'Failed to delete Google tokens from SQLite');
    throw err;
  }
}
