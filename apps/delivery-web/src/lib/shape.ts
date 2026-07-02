import type { Entity, TraverseResponse } from '@kg-cms/graph-types';

/**
 * Shape a raw traversal response into page-ready slices by walking edges.
 * Pure and unit-tested — all page data shaping lives here.
 */
export interface GraphIndex {
  byId: Map<string, Entity>;
  outbound: (id: string, relType: string) => Entity[];
  inbound: (id: string, relType: string) => Entity[];
}

export function indexTraverse(traverse: TraverseResponse): GraphIndex {
  const byId = new Map<string, Entity>();
  byId.set(traverse.root.id, traverse.root);
  for (const node of traverse.nodes) byId.set(node.id, node);

  return {
    byId,
    outbound: (id, relType) =>
      traverse.edges
        .filter((e) => e.source === id && e.type === relType)
        .map((e) => byId.get(e.target))
        .filter((n): n is Entity => Boolean(n)),
    inbound: (id, relType) =>
      traverse.edges
        .filter((e) => e.target === id && e.type === relType)
        .map((e) => byId.get(e.source))
        .filter((n): n is Entity => Boolean(n)),
  };
}

export interface CardDetailData {
  card: Entity;
  network: Entity | null;
  family: Entity | null;
  rewards: Entity[];
  redeemedVia: Entity | null;
  features: Entity[];
  services: Entity[];
  wallets: Entity[];
}

/** Card detail (§9.3): shape a depth-2 traversal rooted at a PRODUCT entity. */
export function shapeCardDetail(traverse: TraverseResponse): CardDetailData {
  const graph = indexTraverse(traverse);
  const card = traverse.root;

  const network = graph.outbound(card.id, 'ISSUED_ON')[0] ?? null;
  const family = graph.inbound(card.id, 'INCLUDES')[0] ?? null;

  const rewards = family ? graph.outbound(family.id, 'EARNS') : [];
  const redeemedVia = rewards[0] ? (graph.outbound(rewards[0].id, 'REDEEMED_VIA')[0] ?? null) : null;
  const features = family ? graph.outbound(family.id, 'HAS_FEATURE') : [];
  const services = family ? graph.outbound(family.id, 'OFFERS') : [];

  // Digital wallet support: SUPPORTS → Digital Wallet → INCLUDES Apple/Google Pay.
  const wallet = traverse.nodes.find((n) => n.entityKey === 'digital-wallet');
  const wallets = wallet ? graph.outbound(wallet.id, 'INCLUDES') : [];

  return { card, network, family, rewards, redeemedVia, features, services, wallets };
}

/** Landing rewards chain: family –EARNS→ reward –REDEEMED_VIA→ program. */
export function findRedeemedVia(traverse: TraverseResponse): Entity | null {
  const graph = indexTraverse(traverse);
  const rewards = graph.outbound(traverse.root.id, 'EARNS');
  for (const reward of rewards) {
    const program = graph.outbound(reward.id, 'REDEEMED_VIA')[0];
    if (program) return program;
  }
  return null;
}
