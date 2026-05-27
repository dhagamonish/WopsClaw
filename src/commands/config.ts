import { Command } from 'commander';
import { parseDotenv } from '../setup.js';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export default new Command('config')
  .description('Manage Wopsclaw EA configuration')
  .option('-g, --get <key>', 'Get a configuration value')
  .option('-s, --set <key> <value>', 'Set a configuration value')
  .option('-e, --edit', 'Open the .env file in the default editor')
  .option('-l, --list', 'List all configuration values')
  .action(async (options) => {
    const envPath = join(process.cwd(), '.env');
    const globalEnvPath = join(process.env.HOME || process.env.USERPROFILE || '', '.wopsclaw', 'config.env');
    let envFilePath = envPath;
    if (!existsSync(envFilePath) && existsSync(globalEnvPath)) {
      envFilePath = globalEnvPath;
    }

    // If the file doesn't exist, create an empty one for editing
    if (!existsSync(envFilePath)) {
      writeFileSync(envFilePath, '', 'utf8');
    }

    const envVars = parseDotenv();

    if (options.get) {
      const value = envVars[options.get] || '';
      console.log(`${options.get}=${value}`);
      return;
    }

    if (options.set) {
      if (!options.set.value) {
        console.error('Error: Both key and value must be provided for --set');
        process.exit(1);
      }
      const [key, value] = options.set.split(' ');
      if (!key || !value) {
        console.error('Error: Both key and value must be provided for --set');
        process.exit(1);
      }
      // Read the current file to preserve comments and structure
      let content = readFileSync(envFilePath, 'utf8');
      const lines = content.split('\n');
      let found = false;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('#') || !line.includes('=')) {
          continue;
        }
        const [existingKey] = line.split('=').map(s => s.trim());
        if (existingKey === key) {
          lines[i] = `${key}=${value}`;
          found = true;
          break;
        }
      }
      if (!found) {
        // Append if not found
        lines.push(`${key}=${value}`);
      }
      writeFileSync(envFilePath, lines.join('\n'), 'utf8');
      console.log(`\x1b[32m✔ Set ${key}=${value}\x1b[0m`);
      return;
    }

    if (options.edit) {
      const editor = process.env.EDITOR || (process.platform === 'win32' ? 'notepad' :
                   process.platform === 'darwin' ? 'open' : 'xdg-open');
      const { exec } = await import('child_process');
      exec(`${editor} "${envFilePath}"`, (err) => {
        if (err) {
          console.error(`Error opening editor: ${err.message}`);
          process.exit(1);
        }
      });
      return;
    }

    if (options.list || (!options.get && !options.set && !options.edit)) {
      console.log('\n\x1b[36mCurrent Configuration:\x1b[0m');
      console.log(`\x1b[90mFile: ${envFilePath}\x1b[0m\n`);
      const sortedKeys = Object.keys(envVars).sort();
      for (const key of sortedKeys) {
        const value = envVars[key] || '';
        // Mask sensitive keys
        const maskedValue = key.includes('KEY') || key.includes('SECRET') || key.includes('TOKEN')
          ? '*'.repeat(value.length)
          : value;
        console.log(`\x1b[33m${key}\x1b[0m=${maskedValue}`);
      }
      console.log('');
      return;
    }
  });