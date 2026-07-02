import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { buildSynonymPrompt } from '../prompts/synonyms.js';
import { completeJson } from '../claude.js';

const requestSchema = z.object({
  entityName: z.string().min(1),
  entityType: z.string().min(1),
});

const resultSchema = z.object({
  synonyms: z.array(z.string()).max(8).default([]),
});

export async function synonymRoutes(app: FastifyInstance): Promise<void> {
  // POST /synonyms — suggest aliases/abbreviations for an entity
  app.post('/synonyms', async (request, reply) => {
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    const { entityName, entityType } = parsed.data;
    const result = await completeJson(buildSynonymPrompt(entityName, entityType), resultSchema);
    return result;
  });
}
