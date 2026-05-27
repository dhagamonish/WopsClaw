import cron from 'node-cron';
import { state } from './state.js';
import logger from './logger.js';
import { env } from '../config/env.js';
import { wopsclawCalendar } from './google.js';
import { getPendingReminders, getMemories } from './db.js';
import { getChatCompletion } from './ai.js';

export function setupProactiveTasks() {
  // 1. Morning Briefing: 9:00 AM IST (3:30 AM UTC)
  cron.schedule('30 3 * * *', async () => {
    logger.info('Running Morning Intelligence Briefing...');
    await sendMorningBrief();
  });
}

async function sendMorningBrief() {
  const sock = state.getSock();
  const jid = env.AUTHORIZED_USER_NUMBER + '@s.whatsapp.net';
  
  if (!sock) {
    logger.warn('WhatsApp not connected, skipping morning brief');
    return;
  }

  try {
    // A. Gather Data
    const calendar = await wopsclawCalendar('', 'list').catch(() => 'No calendar data');
    
    const reminders = getPendingReminders().slice(0, 5);
    
    const memories = getMemories(jid)
      .filter(m => m.type === 'COMMITMENT')
      .sort((a, b) => new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime())
      .slice(0, 5);

    // B. AI Synthesis
    const prompt = `
      You are Wopsclaw EA. Generate a concise, stoic Morning Intelligence Brief for your executive.
      
      DATA:
      - Calendar: ${calendar}
      - Pending Reminders: ${reminders?.map(r => r.text).join(', ')}
      - Recent Commitments: ${memories?.map(m => m.content).join(', ')}
      
      Format:
      🌅 *Daily Intelligence Brief*
      
      *Today's Schedule:*
      (Bullet points)
      
      *Active Commitments:*
      (Bullet points)
      
      *Action Items:*
      (Bullet points)
      
      Keep it brief and high-impact.
    `;

    const brief = await getChatCompletion([{ role: 'user', content: prompt }], false);
    if (brief) {
      await sock.sendMessage(jid, { text: brief });
      logger.info('Morning brief sent successfully');
    }
  } catch (err) {
    logger.error(err, 'Failed to generate morning brief');
  }
}
