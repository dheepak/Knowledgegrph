/**
 * Seed a tenant's entities, relationships, synonyms, and templates from JSON
 * files, into Directus (source of truth) AND mirrored into Neo4j so the
 * Graph API Bridge serves the content immediately.
 *
 * Idempotent — safe to run multiple times (MERGE semantics on both sides).
 *
 * Usage: tsx scripts/seed-tenant.ts --tenant chase-freedom --dir tenants/chase-freedom/seed
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { isRelationshipType } from '@kg-cms/graph-types';
import { DirectusClient } from './lib/directus.js';
import { createDriver, NEO4J_DATABASE, typeLabel } from './lib/neo4j.js';

interface SeedEntity {
  entityKey: string;
  name: string;
  short: string;
  type: string;
  description: string;
}

interface SeedRelationship {
  sourceKey: string;
  relType: string;
  targetKey: string;
}

interface SeedSynonymCluster {
  entityKey: string;
  synonyms: string[];
}

interface SeedTemplate {
  slug: string;
  name: string;
  description: string;
  cypher_query: string;
  output_schema: Record<string, string>;
  layout: Record<string, string>;
}

function loadJson<T>(dir: string, file: string): T {
  return JSON.parse(readFileSync(resolve(dir, file), 'utf8')) as T;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      tenant: { type: 'string' },
      dir: { type: 'string' },
    },
  });
  if (!values.tenant || !values.dir) {
    console.error(
      'Usage: tsx scripts/seed-tenant.ts --tenant <slug> --dir <path/to/seed>',
    );
    process.exit(1);
  }

  const entities = loadJson<SeedEntity[]>(values.dir, 'entities.json');
  const relationships = loadJson<SeedRelationship[]>(values.dir, 'relationships.json');
  const synonymClusters = loadJson<SeedSynonymCluster[]>(values.dir, 'synonyms.json');
  const templates = loadJson<SeedTemplate[]>(values.dir, 'templates.json');

  const directus = new DirectusClient();
  const tenant = await directus.findOne<{ id: string; slug: string }>('kg_tenants', {
    slug: { _eq: values.tenant },
  });
  if (!tenant) {
    throw new Error(
      `Tenant "${values.tenant}" not found — run create-tenant.ts first`,
    );
  }
  const tenantId = tenant.id;
  console.log(`▶ Seeding tenant "${values.tenant}" (${tenantId})`);

  // ── 1. Entities into Directus ────────────────────────────────
  const now = new Date().toISOString();
  const entityIdByKey = new Map<string, string>();
  for (const entity of entities) {
    const record = await directus.upsert<{ id: string }>(
      'kg_entities',
      { tenant_id: { _eq: tenantId }, entity_key: { _eq: entity.entityKey } },
      {
        tenant_id: tenantId,
        entity_key: entity.entityKey,
        name: entity.name,
        short: entity.short,
        type: entity.type,
        description: entity.description,
        status: 'published',
        version: 1,
        date_published: now,
      },
    );
    entityIdByKey.set(entity.entityKey, record.id);
  }
  console.log(`✓ ${entities.length} entities in Directus`);

  // ── 2. Relationships into Directus ───────────────────────────
  for (const rel of relationships) {
    if (!isRelationshipType(rel.relType)) {
      throw new Error(`Unknown relationship type: ${rel.relType}`);
    }
    const sourceId = entityIdByKey.get(rel.sourceKey);
    const targetId = entityIdByKey.get(rel.targetKey);
    if (!sourceId || !targetId) {
      throw new Error(`Relationship references unknown entity: ${rel.sourceKey} → ${rel.targetKey}`);
    }
    await directus.upsert(
      'kg_relationships',
      {
        tenant_id: { _eq: tenantId },
        source_entity: { _eq: sourceId },
        target_entity: { _eq: targetId },
        rel_type: { _eq: rel.relType },
      },
      {
        tenant_id: tenantId,
        source_entity: sourceId,
        target_entity: targetId,
        rel_type: rel.relType,
        status: 'published',
        properties: {},
      },
    );
  }
  console.log(`✓ ${relationships.length} relationships in Directus`);

  // ── 3. Synonyms into Directus ────────────────────────────────
  let synonymCount = 0;
  for (const cluster of synonymClusters) {
    const entityId = entityIdByKey.get(cluster.entityKey);
    if (!entityId) throw new Error(`Synonym cluster references unknown entity: ${cluster.entityKey}`);
    for (const term of cluster.synonyms) {
      await directus.upsert(
        'kg_synonyms',
        { tenant_id: { _eq: tenantId }, term: { _eq: term } },
        { tenant_id: tenantId, entity_id: entityId, term },
      );
      synonymCount += 1;
    }
  }
  console.log(`✓ ${synonymCount} synonyms in Directus`);

  // ── 4. Templates into Directus ───────────────────────────────
  for (const template of templates) {
    await directus.upsert(
      'kg_templates',
      { tenant_id: { _eq: tenantId }, slug: { _eq: template.slug } },
      {
        tenant_id: tenantId,
        slug: template.slug,
        name: template.name,
        description: template.description,
        cypher_query: template.cypher_query,
        output_schema: template.output_schema,
        layout: template.layout,
        status: 'published',
      },
    );
  }
  console.log(`✓ ${templates.length} templates in Directus`);

  // ── 5. Mirror graph into Neo4j ───────────────────────────────
  // Neo4j uses the tenant SLUG as tenantId — it is the identifier carried in
  // all Graph API Bridge URLs (/api/chase-freedom/...). Directus keeps UUIDs.
  const graphTenantId = tenant.slug;
  const driver = createDriver();
  const session = driver.session({ database: NEO4J_DATABASE });
  try {
    for (const entity of entities) {
      const id = entityIdByKey.get(entity.entityKey)!;
      // Sub-label is validated against the fixed entity-type list, so safe to interpolate.
      await session.run(
        `MERGE (e:Entity { tenantId: $tenantId, id: $id })
         SET e.entityKey = $entityKey, e.name = $name, e.short = $short,
             e.type = $type, e.description = $description,
             e.status = 'published', e.version = 1, e.datePublished = datetime()
         SET e:\`${typeLabel(entity.type)}\``,
        { tenantId: graphTenantId, id, ...entity },
      );
    }

    for (const rel of relationships) {
      await session.run(
        `MATCH (s:Entity { tenantId: $tenantId, id: $sourceId })
         MATCH (t:Entity { tenantId: $tenantId, id: $targetId })
         MERGE (s)-[r:\`${rel.relType}\` { tenantId: $tenantId }]->(t)`,
        {
          tenantId: graphTenantId,
          sourceId: entityIdByKey.get(rel.sourceKey),
          targetId: entityIdByKey.get(rel.targetKey),
        },
      );
    }

    for (const cluster of synonymClusters) {
      for (const term of cluster.synonyms) {
        await session.run(
          `MATCH (e:Entity { tenantId: $tenantId, id: $entityId })
           MERGE (s:Synonym { tenantId: $tenantId, normalizedTerm: toLower($term) })
           SET s.term = $term
           MERGE (e)-[:HAS_SYNONYM { tenantId: $tenantId }]->(s)`,
          { tenantId: graphTenantId, entityId: entityIdByKey.get(cluster.entityKey), term },
        );
      }
    }
  } finally {
    await session.close();
    await driver.close();
  }
  console.log('✓ Graph mirrored into Neo4j');
  console.log(`✓ Tenant "${values.tenant}" fully seeded`);
}

main().catch((error) => {
  console.error('✗ seed-tenant failed:', error);
  process.exitCode = 1;
});
