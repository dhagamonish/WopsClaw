import {
  DisconnectReason,
  fetchLatestBaileysVersion,
  WASocket,
  downloadMediaMessage,
  useMultiFileAuthState
} from '@whiskeysockets/baileys';
import makeWASocket from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import qrcode from 'qrcode-terminal';
import path from 'path';
import { userLog } from './logger.js';
import { env } from '../config/env.js';
import { parseIntent, processVoiceNote } from './ai.js';
import { state, SessionAction } from './state.js';
import { addReminder, scheduleReminder, startupReminderSweep } from './reminders.js';
import { wopsclawGmail, wopsclawCalendar, wopsclawDrive } from './google.js';
import { addMemory, searchMemories } from './memory.js';
import { analyzeImage } from './vision.js';
import { checkRateLimit } from './limiter.js';
import { broadcastQR, broadcastConnectionOpen } from './dashboard.js';

export async function initializeWhatsApp() {
  const sessionDir = path.resolve('data/whatsapp_session');
  const { state: authState, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();

  userLog('info', `Starting WhatsApp Socket (v${version})`);

  const sock: WASocket = makeWASocket({
    version,
    auth: authState,
    printQRInTerminal: false,
    logger: { level: 'silent' } as any,
    browser: ['Windows', 'Chrome', '114.0.5735.199'],
  });

  state.setSock(sock);

  // HEARTBEAT: Keep socket alive every 5 mins
  setInterval(async () => {
    if (sock.user) {
      await sock.sendPresenceUpdate('available');
    }
  }, 5 * 60 * 1000);

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      // Only show QR code if not already have a session
      userLog('info', 'Scan the QR code below to link WhatsApp');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      const isConflict = statusCode === DisconnectReason.connectionReplaced;

      if (shouldReconnect) {
        const delay = isConflict ? 30000 : 5000;
        if (isConflict) userLog('warn', 'Connection conflict detected. Reconnecting...');
        setTimeout(() => initializeWhatsApp(), delay);
      } else {
        userLog('info', 'WhatsApp disconnected. Session ended.');
      }
    } else if (connection === 'open') {
      userLog('info', '✅ WhatsApp connected successfully!');
      startupReminderSweep(sock);
    }
  });

  sock.ev.on('messages.upsert', async (m) => {
    if (m.type === 'notify') {
      for (const msg of m.messages) {
        const remoteJid = msg.key.remoteJid;
        if (!remoteJid) continue;

        let text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';

        const ownJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : null;
        let isCommand = false;

        if (msg.key.fromMe) {
          // Self-conversation: remoteJid is our own JID, and the text doesn't start with bot emojis
          if (ownJid && remoteJid === ownJid) {
            const isBotReply = /^[🚨🧠🕵️‍♂️✅🤔⚙️❌🌅]/.test(text.trim());
            if (!isBotReply) {
              isCommand = true;
            }
          }
        } else {
          // Message sent from someone else: check if it matches the authorized owner
          const cleanJid = remoteJid.split('@')[0];
          const authorizedNumber = env.AUTHORIZED_USER_NUMBER;

          if (authorizedNumber && cleanJid === authorizedNumber) {
            isCommand = true;
          } else if (ownJid && remoteJid === ownJid) {
            // Also accept if sent from another of our own linked devices to self-chat
            isCommand = true;
          }
        }

        if (!isCommand) continue;

        // Handle Images
        if (!text && msg.message?.imageMessage) {
          userLog('info', 'Processing Image Message...');
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const intent = await analyzeImage(buffer as Buffer, 'image/jpeg');
          if (intent) await handleIntent(sock, msg, intent, buffer as Buffer, 'image/jpeg');
          continue;
        }

        // Handle Voice Notes
        if (!text && msg.message?.audioMessage) {
          userLog('info', 'Processing Voice Note...');
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const intent = await processVoiceNote(buffer as Buffer);
          await handleIntent(sock, msg, intent);
          continue;
        }

        try {
          // Rate Limit Check
          if (!checkRateLimit(msg.key.remoteJid!)) {
            userLog('warn', 'Rate limit exceeded');
            continue;
          }

          // INTERACTIVE CHOICE HANDLING
          const currentSession = state.getSession(msg.key.remoteJid!);
          const choice = text.trim();

          if (currentSession && /^\d+$/.test(choice)) {
            const selectedAction = currentSession.find(a => a.id === choice);
            if (selectedAction) {
              await executeAction(sock, msg, selectedAction);
              state.clearSession(msg.key.remoteJid!);
              continue;
            }
          }

          // NORMAL INTENT HANDLING
          const intent = await parseIntent(text);
          await handleIntent(sock, msg, intent);
        } catch (err) {
          userLog('error', 'Message processing failed');
        }
      }
    }
  });
}

