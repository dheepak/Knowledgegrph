import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  BRIDGE_PORT: z.coerce.number().default(3000),
  BRIDGE_JWT_SECRET: z.string().default('dev-only-secret'),
  BRIDGE_AUTH_DISABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),

  NEO4J_URI: z.string().default('bolt://localhost:7687'),
  NEO4J_USER: z.string().default('neo4j'),
  NEO4J_PASSWORD: z.string().default('CHANGEME'),
  NEO4J_DATABASE: z.string().default('neo4j'),

  REDIS_URL: z.string().default('redis://localhost:6379'),

  GCP_PROJECT_ID: z.string().default('kg-cms-dev'),
  PUBSUB_TOPIC_ENTITY_EVENTS: z.string().default('kg-entity-events'),
  PUBSUB_TOPIC_REBUILD_TRIGGERS: z.string().default('kg-rebuild-triggers'),
  PUBSUB_SUBSCRIPTION_BRIDGE: z.string().default('kg-bridge-sub'),
  PUBSUB_EMULATOR_HOST: z.string().optional(),

  DIRECTUS_URL: z.string().default('http://localhost:8055'),
  AI_SERVICE_URL: z.string().default('http://localhost:3001'),
  DELIVERY_URL: z.string().default('http://localhost:3002'),
  REVALIDATE_SECRET: z.string().default('dev-revalidate-secret'),

  /** Cache TTLs (seconds): 5 min entities, 24 h synonyms (§ Phase 4.7) */
  CACHE_TTL_ENTITY: z.coerce.number().default(300),
  CACHE_TTL_SYNONYMS: z.coerce.number().default(86400),
});

export type BridgeConfig = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): BridgeConfig {
  return configSchema.parse(env);
}

export const config = loadConfig();
