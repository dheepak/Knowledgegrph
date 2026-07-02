/** All relationship types allowed in the graph (§6.2). */
export const RELATIONSHIP_TYPES = [
  'PARENT_OF',
  'MEMBER_OF',
  'OWNS',
  'OPERATES',
  'LICENSED_FROM',
  'INCLUDES',
  'EARNS',
  'HAS_FEATURE',
  'OFFERS',
  'SUPPORTS',
  'REDEEMED_VIA',
  'ISSUED_ON',
  'ENABLES',
  'HAS_SYNONYM',
] as const;

export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export type RelationshipStatus = 'draft' | 'published' | 'archived';

/** A relationship as stored in Directus (kg_relationships) and mirrored to a Neo4j edge. */
export interface Relationship {
  id: string;
  tenantId: string;
  sourceEntity: string;
  targetEntity: string;
  relType: RelationshipType;
  status: RelationshipStatus;
  /** Optional metadata carried on the edge */
  properties?: Record<string, unknown> | null;
  dateCreated?: string;
  dateUpdated?: string;
}

/** A graph edge as returned by traversal endpoints. */
export interface GraphEdge {
  source: string;
  target: string;
  type: RelationshipType | string;
  properties?: Record<string, unknown>;
}

export function isRelationshipType(value: string): value is RelationshipType {
  return (RELATIONSHIP_TYPES as readonly string[]).includes(value);
}
