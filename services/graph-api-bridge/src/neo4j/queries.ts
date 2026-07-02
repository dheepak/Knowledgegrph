import { isRelationshipType, RELATIONSHIP_TYPES } from '@kg-cms/graph-types';

/**
 * All Cypher query templates (CLAUDE.md §7.4).
 * Every query filters by tenantId — no cross-tenant traversal is possible.
 */
export const QUERIES = {
  /** Fetch entity with all direct relationships (depth=1). */
  entityWithRelationships: `
    MATCH (root:Entity { tenantId: $tenantId, status: 'published' })
    WHERE root.id = $entityRef OR root.entityKey = $entityRef
    OPTIONAL MATCH (root)-[r { tenantId: $tenantId }]-(neighbor:Entity { status: 'published' })
    RETURN root, collect(DISTINCT { rel: type(r), dir: CASE WHEN startNode(r)=root THEN 'out' ELSE 'in' END, node: neighbor }) AS connections
  `,

  /** Resolve synonym to canonical entity. */
  resolveSynonym: `
    MATCH (s:Synonym { tenantId: $tenantId, normalizedTerm: toLower($term) })<-[:HAS_SYNONYM]-(e:Entity { tenantId: $tenantId })
    RETURN e, s.term AS matchedTerm
    LIMIT 1
  `,

  /** Shortest path between two entities within a tenant. */
  pathBetween: `
    MATCH (from:Entity { tenantId: $tenantId })
    WHERE from.id = $from OR from.entityKey = $from
    MATCH (to:Entity { tenantId: $tenantId })
    WHERE to.id = $to OR to.entityKey = $to
    MATCH p = shortestPath((from)-[*..8]-(to))
    WHERE ALL(r IN relationships(p) WHERE r.tenantId = $tenantId AND type(r) <> 'HAS_SYNONYM')
    RETURN [n IN nodes(p) | n] AS pathNodes, [r IN relationships(p) | type(r)] AS relTypes
    LIMIT 1
  `,

  /** MERGE (upsert) entity from Directus payload; sub-label applied separately. */
  upsertEntity: `
    MERGE (e:Entity { tenantId: $tenantId, id: $id })
    SET e += $props
    RETURN e
  `,

  /** Apply the dynamic type label via APOC (falls back to string label in sync.ts). */
  addTypeLabelApoc: `
    MATCH (e:Entity { tenantId: $tenantId, id: $id })
    CALL apoc.create.addLabels(e, [$typeLabel]) YIELD node
    RETURN node
  `,

  archiveEntity: `
    MATCH (e:Entity { tenantId: $tenantId, id: $id })
    SET e.status = 'archived'
    RETURN e
  `,

  deleteEntity: `
    MATCH (e:Entity { tenantId: $tenantId, id: $id })
    DETACH DELETE e
  `,

  upsertRelationship: (relType: string): string => {
    assertRelType(relType);
    return `
      MATCH (s:Entity { tenantId: $tenantId, id: $sourceId })
      MATCH (t:Entity { tenantId: $tenantId, id: $targetId })
      MERGE (s)-[r:\`${relType}\` { tenantId: $tenantId }]->(t)
      SET r += $props
      RETURN r
    `;
  },

  upsertSynonym: `
    MATCH (e:Entity { tenantId: $tenantId, id: $entityId })
    MERGE (s:Synonym { tenantId: $tenantId, normalizedTerm: toLower($term) })
    SET s.term = $term
    MERGE (e)-[:HAS_SYNONYM { tenantId: $tenantId }]->(s)
    RETURN s
  `,

  removeSynonym: `
    MATCH (s:Synonym { tenantId: $tenantId, normalizedTerm: toLower($term) })
    DETACH DELETE s
  `,

  /** Product family template query (also seeded into kg_templates). */
  productFamilyLanding: `
    MATCH (pl:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' })
    MATCH (pl)-[:INCLUDES { tenantId: $tenantId }]->(product:Entity { status: 'published' })
    OPTIONAL MATCH (pl)-[:EARNS { tenantId: $tenantId }]->(reward:Entity)
    OPTIONAL MATCH (pl)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity)
    RETURN pl AS productLine,
           collect(DISTINCT product) AS products,
           collect(DISTINCT reward) AS rewards,
           collect(DISTINCT feature) AS features
  `,

  /** Resolve an id-or-entityKey reference to the canonical UUID. */
  resolveEntityRef: `
    MATCH (e:Entity { tenantId: $tenantId })
    WHERE e.id = $ref OR e.entityKey = $ref
    RETURN e.id AS id
    LIMIT 1
  `,

  // ── Content intelligence (§7.2 /gaps) ─────────────────────
  orphanNodes: `
    MATCH (e:Entity { tenantId: $tenantId })
    WHERE e.status = 'published'
      AND NOT (e)-[{ tenantId: $tenantId }]-(:Entity)
    RETURN collect(e) AS entities
  `,

  emptyDescriptions: `
    MATCH (e:Entity { tenantId: $tenantId })
    WHERE e.status = 'published' AND (e.description IS NULL OR trim(e.description) = '')
    RETURN collect(e) AS entities
  `,

  lowSynonymCoverage: `
    MATCH (e:Entity { tenantId: $tenantId })
    WHERE e.status = 'published'
    OPTIONAL MATCH (e)-[:HAS_SYNONYM { tenantId: $tenantId }]->(s:Synonym)
    WITH e, count(s) AS synonymCount
    WHERE synonymCount < 2
    RETURN collect(e) AS entities
  `,

  staleEntities: `
    MATCH (e:Entity { tenantId: $tenantId })
    WHERE e.status = 'published'
      AND e.dateUpdated IS NOT NULL
      AND e.dateUpdated < datetime() - duration('P90D')
    RETURN collect(e) AS entities
  `,

  /** All synonym terms for a tenant (used by /extract existing-match detection). */
  allSynonymTerms: `
    MATCH (s:Synonym { tenantId: $tenantId })<-[:HAS_SYNONYM]-(e:Entity { tenantId: $tenantId })
    RETURN collect({ term: s.term, entityId: e.id }) AS terms
  `,

  /** All published entities (key + name) for a tenant — extraction context. */
  allEntitySummaries: `
    MATCH (e:Entity { tenantId: $tenantId, status: 'published' })
    RETURN collect({ id: e.id, entityKey: e.entityKey, name: e.name, type: e.type }) AS entities
  `,
} as const;

