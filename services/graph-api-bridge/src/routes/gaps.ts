import type { FastifyInstance } from 'fastify';
import type { Entity, GapsResponse } from '@kg-cms/graph-types';
import { executeRead, recordValue } from '../neo4j/client.js';
import { QUERIES } from '../neo4j/queries.js';
import { withCache } from '../cache/redis.js';
import { config } from '../config.js';

export async function gapsRoutes(app: FastifyInstance): Promise<void> {
  // GET /api/:tenantId/gaps — content intelligence report
  app.get<{ Params: { tenantId: string } }>('/api/:tenantId/gaps', async (request) => {
    const tenantId = request.tenantId;

    return withCache<GapsResponse>(tenantId, 'gaps', 'report', config.CACHE_TTL_ENTITY, async () => {
      const run = async (query: string): Promise<Entity[]> => {
        const result = await executeRead((tx) => tx.run(query, { tenantId }));
        const record = result.records[0];
        return record ? recordValue<Entity[]>(record, 'entities') : [];
      };

      const [orphanNodes, emptyDescriptions, lowSynonymCoverage, staleEntities] =
        await Promise.all([
          run(QUERIES.orphanNodes),
          run(QUERIES.emptyDescriptions),
          run(QUERIES.lowSynonymCoverage),
          run(QUERIES.staleEntities),
        ]);

      return { orphanNodes, emptyDescriptions, lowSynonymCoverage, staleEntities };
    });
  });
}
