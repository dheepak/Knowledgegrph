import type { Entity } from '@kg-cms/graph-types';
import { CardHero } from './CardHero';

export function CardGrid({ cards, tenantSlug }: { cards: Entity[]; tenantSlug: string }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <CardHero key={card.id} card={card} tenantSlug={tenantSlug} />
      ))}
    </div>
  );
}
