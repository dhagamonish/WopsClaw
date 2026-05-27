import { Command } from 'commander';
import { runSetupWizard } from '../setup.js';
import dotenv from 'dotenv';
import { initializeWhatsApp } from '../services/whatsapp.js';
import { startDashboard } from '../services/dashboard.js';
import { startupReminderSweep } from '../services/reminders.js';
import { state } from '../services/state.js';
import { setupProactiveTasks } from '../services/proactive.js';
import logger from '../services/logger.js';

export default new Command('start')
  .description('Start the Wopsclaw EA assistant')
  .option('-c, --config', 'Force run setup wizard')
  .action(async (options) => {
    try {
      // 1. Run configuration setup wizard if .env is missing/incomplete, or if forced
      console.log('Checking system configuration...');
      const forceSetup = options.config;
      const setupRan = await runSetupWizard(forceSetup);
      if (setupRan) {
        console.log('Reloading environment configurations...');
        dotenv.config({ override: true });
      }

      // 2. Dynamically import modules now that environment is ready and validated
      const { env } = await import('../config/env.js');

      logger.info('Wopsclaw EA starting...');

      // Start Live Dashboard
      startDashboard();

      // Check for critical missing keys and log warnings
      if (!env.GROQ_API_KEY && !env.OPENAI_API_KEY && env.LLM_PROVIDER !== 'ollama') {
        logger.warn('No LLM API Key is configured. Intelligence will be disabled.');
      }

      // Initialize WhatsApp Bridge
      await initializeWhatsApp();

      // Run startup reminder sweep and schedule pending tasks
      const activeSock = state.getSock();
      if (activeSock) {
        await startupReminderSweep(activeSock);
        setupProactiveTasks();
      }

      logger.info('Wopsclaw EA Bridge Active. Waiting for messages...');
    } catch (err) {
      const error = err as Error;
      logger.error(`Critical error during initialization: ${error.message}`);
      process.exit(1);
    }
  });