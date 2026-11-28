import pino from 'pino';
import { config } from './config';

export const logger = pino({
  level: config.LOG_LEVEL,
  // Readable logs locally; JSON everywhere else, which Cloud Logging parses.
  transport: config.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
});
