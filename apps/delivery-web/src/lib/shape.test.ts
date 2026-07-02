import { describe, expect, it } from 'vitest';
import type { Entity, TraverseResponse } from '@kg-cms/graph-types';
import { findRedeemedVia, shapeCardDetail } from './shape';

function entity(id: string, entityKey: string, type: Entity['type'], name = entityKey): Entity {
  return {
    id,
    tenantId: 'chase-freedom',
    entityKey,
    name,
    short: name,
    type,
    description: `${name} description`,
    status: 'published',
    version: 1,
  };
}

const card = entity('c1', 'freedom-unlimited', 'PRODUCT', 'Freedom Unlimited');
const family = entity('f1', 'chase-freedom', 'PRODUCT_LINE', 'Chase Freedom');
const visa = entity('n1', 'visa', 'ORG', 'Visa');
const cashback = entity('r1', 'cash-back-rewards', 'CONCEPT', 'Cash Back Rewards');
const ur = entity('p1', 'ultimate-rewards', 'PROGRAM', 'Ultimate Rewards');
const noFee = entity('ft1', 'no-annual-fee', 'FEATURE', 'No Annual Fee');
const wallet = entity('w1', 'digital-wallet', 'CONCEPT', 'Digital Wallet');
const applePay = entity('w2', 'apple-pay', 'SERVICE', 'Apple Pay');

const cardTraverse: TraverseResponse = {
  root: card,
  nodes: [family, visa, cashback, noFee, wallet, applePay],
  edges: [
    { source: 'c1', target: 'n1', type: 'ISSUED_ON' },
    { source: 'f1', target: 'c1', type: 'INCLUDES' },
    { source: 'f1', target: 'r1', type: 'EARNS' },
    { source: 'r1', target: 'p1', type: 'REDEEMED_VIA' },
    { source: 'f1', target: 'ft1', type: 'HAS_FEATURE' },
    { source: 'w1', target: 'w2', type: 'INCLUDES' },
  ],
};

describe('shapeCardDetail', () => {
  it('extracts network, family, rewards, and features from edges', () => {
    const shaped = shapeCardDetail(cardTraverse);
    expect(shaped.network?.name).toBe('Visa');
    expect(shaped.family?.entityKey).toBe('chase-freedom');
    expect(shaped.rewards.map((r) => r.entityKey)).toEqual(['cash-back-rewards']);
    expect(shaped.features.map((f) => f.entityKey)).toEqual(['no-annual-fee']);
  });

  it('surfaces digital wallet members when present in the traversal', () => {
    const shaped = shapeCardDetail(cardTraverse);
    expect(shaped.wallets.map((w) => w.entityKey)).toEqual(['apple-pay']);
  });

  it('handles minimal graphs without optional relationships', () => {
    const shaped = shapeCardDetail({ root: card, nodes: [], edges: [] });
    expect(shaped.network).toBeNull();
    expect(shaped.family).toBeNull();
    expect(shaped.rewards).toEqual([]);
    expect(shaped.wallets).toEqual([]);
  });
});

describe('findRedeemedVia', () => {
  it('walks family → EARNS → REDEEMED_VIA to the program', () => {
    const familyTraverse: TraverseResponse = {
      root: family,
      nodes: [cashback, ur],
      edges: [
        { source: 'f1', target: 'r1', type: 'EARNS' },
        { source: 'r1', target: 'p1', type: 'REDEEMED_VIA' },
      ],
    };
    expect(findRedeemedVia(familyTraverse)?.entityKey).toBe('ultimate-rewards');
  });

  it('returns null when there is no rewards chain', () => {
    expect(findRedeemedVia({ root: family, nodes: [], edges: [] })).toBeNull();
  });
});
