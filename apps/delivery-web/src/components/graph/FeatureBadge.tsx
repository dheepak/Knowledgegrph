import type { Entity } from '@kg-cms/graph-types';

export function FeatureBadge({ feature }: { feature: Entity }) {
  return (
    <span
      title={feature.description}
      className="inline-flex items-center gap-1.5 rounded-full border border-black/5 bg-white px-3 py-1 text-xs font-semibold text-ink"
    >
      <span
        aria-hidden
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: 'var(--kg-color-accent)' }}
      />
      {feature.name}
    </span>
  );
}
