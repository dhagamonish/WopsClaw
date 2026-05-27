import { google } from 'googleapis';
import { env } from '../config/env.js';
import logger from './logger.js';
import { getGoogleTokens, saveGoogleTokens } from './db.js';

const oauth2Client = new google.auth.OAuth2(
  env.GOOGLE_CLIENT_ID,
  env.GOOGLE_CLIENT_SECRET,
  env.GOOGLE_REDIRECT_URI
);

// Scopes for Gmail and Calendar
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/drive.file'
];

/**
 * Loads tokens from SQLite
 */
export async function loadTokens() {
  return getGoogleTokens('wopsclaw_owner');
}

export async function isGoogleAuthorized(): Promise<boolean> {
  const tokens = await loadTokens();
  return !!tokens;
}

/**
 * Saves tokens to SQLite
 */
export async function saveTokens(tokens: any) {
  try {
    saveGoogleTokens(tokens, 'wopsclaw_owner');
    logger.info('Google tokens saved to SQLite');
  } catch (err) {
    logger.error(err, 'Failed to save Google tokens to SQLite');
  }
}

export function getAuthUrl() {
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent'
  });
}

export async function wopsclawGmail(query: string, action: string = 'search', details?: any) {
  const tokens = await loadTokens();
  if (!tokens) throw new Error('Google account not connected');
  
  oauth2Client.setCredentials(tokens);
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

  if (action === 'search') {
    const res = await gmail.users.messages.list({ userId: 'me', q: query, maxResults: 3 });
    if (!res.data.messages) return "No emails found for that query.";
    
    let summary = "I found these recent emails:\n";
    for (const msg of res.data.messages) {
      const detail = await gmail.users.messages.get({ userId: 'me', id: msg.id! });
      const subject = detail.data.payload?.headers?.find(h => h.name === 'Subject')?.value;
      summary += `- ${subject}\n`;
    }
    return summary;
  } 
  
  if (action === 'draft' || action === 'send') {
    if (!details?.to) {
      throw new Error('No recipient email address found. Please specify who to send to.');
    }

    const raw = Buffer.from(
      `To: ${details.to}\r\n` +
      `Subject: ${details.subject || '(No Subject)'}\r\n\r\n` +
      `${details.body || ''}`
    ).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    if (action === 'draft') {
      await gmail.users.drafts.create({
        userId: 'me',
        requestBody: { message: { raw } }
      });
      return `Draft created for ${details.to}. Subject: ${details.subject}`;
    } else {
      await gmail.users.messages.send({
        userId: 'me',
        requestBody: { raw }
      });
      return `Email sent successfully to ${details.to}! 🚀`;
    }
  }

  return "Action not yet supported.";
}

export async function wopsclawCalendar(query: string, action: string = 'list', details?: any) {
  const tokens = await loadTokens();
  if (!tokens) throw new Error('Google account not connected');
  
  oauth2Client.setCredentials(tokens);
  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  if (action === 'list') {
    const res = await calendar.events.list({
      calendarId: 'primary',
      timeMin: new Date().toISOString(),
      maxResults: 5,
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = res.data.items;
    if (!events || events.length === 0) return "Your calendar is clear.";

    let summary = "Upcoming events:\n";
    events.forEach(event => {
      const start = event.start?.dateTime || event.start?.date;
      summary += `- ${event.summary} (${start})\n`;
    });
    return summary;
  }

  if (action === 'create') {
    const res = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: {
        summary: details.summary,
        description: details.description || 'Created by Wopsclaw EA',
        start: { dateTime: details.startTime, timeZone: 'UTC' },
        end: { dateTime: details.endTime, timeZone: 'UTC' },
      },
    });
    return `Event created: ${details.summary} at ${details.startTime}`;
  }

  return "Calendar action not supported.";
}

import { Readable } from 'stream';

export async function wopsclawDrive(fileName: string, mimeType: string, buffer: Buffer) {
  const tokens = await loadTokens();
  if (!tokens) throw new Error('Google account not connected');
  
  oauth2Client.setCredentials(tokens);
  const drive = google.drive({ version: 'v3', auth: oauth2Client });

  // 1. Find or Create "Wopsclaw Vault" folder
  let folderId = '';
  const folderRes = await drive.files.list({
    q: "name = 'Wopsclaw Vault' and mimeType = 'application/vnd.google-apps.folder'",
    fields: 'files(id)'
  });

  if (folderRes.data.files && folderRes.data.files.length > 0) {
    folderId = folderRes.data.files[0].id!;
  } else {
    const folder = await drive.files.create({
      requestBody: {
        name: 'Wopsclaw Vault',
        mimeType: 'application/vnd.google-apps.folder'
      },
      fields: 'id'
    });
    folderId = folder.data.id!;
  }

  // 2. Upload File
  const fileMetadata = {
    name: fileName,
    parents: [folderId]
  };
  const media = {
    mimeType: mimeType,
    body: Readable.from(buffer)
  };

  const file = await drive.files.create({
    requestBody: fileMetadata,
    media: media,
    fields: 'id, webViewLink'
  });

  return file.data.webViewLink;
}

export { oauth2Client };
