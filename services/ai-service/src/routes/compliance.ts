import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { buildCompliancePrompt } from '../prompts/compliance.js';
import { completeJson } from '../claude.js';

const DEFAULT_RULES = [
  'No unsubstantiated superlatives (best, #1, guaranteed)',
  'APR, fees, and rates must not be stated unless sourced from the entity record',
  'Rewards claims must include earning conditions when specific rates are mentioned',
  'No implication of guaranteed approval or credit outcomes',
];

const requestSchema = z.object({
  description: z.string().min(1),
  entityType: z.string().min(1),
  rules: z.array(z.string()).default(DEFAULT_RULES),
});

const resultSchema = z.object({
  passed: z.boolean(),
  flags: z
    .array(
      z.object({
        rule: z.string(),
        severity: z.enum(['warning', 'error']),
        suggestion: z.string(),
      }),
    )
    .default([]),
});

export async function complianceRoutes(app: FastifyInstance): Promise<void> {
  // POST /compliance — check a description against marketing rules
  app.post('/compliance', async (request, reply) => {
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    const { description, entityType, rules } = parsed.data;
    const result = await completeJson(
      buildCompliancePrompt(description, entityType, rules),
      resultSchema,
    );
    return result;
  });
}
