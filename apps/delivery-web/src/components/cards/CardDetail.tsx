import type { CardDetailData } from '@/lib/shape';
import { FeatureBadge } from '@/components/graph/FeatureBadge';
import { RewardsChain } from '@/components/graph/RewardsChain';
import { EntityCard } from '@/components/graph/EntityCard';

export function CardDetail({ data }: { data: CardDetailData }) {
  const { card, network, family, rewards, redeemedVia, features, services, wallets } = data;

  return (
    <div className="mx-auto max-w-6xl px-4">
      {/* Card hero */}
      <section className="grid items-center gap-8 py-12 md:grid-cols-2">
        <div>
          {family && (
            <p className="text-sm font-semibold" style={{ color: 'var(--kg-color-accent)' }}>
              {family.name}
            </p>
          )}
          <h1 className="mt-1 text-4xl font-extrabold tracking-tight text-ink">{card.name}</h1>
          <p className="mt-4 text-lg text-ink-muted">{card.description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {features.map((feature) => (
              <FeatureBadge key={feature.id} feature={feature} />
            ))}
          </div>
        </div>
        <div
          aria-hidden
          className="h-56 rounded-2xl bg-gradient-to-br from-[var(--kg-color-primary)] to-[var(--kg-color-accent)] p-6 shadow-lg"
        >
          <p className="text-xl font-bold text-white">{card.name}</p>
          {network && (
            <p className="mt-28 text-right text-sm font-semibold text-white/80">{network.name}</p>
          )}
        </div>
      </section>

      {/* Reward earning */}
      {rewards.length > 0 && (
        <section className="py-8">
          <h2 className="mb-4 text-2xl font-bold text-ink">Rewards</h2>
          <RewardsChain earns={rewards} redeemedVia={redeemedVia} />
        </section>
      )}

      {/* Features */}
      {(features.length > 0 || services.length > 0) && (
        <section className="py-8">
          <h2 className="mb-4 text-2xl font-bold text-ink">Features &amp; services</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...features, ...services].map((entity) => (
              <EntityCard key={entity.id} entity={entity} />
            ))}
          </div>
        </section>
      )}

      {/* Digital wallet support */}
      {wallets.length > 0 && (
        <section className="py-8">
          <h2 className="mb-4 text-2xl font-bold text-ink">Digital wallets</h2>
          <div className="flex flex-wrap gap-3">
            {wallets.map((wallet) => (
              <span
                key={wallet.id}
                className="rounded-full border border-black/5 bg-white px-4 py-2 text-sm font-semibold text-ink"
              >
                {wallet.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Eligibility / Apply CTA */}
      <section id="apply" className="my-12 rounded-2xl bg-white p-8 text-center shadow-sm">
        <h2 className="text-2xl font-bold text-ink">Ready to apply?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-muted">
          Applying takes minutes. Approval is subject to credit review; terms and conditions
          apply.
        </p>
        <a
          href="#apply"
          className="mt-6 inline-block rounded-full px-8 py-3 font-semibold text-white"
          style={{ background: 'var(--kg-color-primary)' }}
        >
          Apply for {card.short}
        </a>
      </section>
    </div>
  );
}
