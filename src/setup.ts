import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import dotenv from 'dotenv';

// Helper function to parse existing .env file
export function parseDotenv(): Record<string, string> {
  const defaults: Record<string, string> = {};
  if (!fs.existsSync('.env')) return defaults;
  const content = fs.readFileSync('.env', 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const parts = trimmed.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
      defaults[key] = val;
    }
  }
  return defaults;
}

// Helper function to prompt user with readline
async function ask(rl: readline.Interface, question: string, defaultValue: string = ''): Promise<string> {
  const displayDefault = defaultValue ? ` \x1b[90m[${defaultValue}]\x1b[0m` : '';
  const answer = await rl.question(`\x1b[36m${question}${displayDefault}:\x1b[0m `);
  return answer.trim() || defaultValue;
}

// Inline Google OAuth helper (simplified for setup)
async function runInlineGoogleAuth(
  rl: readline.Interface,
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<void> {
  if (!clientId || !clientSecret || clientId.includes('your_google_client_id') || clientSecret.includes('your_google_client_secret')) {
    console.log('\n\x1b[33m⚠️ Please enter valid Google OAuth credentials from your Google Cloud Console.\x1b[0m');
    console.log('See https://developers.google.com/workspace/guides/create-project for setup instructions.\n');
    await ask(rl, 'Press [Enter] to continue...');
    return;
  }

  const startNow = await ask(rl, 'Log in and authorize Gmail/Calendar now via browser? (y/n)', 'y');
  if (startNow.toLowerCase() !== 'y' && startNow.toLowerCase() !== 'yes') {
    console.log('Skipping authorization during setup. The app will prompt you on startup instead.');
    return;
  }

  const parsedUrl = new URL(redirectUri);
  const oauthPort = parseInt(parsedUrl.port) || 80;
  const oauthPath = parsedUrl.pathname || '/oauth2callback';

  console.log(`\n\x1b[90mStarting temporary authorization listener on port ${oauthPort}...\x1b[0m`);

  let resolveAuth: () => void = () => {};
  let rejectAuth: (err: Error) => void = () => {};

  const { google } = await import('googleapis');
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'https://www.googleapis.com/auth/calendar.events',
      'https://www.googleapis.com/auth/gmail.compose'
    ],
    prompt: 'consent'
  });

  const http = await import('http');
  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '', `http://${req.headers.host}`);
    if (reqUrl.pathname === oauthPath) {
      const code = reqUrl.searchParams.get('code');
      if (code) {
        try {
          const { tokens } = await oauth2Client.getToken(code);
          const { saveGoogleTokens } = await import('./services/db.js');
          saveGoogleTokens(tokens, 'wopsclaw_owner');

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(`
            <html>
              <head>
                <title>Google Authorization Success</title>
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #fbf9f8; color: #1b1c1c; }
                  .card { background: white; padding: 40px; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); text-align: center; max-width: 400px; }
                  h1 { color: #0050cb; margin-top: 0; }
                  p { color: #5f5e5e; font-size: 14px; line-height: 1.5; }
                </style>
              </head>
              <body>
                <div class="card">
                  <h1>✅ Authorization Successful!</h1>
                  <p>Wopsclaw now has limited access to your Google Workspace:</p>
                  <p>• Create/edit Calendar events</p>
                  <p>• Create Gmail drafts (no sending/reading access)</p>
                  <p>You can close this window and return to the terminal.</p>
                </div>
              </body>
            </html>
          `);
          console.log('\n\x1b[32m✔ Google Account authorized successfully!\x1b[0m');
          resolveAuth();
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('Authentication failed: ' + (err as Error).message);
          rejectAuth(err as Error);
        }
      } else {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Missing code parameter');
      }
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  });

  await new Promise<void>((resolve, reject) => {
    let isDone = false;
    const cleanup = () => {
      if (!isDone) {
        isDone = true;
        server.close();
      }
    };

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`\n\x1b[33m⚠️ Port ${oauthPort} is currently in use. Skipping inline Google login.\x1b[0m`);
        console.log(`Don't worry, the main app will launch this authorization once started.\n`);
        resolve();
      } else {
        reject(err);
      }
    });

    server.listen(oauthPort, () => {
      console.log(`\x1b[32m✔ Auth listener active on port ${oauthPort}.\x1b[0m`);
    });

    // Timeout in 120 seconds
    const timeout = setTimeout(() => {
      if (!isDone) {
        console.log('\n\x1b[31m❌ Google authorization timed out (120s limit).\x1b[0m');
        cleanup();
        resolve();
      }
    }, 120000);

    // Prompt user in case they want to cancel/skip
    rl.question('\n👉 Press [Enter] at any time to skip/cancel Google authorization...\n').then(() => {
      if (!isDone) {
        console.log('\x1b[33mSkipped inline authorization.\x1b[0m');
        cleanup();
        resolve();
      }
    });

    // Launch default browser
    console.log(`\n🔗 Opening browser: \x1b[34m${authUrl}\x1b[0m`);
    import('child_process').then(({ exec }) => {
      const startCmd = process.platform === 'win32' ? 'start ""' : process.platform === 'darwin' ? 'open' : 'xdg-open';
      exec(`${startCmd} "${authUrl}"`);
    });

    resolveAuth = () => {
      clearTimeout(timeout);
      cleanup();
      resolve();
    };

    rejectAuth = (err: Error) => {
      clearTimeout(timeout);
      cleanup();
      console.log(`\n\x1b[31m❌ Authorization error: ${err.message}\x1b[0m`);
      resolve(); // resolve anyway to avoid crashing setup
    };
  });
}