async function handleIntent(sock: any, msg: any, intent: any, buffer?: Buffer, mimeType?: string) {
  if (intent.type === 'UNKNOWN') return;

  // SEMANTIC RECALL
  if (intent.type === 'MEMORY_QUERY') {
    const memories = await searchMemories(msg.key.remoteJid!, intent.summary);
    if (memories.length === 0) {
      await sock.sendMessage(msg.key.remoteJid!, { text: `🧐 *Wopsclaw Recall*\n\nI couldn't find any specific memories matching that query.` });
    } else {
      let response = `🧠 *Wopsclaw Recall: Found ${memories.length} matches*\n`;
      memories.forEach((m: any, i: number) => {
        const date = m.created_at ? new Date(m.created_at).toLocaleDateString() : 'Recent';
        response += `\n${i+1}. ${m.content} _(${date})_`;
      });
      await sock.sendMessage(msg.key.remoteJid!, { text: response });
    }
    return;
  }

  // SILENT MEMORY SAVE
  if (intent.extracted_memories && intent.extracted_memories.length > 0) {
    for (const mem of intent.extracted_memories) {
      await addMemory({
        user_jid: msg.key.remoteJid!,
        content: mem.content,
        type: mem.type || 'INFO',
        due_at: mem.due_at
      }).catch(e => {/* Silently fail for memory save */});
    }
  }

  if (intent.type === 'CLARIFY') {
    await sock.sendMessage(msg.key.remoteJid!, { text: `🤔 *Wopsclaw Needs Clarity*\n\n${intent.summary}` });
    return;
  }

  // Generate Interactive Hub
  const actions = intent.suggested_actions || [];
  if (actions.length > 0) {
    // Attach buffer to actions if present
    const actionsWithMedia = actions.map((a: any) => ({ ...a, buffer, mimeType }));
    state.setSession(msg.key.remoteJid!, actionsWithMedia);

    let menu = `🕵️‍♂️ *Wopsclaw Intelligence Hub*\n\n${intent.summary}\n\n*What should I do?*\n`;
    actions.forEach((a: any, index: number) => {
      const id = a.id || a.option_id || (index + 1).toString();
      const label = a.label || a.text || a.action || intent.summary || 'Execute';
      menu += `\n${id}. ${label}`;
    });
    menu += `\n\n_Reply with the number to execute._`;
    await sock.sendMessage(msg.key.remoteJid!, { text: menu });
  } else {
    // Default fallback - only show for high confidence intents
    if (intent.confidence && intent.confidence > 0.7) {
      await sock.sendMessage(msg.key.remoteJid!, { text: `✅ *Wopsclaw Understood:*\n${intent.summary}` });
    }
    // For low confidence, don't respond to avoid spam
  }
}

async function executeAction(sock: any, msg: any, action: SessionAction) {
  try {
    await sock.sendMessage(msg.key.remoteJid!, { text: `⚙️ *Executing:* ${action.label}...` });

    let result = '';
    if (action.type === 'GMAIL') {
      result = await wopsclawGmail(action.data.query, action.data.action, action.data);
    } else if (action.type === 'CALENDAR') {
      result = await wopsclawCalendar(action.data.summary, action.data.action, action.data);
    } else if (action.type === 'REMINDER') {
      const reminder = await addReminder({
        user_jid: msg.key.remoteJid!,
        text: action.summary || action.label || 'New Reminder',
        due_at: action.data.dueAt || new Date().toISOString(),
        status: 'PENDING'
      });
      scheduleReminder(sock, reminder);
      result = '✅ Reminder set successfully.';
    } else if (action.type === 'DRIVE') {
      if (!action.buffer) throw new Error('No media found to upload');
      const fileName = action.data.fileName || `Wopsclaw_Upload_${Date.now()}.jpg`;
      const link = await wopsclawDrive(fileName, action.mimeType || 'image/jpeg', action.buffer);
      result = `📁 File successfully saved to Google Drive!\n🔗 View: ${link}`;
    }

    await sock.sendMessage(msg.key.remoteJid!, { text: `✅ *Task Completed*\n\n${result}` });
  } catch (err: any) {
    userLog('error', `Execution failed: ${err.message}`);
    await sock.sendMessage(msg.key.remoteJid!, { text: `❌ Oops! Something went wrong: ${err.message}` });
  }
}