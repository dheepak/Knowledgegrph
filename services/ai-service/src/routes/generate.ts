import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { buildGeneratePrompt } from '../prompts/generate.js';
import { completeJson } from '../claude.js';

const requestSchema = z.object({
  entityName: z.string().min(1),
  entityType: z.string().min(1),
  context: z.string().optional(),
});

const resultSchema = z.object({
  description: z.string().min(1),
});

export async function generateRoutes(app: FastifyInstance): Promise<void> {
  // POST /generate — canonical one-sentence entity description
  app.post('/generate', async (request, reply) => {
    const parsed = requestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }
    const { entityName, entityType, context } = parsed.data;
    const result = await completeJson(
      buildGeneratePrompt(entityName, entityType, context),
      resultSchema,
    );
    return result;
  });
}
