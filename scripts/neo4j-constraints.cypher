// Neo4j index + constraint DDL — see CLAUDE.md §6.3
// Applied by scripts/neo4j-constraints.ts (idempotent: IF NOT EXISTS).
// NOTE: composite uniqueness constraints require Neo4j Enterprise / AuraDB.
// On Community edition the constraints are skipped with a warning and the
// equivalent lookup indexes below still apply.

// Uniqueness: no duplicate entity per tenant
CREATE CONSTRAINT entity_unique IF NOT EXISTS
  FOR (n:Entity) REQUIRE (n.tenantId, n.id) IS UNIQUE;

// Synonym uniqueness per tenant
CREATE CONSTRAINT synonym_unique IF NOT EXISTS
  FOR (n:Synonym) REQUIRE (n.tenantId, n.normalizedTerm) IS UNIQUE;

// Performance indexes
CREATE INDEX entity_tenant_key IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.entityKey);
CREATE INDEX entity_tenant_type IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.type);
CREATE INDEX entity_tenant_status IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.status);
CREATE INDEX entity_tenant IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.id);
CREATE INDEX synonym_tenant_term IF NOT EXISTS
  FOR (n:Synonym) ON (n.tenantId, n.normalizedTerm);
