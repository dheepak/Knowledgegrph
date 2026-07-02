import { describe, expect, it } from 'vitest';
import { assertRelType, buildTraversalQuery, QUERIES, typeLabel } from './queries.js';

describe('QUERIES', () => {
  it('every static Cypher query is tenant-scoped', () => {
    for (const [name, query] of Object.entries(QUERIES)) {
      if (typeof query !== 'string') continue;
      expect(query, `query "${name}" must reference $tenantId`).toContain('$tenantId');
    }
  });

  it('upsertRelationship validates the relationship type', () => {
    expect(() => QUERIES.upsertRelationship('EARNS')).not.toThrow();
    expect(() => QUERIES.upsertRelationship('DROP_ALL')).toThrow(/Invalid relationship type/);
    expect(QUERIES.upsertRelationship('EARNS')).toContain('$tenantId');
  });
});

describe('buildTraversalQuery', () => {
  it('interpolates a validated depth', () => {
    expect(buildTraversalQuery(3)).toContain('*1..3');
  });

  it('rejects out-of-range or non-integer depth', () => {
    expect(() => buildTraversalQuery(0)).toThrow();
    expect(() => buildTraversalQuery(7)).toThrow();
    expect(() => buildTraversalQuery(2.5)).toThrow();
  });

  it('rejects unknown relationship filters (injection guard)', () => {
    expect(() => buildTraversalQuery(2, 'EARNS')).not.toThrow();
    expect(() => buildTraversalQuery(2, 'X]->() MATCH (n) DETACH DELETE n //')).toThrow();
  });

  it('excludes synonym edges from traversal', () => {
    expect(buildTraversalQuery(2)).toContain("type(r) <> 'HAS_SYNONYM'");
  });
});

describe('assertRelType / typeLabel', () => {
  it('accepts all whitelisted relationship types', () => {
    expect(() => assertRelType('REDEEMED_VIA')).not.toThrow();
  });

  it('maps entity types to Neo4j sub-labels', () => {
    expect(typeLabel('PRODUCT_LINE')).toBe('ProductLine');
    expect(typeLabel('ORG')).toBe('Org');
    expect(() => typeLabel('bad label')).toThrow();
  });
});
