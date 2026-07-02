import type { Entity } from '@kg-cms/graph-types';

/**
 * Visualises the rewards chain from the graph:
 * product line → EARNS → reward → REDEEMED_VIA → program.
 */
export function RewardsChain({
  earns,
  redeemedVia,
}: {
  earns: Entity[];
  redeemedVia?: Entity | null;
}) {
  if (earns.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {earns.map((reward) => (
        <div key={reward.id} className="flex items-center gap-3">
          <div className="rounded-[var(--kg-radius)] border border-black/5 bg-white px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Earns</p>
            <p className="font-bold" style={{ color: 'var(--kg-color-primary)' }}>
              {reward.name}
            </p>
            <p className="mt-1 max-w-xs text-xs text-ink-muted">{reward.description}</p>
          </div>
          {redeemedVia && (
            <>
              <span aria-hidden className="text-2xl text-ink-muted">
                →
              </span>
              <div className="rounded-[var(--kg-radius)] border border-black/5 bg-white px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Redeemed via
                </p>
                <p className="font-bold" style={{ color: 'var(--kg-color-accent)' }}>
                  {redeemedVia.name}
                </p>
                <p className="mt-1 max-w-xs text-xs text-ink-muted">{redeemedVia.description}</p>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
