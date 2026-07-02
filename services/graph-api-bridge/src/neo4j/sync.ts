import type { SyncRequest } from '@kg-cms/graph-types';
import { executeWrite } from './client.js';
import { QUERIES, typeLabel } from './queries.js';
import { config } from '../config.js';
import { invalidateTenantCache } from '../cache/redis.js';
import { logger } from '../logger.js';

interface DirectusEntityRecord {
  id: string;
  entity_key: string;
  name: string;
  short?: string | null;
  type: string;
  description?: string | null;
  status: string;
  version?: number | null;
  date_published?: string | null;
  date_updated?: string | null;
}

/**
 * Fetch the canonical entity record from Directus. Used when the sync event
 * carries only the entity id (Pub/Sub path). A static token with read access
 * to kg_entities must be provided via DIRECTUS_STATIC_TOKEN.
 */
async function fetchEntityFromDirectus(entityId: string): Promise<DirectusEntityRecord | null> {
  const token = process.env.DIRECTUS_STATIC_TOKEN;
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${config.DIRECTUS_URL}/items/kg_entities/${entityId}`, { headers });
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) {
    throw new Error(`Directus fetch for entity ${entityId} failed: ${res.status}`);
  }
  const body = (await res.json()) as { data: DirectusEntityRecord };
  return body.data;
}

/**
 * Idempotent MERGE of a Directus entity into Neo4j (Phase 4.6).
 * `entity` may be passed inline (webhook payloads carry data); otherwise the
 * record is fetched from Directus by id.
 */
export async function syncEntity(
  request: SyncRequest & { entity?: Partial<DirectusEntityRecord> },
): Promise<{ action: string }> {
  const { tenantId, entityId, action } = request;
  const log = logger.child({ tenantId, entityId, action });

  if (action === 'archive') {
    await executeWrite((tx) => tx.run(QUERIES.archiveEntity, { tenantId, id: entityId }));
    await invalidateTenantCache(tenantId);
    log.info('entity archived in graph');
    return { action: 'archive' };
  }

  const record =
    request.entity && request.entity.entity_key
      ? (request.entity as DirectusEntityRecord)
      : await fetchEntityFromDirectus(entityId);

  if (!record) {
    throw new Error(`Entity ${entityId} not found in Directus — cannot sync`);
  }

  const props = {
    entityKey: record.entity_key,
    name: record.name,
    short: record.short ?? record.name,
    type: record.type,
    description: record.description ?? '',
    status: record.status,
    version: record.version ?? 1,
    datePublished: record.date_published ?? null,
    dateUpdated: record.date_updated ?? new Date().toISOString(),
  };

  await executeWrite((tx) => tx.run(QUERIES.upsertEntity, { tenantId, id: entityId, props }));

  // Dynamic sub-label: prefer APOC (per spec); a failed call terminates its
  // transaction, so the validated-string-label fallback runs in a fresh one.
  try {
    await executeWrite((tx) =>
      tx.run(QUERIES.addTypeLabelApoc, { tenantId, id: entityId, typeLabel: typeLabel(record.type) }),
    );
  } catch {
    await executeWrite((tx) =>
      tx.run(
        `MATCH (e:Entity { tenantId: $tenantId, id: $id }) SET e:\`${typeLabel(record.type)}\``,
        { tenantId, id: entityId },
      ),
    );
  }

  await invalidateTenantCache(tenantId);
  log.info('entity upserted in graph');
  return { action: 'upsert' };
}
