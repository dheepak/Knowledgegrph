import { cache } from 'react';
import type { Tenant } from '@kg-cms/graph-types';

const DIRECTUS_URL = process.env.DIRECTUS_URL ?? 'http://localhost:8055';
const DIRECTUS_STATIC_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

/** Chase Freedom ships as the built-in example tenant so the site renders
 *  even before Directus is reachable from the delivery app. */
const BUILTIN_TENANTS: Record<string, Tenant> = {
  'chase-freedom': {
    id: 'chase-freedom',
    slug: 'chase-freedom',
    name: 'Chase Freedom Cards',
    domain: null,
    status: 'active',
    config: {
      primaryColor: '#006DAE',
      accentColor: '#1D9E75',
      logoText: 'Chase Freedom',
      defaultTemplate: 'product-family-landing',
      rootEntityKey: 'chase-freedom',
      seoTitle: 'Chase Freedom Credit Cards — Cash Back with No Annual Fee',
      seoDescription:
        'Compare Chase Freedom Unlimited, Flex, and Rise — no annual fee cash back cards with Ultimate Rewards.',
      canonicalBaseUrl: 'http://localhost:3002/chase-freedom',
    },
  },
};

const TENANT_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

interface DirectusTenantRecord {
  id: string;
  slug: string;
  name: string;
  domain: string | null;
  status: string;
  config: Tenant['config'] | null;
}

async function fetchTenantFromDirectus(filter: Record<string, unknown>): Promise<Tenant | null> {
  if (!DIRECTUS_STATIC_TOKEN) return null;
  try {
    const params = new URLSearchParams({ filter: JSON.stringify(filter), limit: '1' });
    const res = await fetch(`${DIRECTUS_URL}/items/kg_tenants?${params}`, {
      headers: { authorization: `Bearer ${DIRECTUS_STATIC_TOKEN}` },
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data: DirectusTenantRecord[] };
    const record = body.data[0];
    if (!record || record.status !== 'active') return null;
    return {
      id: record.id,
      slug: record.slug,
      name: record.name,
      domain: record.domain,
      status: 'active',
      config: {
        primaryColor: '#006DAE',
        accentColor: '#1D9E75',
        defaultTemplate: 'product-family-landing',
        seoTitle: record.name,
        seoDescription: record.name,
        canonicalBaseUrl: '',
        ...(record.config ?? {}),
      },
    };
  } catch {
    return null;
  }
}

/** Generic branding for tenants seeded via CLI without extra delivery config —
 *  a new tenant works immediately with default styling (§13). */
function genericTenant(slug: string): Tenant {
  const name = slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  return {
    id: slug,
    slug,
    name,
    domain: null,
    status: 'active',
    config: {
      primaryColor: '#0F4C81',
      accentColor: '#1D9E75',
      logoText: name,
      defaultTemplate: 'product-family-landing',
      rootEntityKey: slug,
      seoTitle: name,
      seoDescription: `${name} — powered by the KG-CMS platform.`,
      canonicalBaseUrl: '',
    },
  };
}

/**
 * Tenant resolution (§4.4):
 *  1. custom-domain registry (Directus lookup by domain)
 *  2. path segment (/[tenant]/...)
 *  3. null → the route renders a 404
 */
export const resolveTenant = cache(
  async (domain: string | null, pathSegment: string): Promise<Tenant | null> => {
    if (domain) {
      const byDomain = await fetchTenantFromDirectus({ domain: { _eq: domain } });
      if (byDomain) return byDomain;
    }

    if (!TENANT_SLUG_PATTERN.test(pathSegment)) return null;

    const byPath = await fetchTenantFromDirectus({ slug: { _eq: pathSegment } });
    if (byPath) return byPath;

    if (BUILTIN_TENANTS[pathSegment]) return BUILTIN_TENANTS[pathSegment];

    // Unknown slug: only serve it if the graph has content for it.
    const hasContent = await tenantHasGraphContent(pathSegment);
    return hasContent ? genericTenant(pathSegment) : null;
  },
);

async function tenantHasGraphContent(slug: string): Promise<boolean> {
  const bridgeUrl =
    process.env.BRIDGE_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_BRIDGE_URL ??
    'http://localhost:3000';
  try {
    const res = await fetch(`${bridgeUrl}/api/${slug}/traverse/${slug}?depth=1`, {
      next: { revalidate: 300 },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const DEFAULT_TENANT = process.env.NEXT_PUBLIC_DEFAULT_TENANT ?? 'chase-freedom';
