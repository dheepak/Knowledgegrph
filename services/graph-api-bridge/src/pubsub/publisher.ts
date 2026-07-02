import { PubSub } from '@google-cloud/pubsub';
import type { EntityEventMessage } from '@kg-cms/graph-types';
import { config } from '../config.js';
import { logger } from '../logger.js';

let pubsub: PubSub | null = null;

function pubsubAvailable(): boolean {
  return config.NODE_ENV === 'production' || Boolean(config.PUBSUB_EMULATOR_HOST);
}

function getPubSub(): PubSub {
  if (!pubsub) {
    pubsub = new PubSub({ projectId: config.GCP_PROJECT_ID });
  }
  return pubsub;
}

/**
 * Publish an entity event to kg-entity-events. In local dev without the
 * Pub/Sub emulator the message is handled in-process instead (direct sync),
 * so the publish resolves to 'inline'.
 */
export async function publishEntityEvent(
  message: EntityEventMessage,
): Promise<'published' | 'inline'> {
  if (!pubsubAvailable()) {
    return 'inline';
  }
  try {
    await getPubSub()
      .topic(config.PUBSUB_TOPIC_ENTITY_EVENTS)
      .publishMessage({ json: message });
    return 'published';
  } catch (error) {
    logger.error({ err: (error as Error).message }, 'pubsub publish failed — handling inline');
    return 'inline';
  }
}

export async function publishRebuildTrigger(payload: {
  tenantId: string;
  paths: string[];
}): Promise<'published' | 'inline'> {
  if (!pubsubAvailable()) return 'inline';
  try {
    await getPubSub()
      .topic(config.PUBSUB_TOPIC_REBUILD_TRIGGERS)
      .publishMessage({ json: payload });
    return 'published';
  } catch (error) {
    logger.error({ err: (error as Error).message }, 'pubsub publish failed — handling inline');
    return 'inline';
  }
}
