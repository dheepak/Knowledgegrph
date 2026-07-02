import type { FastifyInstance } from 'fastify';
import type { EntityEventMessage } from '@kg-cms/graph-types';
import { config } from '../config.js';
import { publishEntityEvent } from '../pubsub/publisher.js';
import { syncEntity } from '../neo4j/sync.js';
import { executeWrite } from '../neo4j/client.js';
import { QUERIES } from '../neo4j/queries.js';
import { invalidateTenantCache, withCache } from '../cache/redis.js';
import { revalidateDeliveryPaths } from '../delivery.js';

/**
 * Directus flow trigger payload ({{$trigger}} of an event-hook flow).
 * Directus sends slightly different shapes for create/update/delete.
 */
interface DirectusTriggerBody {
  event?: string; // e.g. "kg_entities.items.update"
  collection?: string;
  key?: string | number;
  keys?: (string | number)[];
  payload?: Record<string, unknown>;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resolve a Directus tenant UUID to the tenant slug used as graph tenantId. */
async function resolveTenantSlug(tenantRef: string): Promise<string | null> {
  if (!UUID_PATTERN.test(tenantRef)) return tenantRef; // already a slug
  return withCache('platform', 'tenant-slug', tenantRef, 3600, async () => {
    const token = process.env.DIRECTUS_STATIC_TOKEN;
    if (!token) return null;
    const res = await fetch(`${config.DIRECTUS_URL}/items/kg_tenants/${tenantRef}?fields=slug`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data: { slug: string } };
    return body.data.slug;
  });
}

/**
 * Webhook proxy (§5.3): Directus flows POST entity/relationship/synonym
 * changes here; the bridge republishes them to Cloud Pub/Sub. When Pub/Sub
 * is not available (local dev without emulator) the event is applied inline.
 */
export async function webhookRoutes(app: FastifyInstance): Promise<void> {
  app.post<{ Body: DirectusTriggerBody }>('/webhook/directus', async (request, reply) => {
    const body = request.body ?? {};
    const collection = body.collection ?? body.event?.split('.')[0];
    if (!collection || !collection.startsWith('kg_')) {
      return reply.code(400).send({ error: 'Not a KG collection event' });
    }

    const eventAction = body.event?.split('.').pop() ?? 'update';
    const keys = body.keys ?? (body.key !== undefined ? [body.key] : []);
    const payload = body.payload ?? {};

    const tenantRef = String(payload.tenant_id ?? '');
    const tenantId = tenantRef ? await resolveTenantSlug(tenantRef) : null;

    const results: { entityId: string; handled: string }[] = [];

    for (const key of keys) {
      const entityId = String(key);

      if (collection === 'kg_entities') {
        if (!tenantId) {
          request.log.warn({ entityId }, 'webhook without resolvable tenant — skipped');
          continue;
        }
        const status = payload.status as string | undefined;
        const action: EntityEventMessage['action'] =
          eventAction === 'delete' || status === 'archived' ? 'archive' : 'upsert';

        const event: EntityEventMessage = {
          tenantId,
          collection,
          action,
          entityId,
          occurredAt: new Date().toISOString(),
        };

        const mode = await publishEntityEvent(event);
        if (mode === 'inline') {
          // Only sync publish/archive transitions — drafts stay out of the graph.
          if (action === 'archive' || status === 'published' || status === undefined) {
            await syncEntity({
              tenantId,
              entityId,
              action,
              entity: payload as never,
            }).catch((error) => {
              request.log.error({ err: (error as Error).message, entityId }, 'inline sync failed');
            });
            await revalidateDeliveryPaths(tenantId, [`/${tenantId}`]);
          }
        }
        results.push({ entityId, handled: mode });
      }

      if (collection === 'kg_synonyms' && tenantId) {
        const term = payload.term as string | undefined;
        const entityRef = payload.entity_id as string | undefined;
        if (eventAction === 'delete' && term) {
          await executeWrite((tx) => tx.run(QUERIES.removeSynonym, { tenantId, term }));
        } else if (term && entityRef) {
          await executeWrite((tx) =>
            tx.run(QUERIES.upsertSynonym, { tenantId, entityId: entityRef, term }),
          );
        }
        await invalidateTenantCache(tenantId);
        results.push({ entityId, handled: 'synonym' });
      }

      if (collection === 'kg_relationships' && tenantId) {
        const sourceId = payload.source_entity as string | undefined;
        const targetId = payload.target_entity as string | undefined;
        const relType = payload.rel_type as string | undefined;
        if (sourceId && targetId && relType) {
          await executeWrite((tx) =>
            tx.run(QUERIES.upsertRelationship(relType), {
              tenantId,
              sourceId,
              targetId,
              props: (payload.properties as Record<string, unknown>) ?? {},
            }),
          );
          await invalidateTenantCache(tenantId);
        }
        results.push({ entityId, handled: 'relationship' });
      }
    }

    return { ok: true, results };
  });
}
