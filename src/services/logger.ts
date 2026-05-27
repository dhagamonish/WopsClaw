import pino from 'pino';

let logBroadcastCallback: ((level: string, msg: string, details?: any) => void) | null = null;

export function setLogBroadcastCallback(cb: typeof logBroadcastCallback | null) {
  logBroadcastCallback = cb;
}

// Create logger instance
const loggerInstance = pino({
  level: process.env.LOG_LEVEL || 'info',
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
      let level = method.name.toUpperCase();

      if (logBroadcastCallback) {
        logBroadcastCallback(level, msg, details);
      }
      return method.apply(this, inputArgs as [any, ...any[]]);
    }
  }
});

const logger = loggerInstance;
export default logger;
