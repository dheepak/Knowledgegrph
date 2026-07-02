import type { FastifyInstance } from 'fastify';
import type { Entity, SynonymResolveResponse } from '@kg-cms/graph-types';
import { executeRead, recordValue } from '../neo4j/client.js';
import { QUERIES } from '../neo4j/queries.js';
import { withCache } from '../cache/redis.js';
import { config } from '../config.js';

export async function synonymRoutes(app: FastifyInstance): Promise<void> {
  // GET /api/:tenantId/synonyms/resolve?term=CFU
  app.get<{ Params: { tenantId: string }; Querystring: { term?: string } }>(
    '/api/:tenantId/synonyms/resolve',
    async (request, reply) => {
      const term = request.query.term?.trim();
      if (!term) {
        return reply.code(400).send({ error: 'Query param "term" is required' });
      }
      const tenantId = request.tenantId;

      const response = await withCache<SynonymResolveResponse>(
        tenantId,
        'synonym',
        term.toLowerCase(),
        config.CACHE_TTL_SYNONYMS,
        async () => {
          const result = await executeRead((tx) =>
            tx.run(QUERIES.resolveSynonym, { tenantId, term }),
          );
          const record = result.records[0];
          if (record) {
            return {
              entity: recordValue<Entity>(record, 'e'),
              matchedTerm: recordValue<string>(record, 'matchedTerm'),
            };
          }
          // Fall back to canonical name / entityKey match so exact names resolve too.
          const byName = await executeRead((tx) =>
            tx.run(
              `MATCH (e:Entity { tenantId: $tenantId, status: 'published' })
               WHERE toLower(e.name) = toLower($term) OR e.entityKey = toLower($term)
               RETURN e LIMIT 1`,
              { tenantId, term },
            ),
          );
          const nameRecord = byName.records[0];
          return {
            entity: nameRecord ? recordValue<Entity>(nameRecord, 'e') : null,
            matchedTerm: term,
          };
        },
      );

      return response;
    },
  );
}
