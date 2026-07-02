/**
 * Create (or update) a tenant in Directus from a config JSON file.
 *
 * Usage: tsx scripts/create-tenant.ts --config tenants/chase-freedom/config.json
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { DirectusClient } from './lib/directus.js';

interface TenantConfigFile {
  slug: string;
  name: string;
  domain?: string | null;
  status?: string;
  config: Record<string, unknown>;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { config: { type: 'string' } },
  });
  if (!values.config) {
    console.error('Usage: tsx scripts/create-tenant.ts --config <path/to/config.json>');
    process.exit(1);
  }

  const raw = JSON.parse(readFileSync(values.config, 'utf8')) as TenantConfigFile;
  if (!raw.slug || !raw.name) {
    throw new Error('Tenant config must include "slug" and "name"');
  }

  const directus = new DirectusClient();
  const tenant = await directus.upsert<{ id: string; slug: string }>(
    'kg_tenants',
    { slug: { _eq: raw.slug } },
    {
      slug: raw.slug,
      name: raw.name,
      domain: raw.domain ?? null,
      status: raw.status ?? 'active',
      config: raw.config,
    },
  );

  console.log(`✓ Tenant "${raw.slug}" ready (id: ${tenant.id})`);
  console.log(`  Delivery URL: http://localhost:3002/${raw.slug}`);
}

main().catch((error) => {
  console.error('✗ create-tenant failed:', error);
  process.exitCode = 1;
});
