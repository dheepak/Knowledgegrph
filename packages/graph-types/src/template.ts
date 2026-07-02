export type TemplateStatus = 'draft' | 'published';

/** A page template (kg_templates): a parameterized Cypher query plus a layout contract. */
export interface Template {
  id: string;
  /** null = shared template available to all tenants */
  tenantId: string | null;
  /** Unique per tenant, e.g. "product-family-landing" */
  slug: string;
  name: string;
  description: string;
  /** Parameterized Cypher; `$tenantId` and `$rootEntityId` are always available */
  cypherQuery: string;
  /** TypeScript-compatible JSON Schema for the query result */
  outputSchema: Record<string, string>;
  /** Slot definitions, e.g. { hero: "Entity", cards: "Entity[]" } */
  layout: Record<string, string>;
  status: TemplateStatus;
  dateCreated?: string;
}
