import pino from 'pino';

type LogBroadcastCallback = ((level: string, msg: string, details?: any) => void) | null;

let logBroadcastCallback: LogBroadcastCallback = null;

// Create logger instance with reduced default verbosity
const loggerInstance = pino({
  level: process.env.LOG_LEVEL || 'warn', // Changed from 'info' to 'warn' to reduce noise
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      ignore: 'pid,hostname',
      translateTime: 'SYS:standard',
    },
  },
  hooks: {
    logMethod(inputArgs, method) {
      let msg = '';
      let details = undefined;

      if (typeof inputArgs[0] === 'string') {
        msg = inputArgs[0];
        details = inputArgs[1];
      } else {
        msg = (inputArgs[0] as string) || '';
        details = inputArgs[1];
      }

      // Determine log level from method name
      const level = method.name.toUpperCase();

      // Safely call broadcast callback if set
      if (logBroadcastCallback !== null) {
        logBroadcastCallback(level, msg, details);
      }
      return method.apply(this, inputArgs as [any, ...any[]]);
    }
  }
});

// Export a helper for user-facing messages
export function userLog(level: 'info' | 'warn' | 'error', message: string) {
  // Only show info/warn/error to user console if level is appropriate
  const levelNum: Record<string, number> = { 'error': 0, 'warn': 1, 'info': 2, 'debug': 3 };
  const currentLevelNum = levelNum[loggerInstance.level] || 1;
  const messageLevelNum = levelNum[level] || 1;

  if (messageLevelNum >= currentLevelNum) {
    switch (level) {
      case 'error':
        loggerInstance.error(message);
        break;
      case 'warn':
        loggerInstance.warn(message);
        break;
      case 'info':
        loggerInstance.info(message);
        break;
    }
  }
}

export function setLogBroadcastCallback(cb: LogBroadcastCallback | null) {
  logBroadcastCallback = cb;
}

const logger = loggerInstance;
export default logger;
