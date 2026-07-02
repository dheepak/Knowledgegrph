import { buildApp } from './app.js';
import { config } from './config.js';
import { logger } from './logger.js';

async function main(): Promise<void> {
  const app = await buildApp();

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'shutting down');
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: config.AI_SERVICE_PORT, host: '0.0.0.0' });
  logger.info({ port: config.AI_SERVICE_PORT }, 'ai-service listening');
}

main().catch((error) => {
  logger.error({ err: error }, 'fatal startup error');
  process.exit(1);
});
