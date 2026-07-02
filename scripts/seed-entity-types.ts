/**
 * Seed the 7 shared entity types into Directus (kg_entity_types).
 * Shared across all tenants; idempotent.
 */
import { DirectusClient } from './lib/directus.js';

const ENTITY_TYPES = [
  { id: 'ORG', label: 'Organization', color: '#6366F1', icon: 'apartment', default_radius: 26 },
  { id: 'PRODUCT_LINE', label: 'Product Line', color: '#0EA5E9', icon: 'category', default_radius: 30 },
  { id: 'PRODUCT', label: 'Product', color: '#006DAE', icon: 'credit_card', default_radius: 24 },
  { id: 'PROGRAM', label: 'Program', color: '#8B5CF6', icon: 'loyalty', default_radius: 22 },
  { id: 'SERVICE', label: 'Service', color: '#1D9E75', icon: 'support_agent', default_radius: 20 },
  { id: 'CONCEPT', label: 'Concept', color: '#F59E0B', icon: 'lightbulb', default_radius: 18 },
  { id: 'FEATURE', label: 'Feature', color: '#EF4444', icon: 'star', default_radius: 16 },
];

async function main(): Promise<void> {
  const directus = new DirectusClient();
  for (const type of ENTITY_TYPES) {
    await directus.upsert('kg_entity_types', { id: { _eq: type.id } }, type);
    console.log(`✓ Entity type ${type.id}`);
  }
  console.log(`✓ Seeded ${ENTITY_TYPES.length} entity types`);
}

main().catch((error) => {
  console.error('✗ seed-entity-types failed:', error);
  process.exitCode = 1;
});
