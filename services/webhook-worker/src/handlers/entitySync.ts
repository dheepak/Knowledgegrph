import type { EntityEventMessage, SyncResponse } from '@kg-cms/graph-types';
import { config } from '../config.js';
import { logger } from '../logger.js';

/**
 * Forward an entity event to the bridge's idempotent /internal/sync endpoint.
 * Retries are handled by Pub/Sub redelivery (nack on failure).
 */
export async function handleEntitySync(
  event: EntityEventMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResponse> {
  const res = await fetchImpl(`${config.BRIDGE_URL}/internal/sync`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(config.BRIDGE_SERVICE_TOKEN
        ? { authorization: `Bearer ${config.BRIDGE_SERVICE_TOKEN}` }
        : {}),
    },
    body: JSON.stringify({
      tenantId: event.tenantId,
      entityId: event.entityId,
      action: event.action === 'archive' ? 'archive' : 'upsert',
    }),
  });
  if (!res.ok) {
    throw new Error(`bridge /internal/sync failed: ${res.status} ${await res.text()}`);
  }
  const body = (await res.json()) as SyncResponse;
  logger.info({ tenantId: event.tenantId, entityId: event.entityId }, 'entity synced');
  return body;
}
