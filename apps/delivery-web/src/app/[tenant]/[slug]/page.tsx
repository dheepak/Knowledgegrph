import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { resolveTenant } from '@/lib/tenant';
import { fetchCardGraph } from '@/lib/graph-client';
import { shapeCardDetail } from '@/lib/shape';
import { creditCardJsonLd } from '@/lib/jsonld';
import { CardDetail } from '@/components/cards/CardDetail';

export const revalidate = 60;

interface PageProps {
  params: Promise<{ tenant: string; slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tenant: tenantSlug, slug } = await params;
  const traverse = await fetchCardGraph(tenantSlug, slug);
  if (!traverse) return {};
  return {
    title: traverse.root.name,
    description: traverse.root.description,
  };
}

/** Card detail page (§9.3) — slug is the entityKey of a PRODUCT entity. */
export default async function CardDetailPage({ params }: PageProps) {
  const { tenant: tenantSlug, slug } = await params;
  const tenant = await resolveTenant(null, tenantSlug);
  if (!tenant) notFound();

  const traverse = await fetchCardGraph(tenant.slug, slug);
  if (!traverse) notFound();

  const shaped = shapeCardDetail(traverse);
  const canonicalBase = tenant.config.canonicalBaseUrl || `/${tenant.slug}`;
  const jsonLd = creditCardJsonLd({
    card: shaped.card,
    network: shaped.network,
    family: shaped.family,
    features: shaped.features,
    canonicalUrl: `${canonicalBase}/${shaped.card.entityKey}`,
    providerName: tenant.name,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CardDetail data={shaped} />
    </>
  );
}
