import { Command } from 'commander';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

export default new Command('logs')
  .description('View Wopsclaw EA logs')
  .option('-f, --follow', 'Follow log output (like tail -f)')
  .option('-n, --lines <number>', 'Number of lines to show', '20')
  .action(async (options) => {
    // Determine log file location
    const logFilePath = join(process.cwd(), 'wopsclaw.log');
    const altLogPath = join(process.env.HOME || process.env.USERPROFILE || '', '.wopsclaw', 'wopsclaw.log');

    let logPath = logFilePath;
    if (!existsSync(logPath) && existsSync(altLogPath)) {
      logPath = altLogPath;
    }

    if (existsSync(logPath)) {
      if (options.follow) {
        // For follow, we'd need to use a tail-like mechanism. For simplicity, we'll just say to use tail command.
        console.log(`To follow logs, run: tail -f ${logPath}`);
        console.log(`Or press Ctrl+C to exit.`);
        // In a real implementation, we would use a file watcher or tail implementation.
        // For now, we'll just show the last N lines and exit.
      }
      const logContent = readFileSync(logPath, 'utf8');
      const lines = logContent.split('\n').filter(line => line.trim() !== '');
      const showLines = lines.slice(-Number(options.lines));
      console.log(`\x1b[36mShowing last ${showLines.length} lines from ${logPath}:\x1b[0m\n`);
      showLines.forEach(line => {
        // Try to preserve any ANSI colors in the log if present
        console.log(line);
      });
    } else {
      console.log(`\x1b[33mℹ No log file found at ${logPath} or ${altLogPath}\x1b[0m`);
      console.log('Wopsclaw EA outputs logs to the console by default.');
      console.log('To capture logs, you can redirect output when starting:');
      console.log('  wopsclaw start > wopsclaw.log 2>&1');
      console.log('');
      console.log('Or use a process manager like PM2 or Docker for log management.');
    }
  });