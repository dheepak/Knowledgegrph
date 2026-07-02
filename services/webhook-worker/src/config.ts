import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  GCP_PROJECT_ID: z.string().default('kg-cms-dev'),
  PUBSUB_SUBSCRIPTION_WORKER: z.string().default('kg-worker-sub'),
  PUBSUB_EMULATOR_HOST: z.string().optional(),
  BRIDGE_URL: z.string().default('http://localhost:3000'),
  BRIDGE_SERVICE_TOKEN: z.string().optional(),
  DELIVERY_URL: z.string().default('http://localhost:3002'),
  REVALIDATE_SECRET: z.string().default('dev-revalidate-secret'),
});

export type WorkerConfig = z.infer<typeof configSchema>;
export const config = configSchema.parse(process.env);
