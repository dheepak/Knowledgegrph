import type { FastifyReply, FastifyRequest } from 'fastify';
import { executeRead } from '../neo4j/client.js';
import { withCache } from '../cache/redis.js';

const TENANT_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

/**
 * Tenant middleware (Phase 4.9): extracts :tenantId from the path, validates
 * its shape, verifies the tenant has content in the graph (cached 5 min), and
 * attaches it to the request. Every downstream Cypher query is parameterized
 * with this value — cross-tenant traversal is impossible.
 */
export async function resolveTenant(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const { tenantId } = request.params as { tenantId?: string };
  if (!tenantId || !TENANT_SLUG_PATTERN.test(tenantId)) {
    await reply.code(400).send({ error: 'Invalid tenant identifier' });
    return;
  }

  const exists = await withCache(tenantId, 'meta', 'exists', 300, async () => {
    const result = await executeRead((tx) =>
      tx.run('MATCH (e:Entity { tenantId: $tenantId }) RETURN count(e) > 0 AS present', {
        tenantId,
      }),
    );
    return result.records[0]?.get('present') === true;
  });

  if (!exists) {
    await reply.code(404).send({ error: `Unknown tenant: ${tenantId}` });
    return;
  }

  request.tenantId = tenantId;
  request.log = request.log.child({ tenantId });
}

declare module 'fastify' {
  interface FastifyRequest {
    tenantId: string;
  }
}
