import { notFound } from 'next/navigation';
import { resolveTenant } from '@/lib/tenant';
import { fetchCardGraph, fetchProductFamily, REVALIDATE_SECONDS } from '@/lib/graph-client';
import { findRedeemedVia } from '@/lib/shape';
import { productFamilyJsonLd } from '@/lib/jsonld';
import { CardGrid } from '@/components/cards/CardGrid';
import { FeatureBadge } from '@/components/graph/FeatureBadge';
import { RewardsChain } from '@/components/graph/RewardsChain';

export const revalidate = 60;

interface PageProps {
  params: Promise<{ tenant: string }>;
}

/** Product family landing (§9.2) — renders the product-family-landing template. */
export default async function TenantHomePage({ params }: PageProps) {
  const { tenant: slug } = await params;
  const tenant = await resolveTenant(null, slug);
  if (!tenant) notFound();

  const rootKey = tenant.config.rootEntityKey ?? tenant.slug;
  const [rendered, rootGraph] = await Promise.all([
    fetchProductFamily(tenant.slug, rootKey),
    fetchCardGraph(tenant.slug, rootKey),
  ]);

  if (!rendered) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink">Content is being assembled</h1>
        <p className="mt-3 text-ink-muted">
          The knowledge graph for <strong>{tenant.name}</strong> has no published product family
          yet. Seed the tenant and publish its entities in Directus, then refresh (pages
          revalidate every {REVALIDATE_SECONDS}s).
        </p>
      </div>
    );
  }

  const { productLine, products, rewards, features } = rendered.data;
  const redeemedVia = rootGraph ? findRedeemedVia(rootGraph) : null;
  const jsonLd = productFamilyJsonLd({
    productLine,
    products,
    canonicalUrl: tenant.config.canonicalBaseUrl || `/${tenant.slug}`,
  });

  return (
    <div className="mx-auto max-w-6xl px-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero */}
      <section className="py-16 text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          {productLine.name}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-muted">{productLine.description}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {features.map((feature) => (
            <FeatureBadge key={feature.id} feature={feature} />
          ))}
        </div>
      </section>

      {/* Card grid */}
      <section className="py-8">
        <h2 className="mb-6 text-2xl font-bold text-ink">Choose your card</h2>
        <CardGrid cards={products} tenantSlug={tenant.slug} />
      </section>

      {/* Rewards chain */}
      {rewards.length > 0 && (
        <section className="py-12">
          <h2 className="mb-6 text-2xl font-bold text-ink">Earn and redeem</h2>
          <RewardsChain earns={rewards} redeemedVia={redeemedVia} />
        </section>
      )}
    </div>
  );
}
