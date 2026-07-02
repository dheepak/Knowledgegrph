import type { FastifyInstance } from 'fastify';
import type { Entity, GraphEdge, PathResponse, TraverseResponse } from '@kg-cms/graph-types';
import { executeRead, recordValue } from '../neo4j/client.js';
import { buildTraversalQuery, QUERIES } from '../neo4j/queries.js';
import { withCache } from '../cache/redis.js';
import { config } from '../config.js';

interface TraverseParams {
  tenantId: string;
  entityId: string;
}

interface TraverseQuerystring {
  depth?: string;
  rel?: string;
  status?: string;
}

export async function traverseRoutes(app: FastifyInstance): Promise<void> {
  // GET /api/:tenantId/traverse/path?from=&to=  (registered before :entityId)
  app.get<{ Params: { tenantId: string }; Querystring: { from?: string; to?: string } }>(
    '/api/:tenantId/traverse/path',
    async (request, reply) => {
      const { from, to } = request.query;
      if (!from || !to) {
        return reply.code(400).send({ error: 'Both "from" and "to" query params are required' });
      }
      const tenantId = request.tenantId;

      const response = await withCache<PathResponse | null>(
        tenantId,
        'path',
        `${from}->${to}`,
        config.CACHE_TTL_ENTITY,
        async () => {
          const result = await executeRead((tx) =>
            tx.run(QUERIES.pathBetween, { tenantId, from, to }),
          );
          const record = result.records[0];
          if (!record) return null;
          return {
            path: recordValue<Entity[]>(record, 'pathNodes'),
            relationships: recordValue<string[]>(record, 'relTypes'),
          };
        },
      );

      if (!response) {
        return reply.code(404).send({ error: `No path found between ${from} and ${to}` });
      }
      return response;
    },
  );

  // GET /api/:tenantId/traverse/:entityId?depth=&rel=&status=
  app.get<{ Params: TraverseParams; Querystring: TraverseQuerystring }>(
    '/api/:tenantId/traverse/:entityId',
    async (request, reply) => {
      const tenantId = request.tenantId;
      const { entityId } = request.params;
      const depth = request.query.depth ? Number(request.query.depth) : 2;
      const rel = request.query.rel;
      const status = request.query.status ?? 'published';

      if (!Number.isInteger(depth) || depth < 1 || depth > 6) {
        return reply.code(400).send({ error: 'depth must be an integer between 1 and 6' });
      }

      let query: string;
      try {
        query = buildTraversalQuery(depth, rel);
      } catch (error) {
        return reply.code(400).send({ error: (error as Error).message });
      }

      const cacheId = `${entityId}:${depth}:${rel ?? '*'}:${status}`;
      const response = await withCache<TraverseResponse | null>(
        tenantId,
        'traverse',
        cacheId,
        config.CACHE_TTL_ENTITY,
        async () => {
          const result = await executeRead((tx) =>
            tx.run(query, { tenantId, entityRef: entityId, status }),
          );
          const record = result.records[0];
          if (!record) return null;

          const edges = recordValue<GraphEdge[]>(record, 'edges');
          const deduped = Array.from(
            new Map(edges.map((e) => [`${e.source}|${e.type}|${e.target}`, e])).values(),
          );
          return {
            root: recordValue<Entity>(record, 'root'),
            nodes: recordValue<Entity[]>(record, 'nodes'),
            edges: deduped,
          };
        },
      );

      if (!response) {
        return reply.code(404).send({ error: `Entity not found: ${entityId}` });
      }
      return response;
    },
  );
}
