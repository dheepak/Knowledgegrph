import type { Template } from '@kg-cms/graph-types';
import { config } from './config.js';
import { withCache } from './cache/redis.js';

/**
 * Built-in defaults for the three platform templates. Directus (kg_templates)
 * is the source of truth when reachable; these guarantee rendering works even
 * when the CMS is down or the bridge has no CMS credentials.
 */
const BUILTIN_TEMPLATES: Record<string, Omit<Template, 'id' | 'tenantId'>> = {
  'product-family-landing': {
    slug: 'product-family-landing',
    name: 'Product Family Landing Page',
    description: 'Assembles all cards in the family with features and rewards chain',
    cypherQuery: `
      MATCH (pl:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' })
      MATCH (pl)-[:INCLUDES { tenantId: $tenantId }]->(product:Entity { status: 'published' })
      OPTIONAL MATCH (pl)-[:EARNS { tenantId: $tenantId }]->(reward:Entity)
      OPTIONAL MATCH (pl)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity)
      RETURN pl AS productLine,
             collect(DISTINCT product) AS products,
             collect(DISTINCT reward) AS rewards,
             collect(DISTINCT feature) AS features`,
    outputSchema: {
      productLine: 'Entity',
      products: 'Entity[]',
      rewards: 'Entity[]',
      features: 'Entity[]',
    },
    layout: { hero: 'productLine', cards: 'products', rewards: 'rewards', features: 'features' },
    status: 'published',
  },
  'card-detail': {
    slug: 'card-detail',
    name: 'Card Detail Page',
    description: 'Full single-card page with all connected data',
    cypherQuery: `
      MATCH (p:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' })
      OPTIONAL MATCH (p)-[:ISSUED_ON { tenantId: $tenantId }]->(network:Entity)
      OPTIONAL MATCH (p)<-[:INCLUDES { tenantId: $tenantId }]-(family:Entity)
      OPTIONAL MATCH (family)-[:EARNS { tenantId: $tenantId }]->(reward:Entity)
      OPTIONAL MATCH (family)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity)
      RETURN p AS card, network, family,
             collect(DISTINCT reward) AS rewards,
             collect(DISTINCT feature) AS features`,
    outputSchema: {
      card: 'Entity',
      network: 'Entity',
      family: 'Entity',
      rewards: 'Entity[]',
      features: 'Entity[]',
    },
    layout: { hero: 'card', network: 'network', rewards: 'rewards', features: 'features' },
    status: 'published',
  },
  'card-comparison': {
    slug: 'card-comparison',
    name: 'Card Comparison Page',
    description: 'Side-by-side comparison of all cards in the family',
    cypherQuery: `
      MATCH (pl:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' })-[:INCLUDES { tenantId: $tenantId }]->(p:Entity { status: 'published' })
      OPTIONAL MATCH (p)-[:ISSUED_ON { tenantId: $tenantId }]->(network:Entity)
      OPTIONAL MATCH (pl)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity)
      RETURN pl AS productLine,
             collect(DISTINCT { card: p, network: network }) AS cards,
             collect(DISTINCT feature) AS sharedFeatures`,
    outputSchema: {
      productLine: 'Entity',
      cards: '{ card: Entity, network: Entity }[]',
      sharedFeatures: 'Entity[]',
    },
    layout: { columns: 'cards', rows: 'sharedFeatures' },
    status: 'published',
  },
};

interface DirectusTemplateRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cypher_query: string;
  output_schema: Record<string, string> | null;
  layout: Record<string, string> | null;
  status: string;
}

async function fetchTemplateFromDirectus(
  tenantSlug: string,
  templateSlug: string,
): Promise<Template | null> {
  const token = process.env.DIRECTUS_STATIC_TOKEN;
  if (!token) return null;
  try {
    const filter = JSON.stringify({
      _and: [
        { slug: { _eq: templateSlug } },
        { status: { _eq: 'published' } },
        { tenant_id: { slug: { _eq: tenantSlug } } },
      ],
    });
    const res = await fetch(
      `${config.DIRECTUS_URL}/items/kg_templates?filter=${encodeURIComponent(filter)}&limit=1`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { data: DirectusTemplateRecord[] };
    const record = body.data[0];
    if (!record) return null;
    return {
      id: record.id,
      tenantId: tenantSlug,
      slug: record.slug,
      name: record.name,
      description: record.description ?? '',
      cypherQuery: record.cypher_query,
      outputSchema: record.output_schema ?? {},
      layout: record.layout ?? {},
      status: record.status as Template['status'],
    };
  } catch {
    return null;
  }
}

/** Load a template: Directus first (cached), built-in defaults as fallback. */
export async function loadTemplate(
  tenantSlug: string,
  templateSlug: string,
): Promise<Template | null> {
  return withCache(tenantSlug, 'template', templateSlug, config.CACHE_TTL_ENTITY, async () => {
    const fromDirectus = await fetchTemplateFromDirectus(tenantSlug, templateSlug);
    if (fromDirectus) return fromDirectus;
    const builtin = BUILTIN_TEMPLATES[templateSlug];
    if (!builtin) return null;
    return { id: `builtin:${templateSlug}`, tenantId: tenantSlug, ...builtin };
  });
}
