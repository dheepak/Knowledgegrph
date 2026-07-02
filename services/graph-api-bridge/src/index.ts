import { buildApp } from './app.js';
import { config } from './config.js';
import { closeDriver } from './neo4j/client.js';
import { closeRedis } from './cache/redis.js';
import { startSubscriber } from './pubsub/subscriber.js';
import { logger } from './logger.js';

async function main(): Promise<void> {
  const app = await buildApp();
  const stopSubscriber = startSubscriber();

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'shutting down');
    if (stopSubscriber) await stopSubscriber();
    await app.close();
    await closeDriver();
    await closeRedis();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: config.BRIDGE_PORT, host: '0.0.0.0' });
  logger.info({ port: config.BRIDGE_PORT }, 'graph-api-bridge listening');
}

main().catch((error) => {
  logger.error({ err: error }, 'fatal startup error');
  process.exit(1);
});
