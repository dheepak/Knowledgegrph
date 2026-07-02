export function buildSynonymPrompt(entityName: string, entityType: string): string {
  return `For the following credit card platform entity, suggest common synonyms, abbreviations, and variant names that users might search for or use in copy.

Entity name: ${entityName}
Entity type: ${entityType}

Return ONLY valid JSON:
{
  "synonyms": ["variant1", "variant2", "abbreviation", ...]
}

Include: abbreviations (e.g. "CFU" for "Chase Freedom Unlimited"), common shorthand,
variant spellings, marketing names. Max 8 synonyms. No generic terms.`;
}
