import Link from 'next/link';
import type { Entity } from '@kg-cms/graph-types';

export interface ComparisonColumn {
  card: Entity;
  network: Entity | null;
}

/** Feature-matrix table: products as columns, attributes/features as rows (§9.4). */
export function CardComparison({
  columns,
  sharedFeatures,
  tenantSlug,
}: {
  columns: ComparisonColumn[];
  sharedFeatures: Entity[];
  tenantSlug: string;
}) {
  return (
    <div className="overflow-x-auto rounded-[var(--kg-radius)] border border-black/5 bg-white">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-black/10 text-left">
            <th className="p-4 font-semibold text-ink-muted">Compare</th>
            {columns.map(({ card }) => (
              <th key={card.id} className="p-4">
                <Link
                  href={`/${tenantSlug}/${card.entityKey}`}
                  className="font-bold"
                  style={{ color: 'var(--kg-color-primary)' }}
                >
                  {card.name}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-black/5">
            <td className="p-4 font-semibold text-ink-muted">Network</td>
            {columns.map(({ card, network }) => (
              <td key={card.id} className="p-4">
                {network?.name ?? '—'}
              </td>
            ))}
          </tr>
          <tr className="border-b border-black/5">
            <td className="p-4 font-semibold text-ink-muted">Rewards</td>
            {columns.map(({ card }) => (
              <td key={card.id} className="p-4 text-ink-muted">
                {card.description}
              </td>
            ))}
          </tr>
          <tr className="border-b border-black/5">
            <td className="p-4 font-semibold text-ink-muted">Annual fee</td>
            {columns.map(({ card }) => (
              <td key={card.id} className="p-4 font-semibold" style={{ color: 'var(--kg-color-accent)' }}>
                {sharedFeatures.some((f) => f.entityKey === 'no-annual-fee') ? '$0' : 'See terms'}
              </td>
            ))}
          </tr>
          {sharedFeatures.map((feature) => (
            <tr key={feature.id} className="border-b border-black/5 last:border-0">
              <td className="p-4 font-semibold text-ink-muted">{feature.name}</td>
              {columns.map(({ card }) => (
                <td key={card.id} className="p-4" aria-label={`${card.name}: ${feature.name}`}>
                  <span style={{ color: 'var(--kg-color-accent)' }}>✓</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
