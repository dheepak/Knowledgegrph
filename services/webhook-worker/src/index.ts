import { createServer } from 'node:http';
import { startSubscriber } from './pubsub/subscriber.js';
import { logger } from './logger.js';

const stopSubscriber = startSubscriber();

// Minimal health endpoint so Cloud Run can probe the worker.
const port = Number(process.env.PORT ?? 8080);
const server = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', service: 'webhook-worker' }));
    return;
  }
  res.writeHead(404);
  res.end();
});
server.listen(port, () => logger.info({ port }, 'webhook-worker health endpoint listening'));

const shutdown = async (signal: string): Promise<void> => {
  logger.info({ signal }, 'shutting down');
  if (stopSubscriber) await stopSubscriber();
  server.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
