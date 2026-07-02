export function buildExtractionPrompt(text: string, existingEntities: string): string {
  return `You are a knowledge graph extractor for a financial product content platform.

EXISTING ENTITIES (do NOT re-add these — reference them by id in relationships):
${existingEntities}

VALID ENTITY TYPES: ORG, PRODUCT_LINE, PRODUCT, PROGRAM, SERVICE, CONCEPT, FEATURE

TEXT TO ANALYZE:
${text}

Extract NEW entities and relationships not already listed. Rules:
- Use snake_case for entity keys (e.g., "balance_transfer")
- Only extract entities explicitly named or strongly implied
- Only extract relationships explicitly stated
- Use directional relationship names in SCREAMING_SNAKE_CASE

Return ONLY valid JSON, no markdown:
{
  "new_entities": [
    {
      "entityKey": "snake_case_key",
      "name": "Full Canonical Name",
      "short": "Short Label",
      "type": "ENTITY_TYPE",
      "description": "One-sentence canonical description"
    }
  ],
  "new_relationships": [
    {
      "sourceKey": "existing_or_new_entity_key",
      "targetKey": "existing_or_new_entity_key",
      "relType": "RELATIONSHIP_TYPE"
    }
  ]
}`;
}
