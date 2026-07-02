import { PubSub, Message } from '@google-cloud/pubsub';
import type { EntityEventMessage } from '@kg-cms/graph-types';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { syncEntity } from '../neo4j/sync.js';

/**
 * Cloud Pub/Sub listener (Phase 4.5): consumes kg-entity-events via
 * kg-bridge-sub and applies each event to Neo4j. Started only when Pub/Sub
 * is reachable (production, or local emulator via PUBSUB_EMULATOR_HOST).
 */
export function startSubscriber(): (() => Promise<void>) | null {
  if (config.NODE_ENV !== 'production' && !config.PUBSUB_EMULATOR_HOST) {
    logger.info('pubsub subscriber disabled (no emulator configured) — webhook events sync inline');
    return null;
  }

  const pubsub = new PubSub({ projectId: config.GCP_PROJECT_ID });
  const subscription = pubsub.subscription(config.PUBSUB_SUBSCRIPTION_BRIDGE);

  const onMessage = async (message: Message): Promise<void> => {
    try {
      const event = JSON.parse(message.data.toString()) as EntityEventMessage;
      if (event.collection === 'kg_entities') {
        await syncEntity({
          tenantId: event.tenantId,
          entityId: event.entityId,
          action: event.action === 'archive' ? 'archive' : 'upsert',
        });
      }
      message.ack();
    } catch (error) {
      logger.error({ err: (error as Error).message }, 'failed to process entity event');
      message.nack();
    }
  };

  subscription.on('message', (message: Message) => {
    void onMessage(message);
  });
  subscription.on('error', (error) => {
    logger.error({ err: error.message }, 'pubsub subscription error');
  });

  logger.info({ subscription: config.PUBSUB_SUBSCRIPTION_BRIDGE }, 'pubsub subscriber started');
  return () => subscription.close();
}
