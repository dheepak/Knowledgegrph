import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { resolveTenant } from '@/lib/tenant';
import { fetchComparison } from '@/lib/graph-client';
import { CardComparison } from '@/components/cards/CardComparison';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Compare cards',
};

interface PageProps {
  params: Promise<{ tenant: string }>;
}

/** Comparison tool (§9.4) — feature matrix of all PRODUCT entities. */
export default async function ComparePage({ params }: PageProps) {
  const { tenant: slug } = await params;
  const tenant = await resolveTenant(null, slug);
  if (!tenant) notFound();

  const rootKey = tenant.config.rootEntityKey ?? tenant.slug;
  const rendered = await fetchComparison(tenant.slug, rootKey);

  if (!rendered) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink">Nothing to compare yet</h1>
        <p className="mt-3 text-ink-muted">
          Publish products in the knowledge graph to enable the comparison tool.
        </p>
      </div>
    );
  }

  const { productLine, cards, sharedFeatures } = rendered.data;

  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="py-12">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">
          Compare {productLine.name} cards
        </h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Side-by-side view assembled live from the knowledge graph — networks, rewards, and
          shared features stay in sync with the canonical entities.
        </p>
      </section>
      <CardComparison columns={cards} sharedFeatures={sharedFeatures} tenantSlug={tenant.slug} />
    </div>
  );
}
