import { GraphClient } from '@kg-cms/graph-client';
import type { Entity, RenderResponse, TraverseResponse } from '@kg-cms/graph-types';

const BRIDGE_URL =
  process.env.BRIDGE_INTERNAL_URL ?? process.env.NEXT_PUBLIC_BRIDGE_URL ?? 'http://localhost:3000';

/** ISR base interval (§9.5): every page revalidates at most every 60 s. */
export const REVALIDATE_SECONDS = 60;

export function graphClientFor(tenantSlug: string): GraphClient {
  return new GraphClient({
    baseUrl: BRIDGE_URL,
    tenantId: tenantSlug,
    token: process.env.BRIDGE_SERVICE_TOKEN,
    next: { revalidate: REVALIDATE_SECONDS, tags: [`tenant:${tenantSlug}`] },
  });
}

export interface ProductFamilyData {
  productLine: Entity;
  products: Entity[];
  rewards: Entity[];
  features: Entity[];
}

export interface CardComparisonData {
  productLine: Entity;
  cards: { card: Entity; network: Entity | null }[];
  sharedFeatures: Entity[];
}

export async function fetchProductFamily(
  tenantSlug: string,
  rootEntityKey: string,
): Promise<RenderResponse<ProductFamilyData> | null> {
  try {
    return await graphClientFor(tenantSlug).render<ProductFamilyData>(
      'product-family-landing',
      rootEntityKey,
    );
  } catch {
    return null;
  }
}

export async function fetchComparison(
  tenantSlug: string,
  rootEntityKey: string,
): Promise<RenderResponse<CardComparisonData> | null> {
  try {
    return await graphClientFor(tenantSlug).render<CardComparisonData>(
      'card-comparison',
      rootEntityKey,
    );
  } catch {
    return null;
  }
}

export async function fetchCardGraph(
  tenantSlug: string,
  entityKey: string,
): Promise<TraverseResponse | null> {
  try {
    return await graphClientFor(tenantSlug).traverse(entityKey, { depth: 2 });
  } catch {
    return null;
  }
}
