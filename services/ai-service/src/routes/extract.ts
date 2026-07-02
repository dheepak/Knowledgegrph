import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ENTITY_TYPES } from '@kg-cms/graph-types';
import { buildExtractionPrompt } from '../prompts/extract.js';
import { completeJson } from '../claude.js';

const requestSchema = z.object({
  tenantId: z.string().min(1),
  text: z.string().min(1).max(50_000),
  existingEntities: z.string().default('(none)'),
});

const resultSchema = z.object({
  new_entities: z
    .array(
      z.object({
        entityKey: z.string(),
        name: z.string(),
        short: z.string().default(''),
        type: z.enum(ENTITY_TYPES),
        description: z.string().default(''),
      }),
    )
    .default([]),
  new_relationships: z
    .array(
      z.object({
        sourceKey: z.string(),
        targetKey: z.string(),
        relType: z.string(),
      }),
    )
    .default([]),
});

export async function extractRoutes(app: FastifyInstance): Promise<void> {
  // POST /extract — entity + relationship extraction from prose
  app.post('/extract', async (request, reply) => {
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    const { tenantId, text, existingEntities } = parsed.data;
    request.log.info({ tenantId, textLength: text.length }, 'extraction requested');

    const prompt = buildExtractionPrompt(text, existingEntities);
    const result = await completeJson(prompt, resultSchema, { maxTokens: 4096 });
    return result;
  });
}
