import type { Entity } from '@kg-cms/graph-types';

/** Generic renderer for any graph entity — used for services, programs, concepts. */
export function EntityCard({ entity }: { entity: Entity }) {
  return (
    <article className="rounded-[var(--kg-radius)] border border-black/5 bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {entity.type.replaceAll('_', ' ')}
      </p>
      <h3 className="mt-1 font-bold text-ink">{entity.name}</h3>
      <p className="mt-2 text-sm text-ink-muted">{entity.description}</p>
    </article>
  );
}
