import Fastify, { FastifyInstance } from 'fastify';
import { config } from './config.js';
import { extractRoutes } from './routes/extract.js';
import { synonymRoutes } from './routes/synonyms.js';
import { complianceRoutes } from './routes/compliance.js';
import { generateRoutes } from './routes/generate.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL, name: 'ai-service' },
  });

  app.get('/health', async () => ({ status: 'ok', service: 'ai-service' }));

  // Claude API failures surface as 502 after retries are exhausted.
  // Registered before the routes so their encapsulated contexts inherit it.
  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    request.log.error({ err: error.message }, 'request failed');
    const status = error.statusCode;
    void reply
      .code(status && status < 500 ? status : 502)
      .send({ error: 'AI generation failed', detail: error.message });
  });

  await app.register(extractRoutes);
  await app.register(synonymRoutes);
  await app.register(complianceRoutes);
  await app.register(generateRoutes);

  return app;
}
