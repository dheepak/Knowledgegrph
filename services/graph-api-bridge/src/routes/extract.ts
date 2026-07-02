import type { FastifyInstance } from 'fastify';
import type { ExtractRequest, ExtractResponse } from '@kg-cms/graph-types';
import { executeRead, recordValue } from '../neo4j/client.js';
import { QUERIES } from '../neo4j/queries.js';
import { config } from '../config.js';

interface AiExtractResult {
  new_entities: {
    entityKey: string;
    name: string;
    short: string;
    type: string;
    description: string;
  }[];
  new_relationships: { sourceKey: string; targetKey: string; relType: string }[];
}

export async function extractRoutes(app: FastifyInstance): Promise<void> {
  // POST /api/:tenantId/extract — proxy to the AI service enriched with
  // existing-entity context, plus synonym matching against the graph.
  app.post<{ Params: { tenantId: string }; Body: ExtractRequest }>(
    '/api/:tenantId/extract',
    async (request, reply) => {
      const tenantId = request.tenantId;
      const { text, includeRelationships = true } = request.body ?? {};
      if (!text || typeof text !== 'string') {
        return reply.code(400).send({ error: 'Body field "text" is required' });
      }

      // Existing entities give the extractor its dedupe context.
      const entityResult = await executeRead((tx) =>
        tx.run(QUERIES.allEntitySummaries, { tenantId }),
      );
      const existing = entityResult.records[0]
        ? recordValue<{ id: string; entityKey: string; name: string; type: string }[]>(
            entityResult.records[0],
            'entities',
          )
        : [];

      const aiRes = await fetch(`${config.AI_SERVICE_URL}/extract`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          text,
          existingEntities: existing.map((e) => `${e.entityKey} (${e.type}): ${e.name}`).join('\n'),
        }),
      });
      if (!aiRes.ok) {
        request.log.error({ status: aiRes.status }, 'ai-service extract failed');
        return reply.code(502).send({ error: 'AI extraction service unavailable' });
      }
      const aiBody = (await aiRes.json()) as AiExtractResult;

      // Detect mentions of existing synonyms in the source text.
      const synonymResult = await executeRead((tx) =>
        tx.run(QUERIES.allSynonymTerms, { tenantId }),
      );
      const terms = synonymResult.records[0]
        ? recordValue<{ term: string; entityId: string }[]>(synonymResult.records[0], 'terms')
        : [];
      const lowerText = text.toLowerCase();
      const existingMatches = terms
        .filter(({ term }) => lowerText.includes(term.toLowerCase()))
        .map(({ term, entityId }) => ({ term, entityId }));

      const response: ExtractResponse = {
        proposedEntities: aiBody.new_entities ?? [],
        proposedRelationships: includeRelationships ? (aiBody.new_relationships ?? []) : [],
        existingMatches,
      };
      return response;
    },
  );
}
