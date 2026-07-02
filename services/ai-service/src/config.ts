import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  AI_SERVICE_PORT: z.coerce.number().default(3001),
  ANTHROPIC_API_KEY: z.string().default(''),
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-4-5'),
  /** Max attempts for Claude API calls (retry with exponential backoff) */
  AI_MAX_RETRIES: z.coerce.number().default(3),
});

export type AiConfig = z.infer<typeof configSchema>;
export const config = configSchema.parse(process.env);
