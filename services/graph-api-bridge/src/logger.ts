import { pino } from 'pino';
import { config } from './config.js';

/** Structured JSON logging; every request-scoped child logger carries tenantId. */
export const logger = pino({
  level: config.LOG_LEVEL,
  name: 'graph-api-bridge',
});
