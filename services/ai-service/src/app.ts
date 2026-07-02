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

  await app.register(extractRoutes);
  await app.register(synonymRoutes);
  await app.register(complianceRoutes);
  await app.register(generateRoutes);

  // Claude API failures surface as 502 after retries are exhausted.
  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error.message }, 'request failed');
    const status = (error as { statusCode?: number }).statusCode;
    void reply
      .code(status && status < 500 ? status : 502)
      .send({ error: 'AI generation failed', detail: error.message });
  });

  return app;
}
