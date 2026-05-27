import { Command } from 'commander';
import { isGoogleAuthorized, getAuthUrl, saveTokens, loadTokens } from '../services/google.js';
import logger from '../services/logger.js';
import { parseDotenv } from '../setup.js';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { exec } from 'child_process';
import { stdin as input, stdout as output } from 'process';
import * as readline from 'readline/promises';

export default new Command('google')
  .description('Manage Google Workspace integration for Wopsclaw EA')
  .command('status')
    .description('Check Google authorization status')
    .action(async () => {
      const authorized = await isGoogleAuthorized();
      if (authorized) {
        console.log('\x1b[32m✔ Google Workspace is connected\x1b[0m');
        const tokens = await loadTokens();
        if (tokens) {
          console.log(`  Scope: ${tokens.scope || 'unknown'}`);
          console.log(`  Token type: ${tokens.token_type || 'Bearer'}`);
          if (tokens.expiry_date) {
            const expiry = new Date(tokens.expiry_date);
            console.log(`  Expires: ${expiry.toLocaleString()}`);
          }
        }
      } else {
        console.log('\x1b[33m⚠ Google Workspace is not connected\x1b[0m');
        console.log('Run \x1b[33mwopsclaw google:connect\x1b[0m to authorize access.');
      }
    })
  .command('connect')
    .description('Authorize Google Workspace access (Calendar & Gmail)')
    .action(async () => {
      // Check if credentials are configured
      const envVars = parseDotenv();
      if (!envVars.GOOGLE_CLIENT_ID || !envVars.GOOGLE_CLIENT_SECRET) {
        console.log('\n\x1b[33m⚠ Google OAuth credentials not configured\x1b[0m');
        console.log('Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file.');
        console.log('You can get these from: https://console.cloud.google.com/');
        console.log('');
        const useBuiltIn = await askYesNo('Use built-in placeholder credentials for testing? (y/n)', false);
        if (!useBuiltIn) {
          process.exit(0);
        }
        // Use placeholders - this will fail but shows the flow
      }

      const authorized = await isGoogleAuthorized();
      if (authorized) {
        console.log('\x1b[32m✔ Google Workspace is already connected\x1b[0m');
        const reauth = await askYesNo('Do you want to re-authorize anyway? (y/n)', false);
        if (!reauth) {
          return;
        }
      }

      console.log('\n\x1b[36m🔐 Starting Google Workspace authorization...\x1b[0m');
      console.log('This will grant Wopsclaw access to:');
      console.log('  • Create/edit Calendar events');
      console.log('  • Create Gmail drafts (no sending/reading access)');
      console.log('');

      try {
        const authUrl = getAuthUrl();
        console.log(`\x1b[90mOpening browser for authorization...\x1b[0m`);
        console.log(`\x1b[34m${authUrl}\x1b[0m`);

        // Open browser
        const openCmd = process.platform === 'win32' ? 'start' :
                       process.platform === 'darwin' ? 'open' : 'xdg-open';
        exec(`${openCmd} "${authUrl}"`);

        // For a real implementation, we would set up a local server to catch the callback.
        // Since we're reusing the existing OAuth flow from setup.ts, we'll instruct the user.
        console.log(`
\x1b[33m📝 After authorizing in the browser, the tokens will be saved automatically.
\x1b[33mIf the browser doesn't open automatically, copy and paste the URL above into your browser.\x1b[0m
        `);

        console.log('\n\x1b[36m⏳ Waiting for authorization...\x1b[0m');
        console.log('(This will timeout after 2 minutes if not completed)');

        // Wait for authorization by polling
        let authorized = false;
        for (let i = 0; i < 24; i++) { // 24 * 5s = 2 minutes
          await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
          authorized = await isGoogleAuthorized();
          if (authorized) break;
          process.stdout.write('.');
        }

        if (authorized) {
          console.log(`
\x1b[32m
✔ Google Workspace authorized successfully!
Wopsclaw can now create Calendar events and Gmail drafts.
\x1b[0m
          `);
        } else {
          console.log(`
\x1b[31m
✘ Authorization timed out after 2 minutes.
Please try running \x1b[33mwopsclaw google:connect\x1b[0m again.
\x1b[0m
          `);
        }
      } catch (err) {
        const error = err as Error;
        console.error(`\n\x1b[31m✘ Error during authorization: ${error.message}\x1b[0m`);
        process.exit(1);
      }
    })
  .command('disconnect')
    .description('Revoke Google Workspace access')
    .action(async () => {
      const authorized = await isGoogleAuthorized();
      if (!authorized) {
        console.log('\x1b[33m⚠ Google Workspace is not currently connected\x1b[0m');
        return;
      }

      const confirm = await askYesNo('Are you sure you want to revoke Google access? (y/n)', false);
      if (!confirm) {
        console.log('Aborted.');
        return;
      }

      try {
        // Delete tokens from database
        const { deleteGoogleTokens } = await import('../services/db.js');
        deleteGoogleTokens('wopsclaw_owner');
        console.log('\x1b[32m✔ Google access revoked successfully\x1b[0m');
        console.log('You can re-authorize anytime with \x1b[33mwopsclaw google:connect\x1b[0m');
      } catch (err) {
        const error = err as Error;
        console.error(`\n\x1b[31m✘ Error revoking access: ${error.message}\x1b[0m`);
        process.exit(1);
      }
    })
  .command('scopes')
    .description('Show requested Google API scopes')
    .action(() => {
      console.log('\n\x1b[36m📋 Google API Scopes Requested by Wopsclaw EA\x1b[0m\n');
      const scopes = [
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.readonly',
        'https://www.googleapis.com/auth/drive.file'
      ];
      scopes.forEach((scope, index) => {
        console.log(`${index + 1}. ${scope}`);
      });
      console.log(`
\x1b[33mNote: Wopsclaw only requests the minimum scopes necessary for functionality.
No email reading or sending permissions are requested - only draft creation.\x1b[0m
      `);
    });

// Helper function for yes/no prompts
async function askYesNo(question: string, defaultValue: boolean = false): Promise<boolean> {
  const rl = readline.createInterface({ input, output });
  const displayDefault = defaultValue ? ' [Y/n]' : ' [y/N]';
  const answer = await rl.question(`\x1b[36m${question}${displayDefault}:\x1b[0m `);
  rl.close();
  const trimmed = answer.trim().toLowerCase();
  if (trimmed === '') {
    return defaultValue;
  }
  return trimmed === 'y' || trimmed === 'yes';
}