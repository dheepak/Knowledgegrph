import { Message, PubSub } from '@google-cloud/pubsub';
import type { EntityEventMessage } from '@kg-cms/graph-types';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { handleEntitySync } from '../handlers/entitySync.js';
import { handleCdnInvalidation, RebuildTrigger } from '../handlers/cdnInvalidation.js';

function isRebuildTrigger(data: unknown): data is RebuildTrigger {
  return (
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as RebuildTrigger).paths)
  );
}

export function startSubscriber(): (() => Promise<void>) | null {
  if (config.NODE_ENV !== 'production' && !config.PUBSUB_EMULATOR_HOST) {
    logger.warn(
      'pubsub not configured (set PUBSUB_EMULATOR_HOST for local dev) — worker idle, events handled inline by the bridge',
    );
    return null;
  }

  const pubsub = new PubSub({ projectId: config.GCP_PROJECT_ID });
  const subscription = pubsub.subscription(config.PUBSUB_SUBSCRIPTION_WORKER);

  const onMessage = async (message: Message): Promise<void> => {
    try {
      const data = JSON.parse(message.data.toString()) as unknown;
      if (isRebuildTrigger(data)) {
        await handleCdnInvalidation(data);
      } else {
        const event = data as EntityEventMessage;
        await handleEntitySync(event);
        await handleCdnInvalidation({
          tenantId: event.tenantId,
          paths: [`/${event.tenantId}`],
        });
      }
      message.ack();
    } catch (error) {
      logger.error({ err: (error as Error).message }, 'event processing failed — nacking');
      message.nack();
    }
  };

  subscription.on('message', (message: Message) => void onMessage(message));
  subscription.on('error', (error) => logger.error({ err: error.message }, 'subscription error'));

  logger.info({ subscription: config.PUBSUB_SUBSCRIPTION_WORKER }, 'worker subscriber started');
  return () => subscription.close();
}
