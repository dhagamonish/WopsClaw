import { Command } from 'commander';
import { parseDotenv } from '../setup.js';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

export default new Command('doctor')
  .description('Run system diagnostics to check Wopsclaw EA health')
  .action(async () => {
    console.log('\n\x1b[36m🔍 Wopsclaw EA System Diagnostics\x1b[0m\n');

    let allGood = true;

    // 1. Check Node.js version
    const nodeVersion = process.versions.node;
    const requiredNodeVersion = '18.0.0';
    const [major] = nodeVersion.split('.').map(Number);
    if (major < 18) {
      console.log(`\x1b[31m✘ Node.js version\x1b[0m: v${nodeVersion} (required: >= v${requiredNodeVersion})`);
      allGood = false;
    } else {
      console.log(`\x1b[32m✔ Node.js version\x1b[0m: v${nodeVersion}`);
    }

    // 2. Check for .env file
    const envPath = join(process.cwd(), '.env');
    const globalEnvPath = join(process.env.HOME || process.env.USERPROFILE || '', '.wopsclaw', 'config.env');
    let envFilePath = envPath;
    let usingGlobal = false;
    if (!existsSync(envFilePath) && existsSync(globalEnvPath)) {
      envFilePath = globalEnvPath;
      usingGlobal = true;
    }
    if (existsSync(envFilePath)) {
      console.log(`\x1b[32m✔ Configuration file\x1b[0m: ${usingGlobal ? 'global' : 'local'} (${envFilePath})`);
      try {
        const envVars = parseDotenv();
        // Check for required vars
        const required = ['AUTHORIZED_USER_NUMBER'];
        const recommended = ['LLM_PROVIDER'];
        for (const key of required) {
          if (!envVars[key]) {
            console.log(`\x1b[31m✘ Missing required config\x1b[0m: ${key}`);
            allGood = false;
          } else {
            console.log(`\x1b[32m✔ Config present\x1b[0m: ${key}`);
          }
        }
        for (const key of recommended) {
          if (!envVars[key]) {
            console.log(`\x1b[33m⚠ Missing recommended config\x1b[0m: ${key}`);
          } else {
            console.log(`\x1b[32m✔ Config present\x1b[0m: ${key}`);
          }
        }
        // Check LLM provider specific keys
        const provider = envVars.LLM_PROVIDER || '';
        if (provider === 'openai' && !envVars.OPENAI_API_KEY) {
          console.log(`\x1b[31m✘ Missing OPENAI_API_KEY for OpenAI provider\x1b[0m`);
          allGood = false;
        } else if (provider === 'groq' && !envVars.GROQ_API_KEY) {
          console.log(`\x1b[31m✘ Missing GROQ_API_KEY for Groq provider\x1b[0m`);
          allGood = false;
        } else if (provider === 'ollama') {
          // We can't check if Ollama is running without making a request, but we can note it
          console.log(`\x1b[33mℹ Ollama provider selected\x1b[0m: Ensure Ollama is running on ${envVars.OLLAMA_HOST || 'http://localhost:11434'}`);
        } else if (provider === 'openrouter' && !envVars.OPENROUTER_API_KEY) {
          console.log(`\x1b[31m✘ Missing OPENROUTER_API_KEY for OpenRouter provider\x1b[0m`);
          allGood = false;
        }
      } catch (err) {
        const error = err as Error;
        console.log(`\x1b[31m✘ Error reading configuration\x1b[0m: ${error.message}`);
        allGood = false;
      }
    } else {
      console.log(`\x1b[31m✘ Configuration file\x1b[0m: Not found (run \x1b[33mwopsclaw setup\x1b[0m to create)`);
      allGood = false;
    }

    // 3. Check data directory
    const dataDir = join(process.cwd(), 'data');
    if (existsSync(dataDir)) {
      console.log(`\x1b[32m✔ Data directory\x1b[0m: ${dataDir}`);
    } else {
      console.log(`\x1b[33m⚠ Data directory\x1b[0m: Will be created on first run (${dataDir})`);
    }

    // 4. Check WhatsApp dependency (just check if the package is installed)
    try {
      require.resolve('@whiskeysockets/baileys');
      console.log(`\x1b[32m✔ WhatsApp library\x1b[0m: @whiskeysockets/baileys is installed`);
    } catch (err) {
      console.log(`\x1b[31m✘ WhatsApp library\x1b[0m: @whiskeysockets/baileys not found`);
      allGood = false;
    }

    // 5. Check if port 3000 is available (for dashboard)
    const net = await import('net');
    const port = 3000;
    const server = net.createServer();
    server.listen(port, '127.0.0.1', () => {
      server.close(() => {
        console.log(`\x1b[32m✔ Port ${port} available\x1b[0m: Dashboard can start`);
      });
    });
    server.on('error', () => {
      console.log(`\x1b[33m⚠ Port ${port} in use\x1b[0m: Dashboard may fail to start (if another service is using it)`);
      server.close();
    });

    // 6. Check for optional dependencies (Google, etc.)
    try {
      require.resolve('googleapis');
      console.log(`\x1b[32m✔ Google APIs library\x1b[0m: googleapis is installed`);
    } catch (err) {
      // This is optional, so just info
      console.log(`\x1b[90mℹ Google APIs library\x1b[0m: googleapis is installed (optional for Google integration)`);
    }

    // Summary
    console.log(`\n\x1b[36m🩺 Diagnosis Summary\x1b[0m`);
    if (allGood) {
      console.log(`\x1b[32m✔ All checks passed\x1b[0m`);
    } else {
      console.log(`\x1b[31m✘ Some checks failed\x1b[0m: Please fix the issues above before running Wopsclaw EA`);
      process.exit(1);
    }
  });