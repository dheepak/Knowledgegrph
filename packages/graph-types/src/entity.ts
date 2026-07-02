/** The 7 shared entity types (kg_entity_types) — shared across all tenants. */
export const ENTITY_TYPES = [
  'ORG',
  'PRODUCT_LINE',
  'PRODUCT',
  'PROGRAM',
  'SERVICE',
  'CONCEPT',
  'FEATURE',
] as const;

export type EntityType = (typeof ENTITY_TYPES)[number];

export type EntityStatus = 'draft' | 'in_review' | 'published' | 'archived';

/** Canonical entity as stored in Directus (kg_entities) and mirrored to Neo4j. */
export interface Entity {
  /** UUID — same in Directus and Neo4j */
  id: string;
  tenantId: string;
  /** URL-safe slug unique per tenant, e.g. "freedom-unlimited" */
  entityKey: string;
  /** Canonical display name */
  name: string;
  /** Abbreviated label for the graph canvas */
  short: string;
  type: EntityType;
  /** One-sentence canonical description */
  description: string;
  status: EntityStatus;
  /** Auto-incremented on each publish */
  version: number;
  owner?: string | null;
  externalUrl?: string | null;
  legalDisclaimer?: string | null;
  dateCreated?: string;
  dateUpdated?: string;
  datePublished?: string | null;
}

/** Display metadata for an entity type (kg_entity_types). */
export interface EntityTypeRecord {
  id: EntityType;
  label: string;
  /** Hex color for graph visualization */
  color: string;
  /** Icon name for the Directus UI */
  icon: string;
  /** Node radius in the force graph */
  defaultRadius: number;
}

/** A synonym / alias pointing at a canonical entity (kg_synonyms). */
export interface Synonym {
  id: string;
  tenantId: string;
  entityId: string;
  term: string;
}

export function isEntityType(value: string): value is EntityType {
  return (ENTITY_TYPES as readonly string[]).includes(value);
}
