export function buildCompliancePrompt(
  description: string,
  entityType: string,
  rules: string[],
): string {
  return `Review this content description for compliance with financial marketing rules.

Entity type: ${entityType}
Description: "${description}"

Compliance rules to check:
${rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}

Return ONLY valid JSON:
{
  "passed": boolean,
  "flags": [
    { "rule": "rule text", "severity": "warning|error", "suggestion": "how to fix" }
  ]
}`;
}
