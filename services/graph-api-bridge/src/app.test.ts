import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';

interface FakeRecord {
  keys: string[];
  get(key: string): unknown;
}

function record(data: Record<string, unknown>): FakeRecord {
  return { keys: Object.keys(data), get: (key: string) => data[key] };
}

/** Query responders matched by regex against the Cypher text. */
let responders: { match: RegExp; records: FakeRecord[] }[] = [];

function respond(match: RegExp, ...records: FakeRecord[]): void {
  responders.push({ match, records });
}

const fakeTx = {
  run: async (query: string, _params: Record<string, unknown>) => {
    const responder = responders.find((r) => r.match.test(query));
    return { records: responder ? responder.records : [] };
  },
};

vi.mock('./neo4j/client.js', () => ({
  executeRead: async (work: (tx: typeof fakeTx) => Promise<unknown>) => work(fakeTx),
  executeWrite: async (work: (tx: typeof fakeTx) => Promise<unknown>) => work(fakeTx),
  toPlain: (v: unknown) => v,
  toEntity: (v: unknown) => v,
  recordValue: (r: FakeRecord, key: string) => r.get(key),
  getDriver: () => ({}),
  closeDriver: async () => undefined,
}));

vi.mock('./cache/redis.js', () => ({
  withCache: async (
    _tenant: string,
    _type: string,
    _key: string,
    _ttl: number,
    loader: () => Promise<unknown>,
  ) => loader(),
  invalidateTenantCache: async () => undefined,
  cacheKey: (t: string, k: string, v: string) => `${t}:${k}:${v}`,
  getRedis: () => ({}),
  closeRedis: async () => undefined,
}));

const { buildApp } = await import('./app.js');

const ENTITY = {
  id: 'uuid-1',
  tenantId: 'chase-freedom',
  entityKey: 'chase-freedom',
  name: 'Chase Freedom',
  short: 'Freedom',
  type: 'PRODUCT_LINE',
  description: 'No-annual-fee cash back family.',
  status: 'published',
  version: 1,
};

function tenantExists(): void {
  respond(/count\(e\) > 0/, record({ present: true }));
}

