import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { config } from './config.js';
import { logger } from './logger.js';

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    if (!config.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is not configured');
    }
    client = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });
  }
  return client;
}

/**
 * Strip markdown fences and any pre/post-amble, leaving the JSON payload.
 * Claude is instructed to return bare JSON, but this makes parsing robust.
 */
export function extractJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced ? fenced[1] : raw).trim();
  const start = candidate.search(/[[{]/);
  if (start === -1) throw new Error('No JSON found in model response');
  // Walk to the matching close bracket of the first JSON value.
  const open = candidate[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') inString = !inString;
    if (inString) continue;
    if (ch === open) depth += 1;
    if (ch === close) {
      depth -= 1;
      if (depth === 0) return candidate.slice(start, i + 1);
    }
  }
  throw new Error('Unbalanced JSON in model response');
}

/**
 * Call Claude and parse the response against a Zod schema, with retry +
 * exponential backoff on transient failures (Phase 5.6 / 5.7).
 */
export async function completeJson<T>(
  prompt: string,
  schema: z.ZodType<T>,
  options: { maxTokens?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= config.AI_MAX_RETRIES; attempt++) {
    try {
      const message = await getClient().messages.create({
        model: config.ANTHROPIC_MODEL,
        max_tokens: options.maxTokens ?? 2048,
        messages: [{ role: 'user', content: prompt }],
      });
      const text = message.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('');
      return schema.parse(JSON.parse(extractJson(text)));
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number }).status;
      const retryable =
        status === undefined || status === 429 || status === 529 || (status >= 500 && status < 600);
      logger.warn(
        { attempt, err: (error as Error).message, retryable },
        'claude call failed',
      );
      if (!retryable || attempt === config.AI_MAX_RETRIES) break;
      await new Promise((r) => setTimeout(r, 2 ** attempt * 500));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
