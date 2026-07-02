import { describe, expect, it, vi } from 'vitest';
import { GraphApiError, GraphClient } from './index.js';

function mockFetch(status: number, body: unknown) {
  return vi.fn(async () => {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof globalThis.fetch;
}

describe('GraphClient', () => {
  it('builds traverse URLs with tenant, entity, and query params', async () => {
    const fetchImpl = mockFetch(200, { root: {}, nodes: [], edges: [] });
    const client = new GraphClient({
      baseUrl: 'http://bridge:3000/',
      tenantId: 'chase-freedom',
      fetch: fetchImpl,
    });
    await client.traverse('freedom-unlimited', { depth: 2, rel: 'EARNS' });
    const [url] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [string];
    expect(url).toBe(
      'http://bridge:3000/api/chase-freedom/traverse/freedom-unlimited?depth=2&rel=EARNS',
    );
  });

  it('sends bearer token when configured', async () => {
    const fetchImpl = mockFetch(200, { entity: null, matchedTerm: 'cfu' });
    const client = new GraphClient({
      baseUrl: 'http://bridge:3000',
      tenantId: 'chase-freedom',
      token: 'jwt-token',
      fetch: fetchImpl,
    });
    await client.resolveSynonym('CFU');
    const [, init] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer jwt-token');
  });

  it('POSTs extract requests as JSON', async () => {
    const fetchImpl = mockFetch(200, {
      proposedEntities: [],
      proposedRelationships: [],
      existingMatches: [],
    });
    const client = new GraphClient({
      baseUrl: 'http://bridge:3000',
      tenantId: 'chase-freedom',
      fetch: fetchImpl,
    });
    await client.extract({ text: 'Sapphire Preferred earns 3x on dining.' });
    const [url, init] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('http://bridge:3000/api/chase-freedom/extract');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string).text).toContain('Sapphire');
  });

  it('throws GraphApiError on non-2xx responses', async () => {
    const fetchImpl = mockFetch(404, { error: 'not found' });
    const client = new GraphClient({
      baseUrl: 'http://bridge:3000',
      tenantId: 'chase-freedom',
      fetch: fetchImpl,
    });
    await expect(client.gaps()).rejects.toBeInstanceOf(GraphApiError);
  });
});