describe('graph-api-bridge routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    responders = [];
    app = await buildApp();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
  });

  it('GET /health responds ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('ok');
  });

  it('GET /api/:tenant/traverse/:entityId returns root, nodes, edges', async () => {
    tenantExists();
    respond(
      /OPTIONAL MATCH path/,
      record({
        root: ENTITY,
        nodes: [{ ...ENTITY, id: 'uuid-2', entityKey: 'freedom-unlimited' }],
        edges: [
          { source: 'uuid-1', target: 'uuid-2', type: 'INCLUDES', properties: {} },
          { source: 'uuid-1', target: 'uuid-2', type: 'INCLUDES', properties: {} }, // dupe
        ],
      }),
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/chase-freedom/traverse/chase-freedom?depth=2',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.root.entityKey).toBe('chase-freedom');
    expect(body.nodes).toHaveLength(1);
    expect(body.edges).toHaveLength(1); // deduped
  });

  it('rejects invalid depth and rel filters', async () => {
    tenantExists();
    const badDepth = await app.inject({
      method: 'GET',
      url: '/api/chase-freedom/traverse/x?depth=9',
    });
    expect(badDepth.statusCode).toBe(400);

    const badRel = await app.inject({
      method: 'GET',
      url: '/api/chase-freedom/traverse/x?rel=EVIL',
    });
    expect(badRel.statusCode).toBe(400);
  });

  it('404s for an unknown tenant', async () => {
    respond(/count\(e\) > 0/, record({ present: false }));
    const res = await app.inject({ method: 'GET', url: '/api/nobody/traverse/x' });
    expect(res.statusCode).toBe(404);
  });

  it('GET /api/:tenant/traverse/path returns the shortest path', async () => {
    tenantExists();
    respond(
      /shortestPath/,
      record({ pathNodes: [ENTITY, { ...ENTITY, id: 'uuid-9' }], relTypes: ['EARNS'] }),
    );
    const res = await app.inject({
      method: 'GET',
      url: '/api/chase-freedom/traverse/path?from=a&to=b',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().relationships).toEqual(['EARNS']);
  });

  it('GET /api/:tenant/synonyms/resolve resolves via synonym node', async () => {
    tenantExists();
    respond(
      /HAS_SYNONYM.*normalizedTerm|normalizedTerm.*HAS_SYNONYM/s,
      record({ e: { ...ENTITY, name: 'Freedom Unlimited' }, matchedTerm: 'CFU' }),
    );
    const res = await app.inject({
      method: 'GET',
      url: '/api/chase-freedom/synonyms/resolve?term=CFU',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().entity.name).toBe('Freedom Unlimited');
    expect(res.json().matchedTerm).toBe('CFU');
  });

  it('GET /api/:tenant/render/:templateSlug renders builtin template data', async () => {
    tenantExists();
    respond(/RETURN e\.id AS id/, record({ id: 'uuid-1' }));
    respond(
      /INCLUDES.*productLine|productLine/s,
      record({
        productLine: ENTITY,
        products: [{ ...ENTITY, id: 'uuid-2' }],
        rewards: [],
        features: [],
      }),
    );
    const res = await app.inject({
      method: 'GET',
      url: '/api/chase-freedom/render/product-family-landing?rootEntityId=chase-freedom',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.template.slug).toBe('product-family-landing');
    expect(body.data.productLine.name).toBe('Chase Freedom');
  });

  it('GET /api/:tenant/gaps aggregates the four gap reports', async () => {
    tenantExists();
    respond(/NOT \(e\)-\[\{ tenantId/, record({ entities: [ENTITY] }));
    respond(/trim\(e\.description\)/, record({ entities: [] }));
    respond(/synonymCount < 2/, record({ entities: [] }));
    respond(/P90D/, record({ entities: [] }));

    const res = await app.inject({ method: 'GET', url: '/api/chase-freedom/gaps' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.orphanNodes).toHaveLength(1);
    expect(body.emptyDescriptions).toEqual([]);
  });

  it('POST /api/:tenant/extract merges AI output with existing synonym matches', async () => {
    tenantExists();
    respond(/collect\(\{ id: e\.id, entityKey/, record({ entities: [] }));
    respond(/collect\(\{ term: s\.term/, record({ terms: [{ term: 'CFU', entityId: 'uuid-2' }] }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          new_entities: [
            {
              entityKey: 'sapphire_preferred',
              name: 'Sapphire Preferred',
              short: 'Sapphire',
              type: 'PRODUCT',
              description: 'Travel rewards card.',
            },
          ],
          new_relationships: [],
        }),
      ),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/chase-freedom/extract',
      payload: { text: 'The CFU card and Sapphire Preferred earn rewards.' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.proposedEntities[0].entityKey).toBe('sapphire_preferred');
    expect(body.existingMatches).toEqual([{ term: 'CFU', entityId: 'uuid-2' }]);
  });

  it('POST /internal/sync upserts an inline entity payload', async () => {
    respond(/MERGE \(e:Entity/, record({ e: ENTITY }));
    const res = await app.inject({
      method: 'POST',
      url: '/internal/sync',
      payload: {
        tenantId: 'chase-freedom',
        entityId: 'uuid-1',
        action: 'upsert',
        entity: {
          id: 'uuid-1',
          entity_key: 'chase-freedom',
          name: 'Chase Freedom',
          type: 'PRODUCT_LINE',
          status: 'published',
        },
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ ok: true, action: 'upsert', entityId: 'uuid-1' });
  });

  it('POST /internal/sync validates its body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/internal/sync',
      payload: { tenantId: 'x' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST /internal/invalidate calls the delivery revalidation endpoint', async () => {
    const fetchMock = vi.fn(async () => Response.json({ revalidated: true }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await app.inject({
      method: 'POST',
      url: '/internal/invalidate',
      payload: { tenantId: 'chase-freedom', paths: ['/chase-freedom'] },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().revalidated).toEqual(['/chase-freedom']);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('POST /webhook/directus applies an inline entity publish event', async () => {
    respond(/MERGE \(e:Entity/, record({ e: ENTITY }));
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ revalidated: true })));

    const res = await app.inject({
      method: 'POST',
      url: '/webhook/directus',
      payload: {
        event: 'kg_entities.items.update',
        collection: 'kg_entities',
        keys: ['uuid-1'],
        payload: {
          tenant_id: 'chase-freedom',
          entity_key: 'chase-freedom',
          name: 'Chase Freedom',
          type: 'PRODUCT_LINE',
          status: 'published',
        },
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().results[0]).toMatchObject({ entityId: 'uuid-1', handled: 'inline' });
  });

  it('POST /webhook/directus rejects non-KG collections', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/webhook/directus',
      payload: { collection: 'directus_users', keys: ['1'], payload: {} },
    });
    expect(res.statusCode).toBe(400);
  });
});
