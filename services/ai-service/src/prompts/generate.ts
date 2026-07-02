export function buildGeneratePrompt(
  entityName: string,
  entityType: string,
  context?: string,
): string {
  return `Write a one-sentence canonical description for a knowledge graph entity on a credit card content platform.

Entity name: ${entityName}
Entity type: ${entityType}
${context ? `Context:\n${context}\n` : ''}
Rules:
- Exactly one sentence, factual and neutral (no marketing superlatives)
- No unverifiable claims, rates, or fees unless present in the context
- Suitable as the single source of truth rendered on every page that references this entity

Return ONLY valid JSON:
{ "description": "..." }`;
}
