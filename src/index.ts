#!/usr/bin/env node
import { Command } from 'commander';
import startCommand from './commands/start.js';
import setupCommand from './commands/setup.js';
import configCommand from './commands/config.js';
import doctorCommand from './commands/doctor.js';
import logsCommand from './commands/logs.js';
import googleCommand from './commands/google.js';
import versionCommand from './commands/version.js';

const program = new Command();

program
  .name('wopsclaw')
  .description('A WhatsApp-native personal executive assistant for solo founders.')
  .version('1.0.0');

// Add all subcommands
program.addCommand(startCommand);
program.addCommand(setupCommand);
program.addCommand(configCommand);
program.addCommand(doctorCommand);
program.addCommand(logsCommand);
program.addCommand(googleCommand);
program.addCommand(versionCommand);

// If no command is provided, default to 'start'
program.parse(process.argv);

// If no arguments were provided besides the command, show help
if (!process.argv.slice(2).length) {
  program.outputHelp();
}