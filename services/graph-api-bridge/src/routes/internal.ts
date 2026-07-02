import type { FastifyInstance } from 'fastify';
import type { InvalidateRequest, SyncRequest } from '@kg-cms/graph-types';
import { syncEntity } from '../neo4j/sync.js';
import { revalidateDeliveryPaths } from '../delivery.js';

/** Internal sync endpoints (§7.3) — called by the Pub/Sub subscriber / worker. */
export async function internalRoutes(app: FastifyInstance): Promise<void> {
  // POST /internal/sync — idempotent MERGE into Neo4j
  app.post<{ Body: SyncRequest & { entity?: Record<string, unknown> } }>(
    '/internal/sync',
    async (request, reply) => {
      const { tenantId, entityId, action } = request.body ?? ({} as SyncRequest);
      if (!tenantId || !entityId || !['upsert', 'archive'].includes(action)) {
        return reply.code(400).send({
          error: 'Body must include tenantId, entityId, and action ("upsert" | "archive")',
        });
      }
      const result = await syncEntity(request.body);
      return { ok: true, action: result.action, entityId };
    },
  );

  // POST /internal/invalidate — calls the Next.js revalidation endpoint
  app.post<{ Body: InvalidateRequest }>('/internal/invalidate', async (request, reply) => {
    const { tenantId, paths } = request.body ?? ({} as InvalidateRequest);
    if (!tenantId || !Array.isArray(paths) || paths.length === 0) {
      return reply.code(400).send({ error: 'Body must include tenantId and non-empty paths[]' });
    }
    const revalidated = await revalidateDeliveryPaths(tenantId, paths);
    return { ok: true, revalidated };
  });
}
