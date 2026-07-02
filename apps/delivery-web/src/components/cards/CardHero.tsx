import Link from 'next/link';
import type { Entity } from '@kg-cms/graph-types';

/** One card in the product-family grid: name, description, network, CTA. */
export function CardHero({
  card,
  tenantSlug,
  network,
}: {
  card: Entity;
  tenantSlug: string;
  network?: Entity | null;
}) {
  return (
    <article className="flex flex-col rounded-[var(--kg-radius)] border border-black/5 bg-white p-6 shadow-sm transition hover:shadow-md">
      <div
        aria-hidden
        className="mb-4 h-36 rounded-lg bg-gradient-to-br from-[var(--kg-color-primary)] to-[var(--kg-color-accent)] p-4"
      >
        <p className="font-bold text-white">{card.short}</p>
        {network && <p className="mt-16 text-right text-xs font-semibold text-white/80">{network.name}</p>}
      </div>
      <h3 className="text-lg font-bold text-ink">{card.name}</h3>
      <p className="mt-2 flex-1 text-sm text-ink-muted">{card.description}</p>
      <Link
        href={`/${tenantSlug}/${card.entityKey}`}
        className="mt-4 inline-block rounded-full px-5 py-2.5 text-center text-sm font-semibold text-white"
        style={{ background: 'var(--kg-color-primary)' }}
      >
        Learn more
      </Link>
    </article>
  );
}