export function assertRelType(relType: string): void {
  if (!isRelationshipType(relType)) {
    throw new Error(
      `Invalid relationship type "${relType}" — must be one of ${RELATIONSHIP_TYPES.join(', ')}`,
    );
  }
}

/**
 * Build the N-hop traversal query. Cypher cannot parameterize variable-length
 * bounds, so `depth` is validated as an integer in [1, 6] and interpolated;
 * the optional relationship filter is validated against the fixed whitelist.
 */
export function buildTraversalQuery(depth: number, relType?: string): string {
  if (!Number.isInteger(depth) || depth < 1 || depth > 6) {
    throw new Error(`depth must be an integer between 1 and 6, got ${depth}`);
  }
  let relFragment = '';
  if (relType) {
    assertRelType(relType);
    relFragment = `:\`${relType}\``;
  }
  return `
    MATCH (root:Entity { tenantId: $tenantId })
    WHERE (root.id = $entityRef OR root.entityKey = $entityRef) AND root.status = $status
    OPTIONAL MATCH path = (root)-[${relFragment}*1..${depth}]-(node:Entity { tenantId: $tenantId })
    WHERE node.status = $status
      AND ALL(r IN relationships(path) WHERE r.tenantId = $tenantId AND type(r) <> 'HAS_SYNONYM')
    WITH root,
         collect(DISTINCT node) AS nodes,
         reduce(acc = [], p IN collect(path) | acc + relationships(p)) AS allRels
    RETURN root,
           nodes,
           [r IN allRels | { source: startNode(r).id, target: endNode(r).id, type: type(r), properties: properties(r) }] AS edges
  `;
}

/** Map an entity type to its Neo4j sub-label (PRODUCT_LINE → ProductLine). */
export function typeLabel(type: string): string {
  if (!/^[A-Z_]+$/.test(type)) {
    throw new Error(`Invalid entity type "${type}"`);
  }
  return type
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}
