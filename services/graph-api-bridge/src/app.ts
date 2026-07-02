import Fastify, { FastifyInstance } from 'fastify';
import { config } from './config.js';
import { registerAuth } from './middleware/auth.js';
import { resolveTenant } from './middleware/tenant.js';
import { traverseRoutes } from './routes/traverse.js';
import { synonymRoutes } from './routes/synonyms.js';
import { renderRoutes } from './routes/render.js';
import { gapsRoutes } from './routes/gaps.js';
import { extractRoutes } from './routes/extract.js';
import { internalRoutes } from './routes/internal.js';
import { webhookRoutes } from './routes/webhook.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      name: 'graph-api-bridge',
    },
  });

  await registerAuth(app);

  app.get('/health', async () => ({ status: 'ok', service: 'graph-api-bridge' }));

  // Public API — JWT + tenant scoping on every route.
  await app.register(async (api) => {
    api.addHook('onRequest', app.authenticate);
    api.addHook('preHandler', resolveTenant);
    await api.register(traverseRoutes);
    await api.register(synonymRoutes);
    await api.register(renderRoutes);
    await api.register(gapsRoutes);
    await api.register(extractRoutes);
  });

  // Internal endpoints — JWT (service accounts), no tenant path validation.
  await app.register(async (internal) => {
    internal.addHook('onRequest', app.authenticate);
    await internal.register(internalRoutes);
  });

  // Directus webhook proxy — reachable from the CMS network.
  await app.register(webhookRoutes);

  return app;
}
