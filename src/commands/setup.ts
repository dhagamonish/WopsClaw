import { Command } from 'commander';
import { runSetupWizard } from '../setup.js';
import dotenv from 'dotenv';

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