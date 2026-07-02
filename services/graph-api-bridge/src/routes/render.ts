import type { FastifyInstance } from 'fastify';
import type { RenderResponse } from '@kg-cms/graph-types';
import { executeRead, toPlain } from '../neo4j/client.js';
import { QUERIES } from '../neo4j/queries.js';
import { withCache } from '../cache/redis.js';
import { config } from '../config.js';
import { loadTemplate } from '../templates.js';

export async function renderRoutes(app: FastifyInstance): Promise<void> {
  // GET /api/:tenantId/render/:templateSlug?rootEntityId=<uuid-or-entityKey>
  app.get<{
    Params: { tenantId: string; templateSlug: string };
    Querystring: { rootEntityId?: string };
  }>('/api/:tenantId/render/:templateSlug', async (request, reply) => {
    const tenantId = request.tenantId;
    const { templateSlug } = request.params;
    const rootRef = request.query.rootEntityId;
    if (!rootRef) {
      return reply.code(400).send({ error: 'Query param "rootEntityId" is required' });
    }

    const template = await loadTemplate(tenantId, templateSlug);
    if (!template) {
      return reply.code(404).send({ error: `Template not found: ${templateSlug}` });
    }

    const response = await withCache<RenderResponse | null>(
      tenantId,
      'render',
      `${templateSlug}:${rootRef}`,
      config.CACHE_TTL_ENTITY,
      async () => {
        // Accept UUID or entityKey for the root entity.
        const refResult = await executeRead((tx) =>
          tx.run(QUERIES.resolveEntityRef, { tenantId, ref: rootRef }),
        );
        const rootEntityId = refResult.records[0]?.get('id') as string | undefined;
        if (!rootEntityId) return null;

        const result = await executeRead((tx) =>
          tx.run(template.cypherQuery, { tenantId, rootEntityId }),
        );
        const record = result.records[0];
        if (!record) return null;

        const data: Record<string, unknown> = {};
        for (const key of record.keys) {
          data[String(key)] = toPlain(record.get(key));
        }
        return {
          template: { slug: template.slug, name: template.name, layout: template.layout },
          data,
        };
      },
    );

    if (!response) {
      return reply
        .code(404)
        .send({ error: `No data for template ${templateSlug} with root ${rootRef}` });
    }
    return response;
  });
}