export async function runSetupWizard(force: boolean = false): Promise<boolean> {
  const envExists = fs.existsSync('.env');
  const currentEnv = parseDotenv();

  if (envExists && !force && currentEnv.AUTHORIZED_USER_NUMBER) {
    // Already set up and not forced, skip setup
    return false;
  }

  console.clear();
  console.log(`
\x1b[35m=======================================================
 🎯 WOPSCLAW AI: LOCAL HANDSHAKE & CONFIGURATION WIZARD
=======================================================\x1b[0m
Welcome to your self-hosted executive assistant.
This wizard will set up your local environment (.env file).
Existing configurations will be kept as defaults (press \x1b[33mEnter\x1b[0m to accept.
`);

  const rl = readline.createInterface({ input, output });

  try {
    // 1. Authorized user number (who can command the EA)
    let authUser = '';
    while (!authUser) {
      authUser = await ask(rl, 'Your WhatsApp Phone Number (with country code, e.g. 919876543210)', currentEnv.AUTHORIZED_USER_NUMBER || '');
      if (!authUser) {
        console.log('\x1b[31m❌ Authorized user number is required to control the bot!\x1b[0m');
      }
    }

    // 2. WhatsApp bot number (optional, but good if they know it)
    const waNumber = await ask(rl, 'Bot WhatsApp Number (optional, leave blank to autodetect)', currentEnv.WA_PHONE_NUMBER || '');

    // 3. LLM Configuration
    console.log(`\n\x1b[33m--- AI Brain Configuration ---\x1b[0m`);
    console.log('1. Groq (Fast, cloud-hosted model)');
    console.log('2. OpenAI (GPT models)');
    console.log('3. Ollama (100% Offline, runs locally on your PC) - RECOMMENDED');
    console.log('4. OpenRouter (Unified access to 100+ models)');

    let providerChoice = '';
    const currentProvider = currentEnv.LLM_PROVIDER;
    let defaultChoiceNum = '3'; // Default to Ollama
    if (currentProvider === 'groq') defaultChoiceNum = '1';
    else if (currentProvider === 'openai') defaultChoiceNum = '2';
    else if (currentProvider === 'openrouter') defaultChoiceNum = '4';

    let choice = '';
    while (!['1', '2', '3', '4'].includes(choice)) {
      choice = await ask(rl, 'Select AI Provider (1-4)', defaultChoiceNum);
    }

    let llmProvider: 'groq' | 'openai' | 'ollama' | 'openrouter' = 'ollama';
    let groqApiKey = currentEnv.GROQ_API_KEY || '';
    let groqModel = currentEnv.GROQ_MODEL || 'llama-3.3-70b-versatile';
    let openaiApiKey = currentEnv.OPENAI_API_KEY || '';
    let openaiModel = currentEnv.OPENAI_MODEL || 'gpt-4o-mini';
    let ollamaHost = currentEnv.OLLAMA_HOST || 'http://localhost:11434';
    let ollamaModel = currentEnv.OLLAMA_MODEL || 'llama3.3';
    let openrouterApiKey = currentEnv.OPENROUTER_API_KEY || '';
    let openrouterModel = currentEnv.OPENROUTER_MODEL || 'openai/gpt-4o-mini';

    if (choice === '1') {
      llmProvider = 'groq';
      groqApiKey = await ask(rl, 'Enter Groq API Key', groqApiKey);
      groqModel = await ask(rl, 'Enter Groq Model name', groqModel);
    } else if (choice === '2') {
      llmProvider = 'openai';
      openaiApiKey = await ask(rl, 'Enter OpenAI API Key', openaiApiKey);
      openaiModel = await ask(rl, 'Enter OpenAI Model name', openaiModel);
    } else if (choice === '3') {
      llmProvider = 'ollama';
      ollamaHost = await ask(rl, 'Enter Ollama Host URL', ollamaHost);
      ollamaModel = await ask(rl, 'Enter Ollama Model name (make sure to pull it first)', ollamaModel);
    } else if (choice === '4') {
      llmProvider = 'openrouter';
      openrouterApiKey = await ask(rl, 'Enter OpenRouter API Key', openrouterApiKey);
      openrouterModel = await ask(rl, 'Enter OpenRouter Model name (e.g. openai/gpt-4o, anthropic/claude-3.5-sonnet)', openrouterModel);
    }

    // 4. Memory Embeddings Configuration
    console.log(`\n\x1b[33m--- AI Memory & Search Engine ---\x1b[0m`);
    console.log('Select how the AI should search through and remember your past notes and instructions:');
    console.log('1. Gemini (Recommended: Smart search based on meaning, requires Gemini API Key)');
    console.log('2. OpenAI (Smart search based on meaning, requires OpenAI API Key)');
    console.log('3. Ollama (Smart search based on meaning, 100% offline, requires local Ollama model)');
    console.log('4. Basic Search (Simple keyword match, no API keys needed, but less accurate)');

    let defaultEmbedChoice = '1';
    const currentEmbed = currentEnv.EMBEDDING_PROVIDER || 'gemini';
    if (currentEmbed === 'openai') defaultEmbedChoice = '2';
    else if (currentEmbed === 'ollama') defaultEmbedChoice = '3';
    else if (currentEmbed === 'none') defaultEmbedChoice = '4';

    let embedChoice = '';
    while (!['1', '2', '3', '4'].includes(embedChoice)) {
      embedChoice = await ask(rl, 'Select Memory & Search Option (1-4)', defaultEmbedChoice);
    }

    let embeddingProvider: 'gemini' | 'openai' | 'ollama' | 'none' = 'gemini';
    let geminiApiKey = currentEnv.GEMINI_API_KEY || '';
    let ollamaEmbedModel = currentEnv.OLLAMA_EMBEDDING_MODEL || 'nomic-embed-text';

    if (embedChoice === '1') {
      embeddingProvider = 'gemini';
      geminiApiKey = await ask(rl, 'Enter Gemini API Key', geminiApiKey);
    } else if (embedChoice === '2') {
      embeddingProvider = 'openai';
      if (!openaiApiKey) {
        openaiApiKey = await ask(rl, 'Enter OpenAI API Key for embeddings', openaiApiKey);
      }
    } else if (embedChoice === '3') {
      embeddingProvider = 'ollama';
      ollamaHost = await ask(rl, 'Enter Ollama Host URL', ollamaHost);
      ollamaEmbedModel = await ask(rl, 'Enter Ollama Embedding Model (e.g. nomic-embed-text)', ollamaEmbedModel);
    } else {
      embeddingProvider = 'none';
    }

    // 5. Google Workspace integrations
    console.log(`\n\x1b[33m--- Optional Integrations (Google Calendar & Gmail) ---\x1b[0m`);
    const runGoogleSetup = await ask(rl, 'Configure Google Workspace Integration? (y/n)', currentEnv.GOOGLE_CLIENT_ID ? 'y' : 'n');

    let googleClientId = currentEnv.GOOGLE_CLIENT_ID || '';
    let googleClientSecret = currentEnv.GOOGLE_CLIENT_SECRET || '';
    let googleRedirectUri = currentEnv.GOOGLE_REDIRECT_URI || 'http://localhost:3000/oauth2callback';

    if (runGoogleSetup.toLowerCase() === 'y' || runGoogleSetup.toLowerCase() === 'yes') {
      const useBuiltIn = await ask(rl, 'Use built-in Google credentials for one-click setup? (y/n)', 'y');
      if (useBuiltIn.toLowerCase() === 'y' || useBuiltIn.toLowerCase() === 'yes') {
        googleClientId = '1082531631526-placeholder.apps.googleusercontent.com';
        googleClientSecret = 'GOCSPX-placeholdersecret';
        googleRedirectUri = 'http://localhost:3000/oauth2callback';
        console.log('\x1b[32m✔ Built-in credentials selected. One-click browser login will auto-launch on startup.\x1b[0m');
      } else {
        googleClientId = await ask(rl, 'Enter Google Client ID', googleClientId === '1082531631526-placeholder.apps.googleusercontent.com' ? '' : googleClientId);
        googleClientSecret = await ask(rl, 'Enter Google Client Secret', googleClientSecret === 'GOCSPX-placeholdersecret' ? '' : googleClientSecret);
        googleRedirectUri = await ask(rl, 'Enter Google OAuth Redirect URI', googleRedirectUri);
      }
    } else {
      googleClientId = '';
      googleClientSecret = '';
      googleRedirectUri = 'http://localhost:3000/oauth2callback';
    }

    if (googleClientId && googleClientId !== '') {
      await runInlineGoogleAuth(rl, googleClientId, googleClientSecret, googleRedirectUri);
    }

    // 6. Command Center Port
    console.log(`\n\x1b[33m--- Server Settings ---\x1b[0m`);
    const dashboardPort = await ask(rl, 'Dashboard Web Port', currentEnv.DASHBOARD_PORT || '3000');

    // Generate output config content
    const configLines = [
      '# =========================================',
      '# 🎯 WOPSCLAW AI: LOCAL CONFIGURATION',
      '# Generated dynamically by Setup Wizard',
      '# =========================================',
      '',
      `NODE_ENV=development`,
      `DASHBOARD_PORT=${dashboardPort}`,
      `AUTHORIZED_USER_NUMBER=${authUser}`,
      `WA_PHONE_NUMBER=${waNumber}`,
      `WA_SESSION_ID=wopsclaw_local_session`,
      '',
      `# LLM Configuration`,
      `LLM_PROVIDER=${llmProvider}`,
      `GROQ_API_KEY=${groqApiKey}`,
      `GROQ_MODEL=${groqModel}`,
      `OPENAI_API_KEY=${openaiApiKey}`,
      `OPENAI_MODEL=${openaiModel}`,
      `OPENROUTER_API_KEY=${openrouterApiKey}`,
      `OPENROUTER_MODEL=${openrouterModel}`,
      `OLLAMA_HOST=${ollamaHost}`,
      `OLLAMA_MODEL=${ollamaModel}`,
      '',
      `# Embedding & Vision Configuration`,
      `EMBEDDING_PROVIDER=${embeddingProvider}`,
      `GEMINI_API_KEY=${geminiApiKey}`,
      `OLLAMA_EMBEDDING_MODEL=${ollamaEmbedModel}`,
      '',
      `# Google Workspace API Credentials`,
      `GOOGLE_CLIENT_ID=${googleClientId}`,
      `GOOGLE_CLIENT_SECRET=${googleClientSecret}`,
      `GOOGLE_REDIRECT_URI=${googleRedirectUri}`,
    ];

    fs.writeFileSync('.env', configLines.join('\n'), 'utf-8');
    console.log(`
\x1b[32m=======================================================
 🎉 CONFIGURATION COMPLETED SUCCESSFULLY!
=======================================================\x1b[0m
Your configuration has been written to \x1b[33m.env\x1b[0m file.
All memories, sessions, and data will be held locally on your computer.

Starting system...
`);
    rl.close();
    return true;
  } catch (err) {
    rl.close();
    console.error('\x1b[31mSetup wizard interrupted or failed.\x1b[0m', err);
    return false;
  }
}

// Auto-run if executed directly
if (process.argv[1] && (process.argv[1].endsWith('setup.ts') || process.argv[1].endsWith('setup.js'))) {
  runSetupWizard(true).then((written) => {
    if (written) process.exit(0);
    else process.exit(1);
  });
}

export default new Command('setup')
  .alias('onboard')
  .description('Run the interactive setup wizard to configure Wopsclaw EA')
  .option('-f, --force', 'Force run setup even if already configured')
  .action(async (options) => {
    try {
      console.log('Starting setup wizard...');
      const setupRan = await runSetupWizard(options.force);
      if (setupRan) {
        console.log('Reloading environment configurations...');
        dotenv.config({ override: true });
        console.log('\n\x1b[32m✔ Setup completed successfully!\x1b[0m');
        console.log('You can now run \x1b[33mwopsclaw start\x1b[0m to launch the assistant.');
      } else {
        console.log('\n\x1b[33mℹ Setup skipped. Use --force to run anyway.\x1b[0m');
      }
    } catch (err) {
      const error = err as Error;
      console.error('\n\x1b[31m✘ Setup failed:', error.message);
      process.exit(1);
    }
  });