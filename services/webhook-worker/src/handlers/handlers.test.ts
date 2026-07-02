import { describe, expect, it, vi } from 'vitest';
import { handleEntitySync } from './entitySync.js';
import { handleCdnInvalidation } from './cdnInvalidation.js';

const event = {
  tenantId: 'chase-freedom',
  collection: 'kg_entities',
  action: 'upsert' as const,
  entityId: 'uuid-1',
  occurredAt: new Date().toISOString(),
};

describe('handleEntitySync', () => {
  it('POSTs the event to the bridge /internal/sync endpoint', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ ok: true, action: 'upsert', entityId: 'uuid-1' }),
    );
    const result = await handleEntitySync(event, fetchMock as unknown as typeof fetch);
    expect(result.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/internal/sync');
    expect(JSON.parse(init.body as string)).toMatchObject({
      tenantId: 'chase-freedom',
      entityId: 'uuid-1',
      action: 'upsert',
    });
  });

  it('throws on bridge failure so the message is nacked and redelivered', async () => {
    const fetchMock = vi.fn(async () => new Response('boom', { status: 500 }));
    await expect(
      handleEntitySync(event, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow(/internal\/sync failed/);
  });
});

describe('handleCdnInvalidation', () => {
  it('revalidates each path with the shared secret header', async () => {
    const fetchMock = vi.fn(async () => Response.json({ revalidated: true }));
    const revalidated = await handleCdnInvalidation(
      { tenantId: 'chase-freedom', paths: ['/chase-freedom', '/chase-freedom/freedom-flex'] },
      fetchMock as unknown as typeof fetch,
    );
    expect(revalidated).toHaveLength(2);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-revalidate-secret']).toBeDefined();
  });

  it('skips failed paths without throwing', async () => {
    const fetchMock = vi.fn(async () => new Response('nope', { status: 401 }));
    const revalidated = await handleCdnInvalidation(
      { tenantId: 'chase-freedom', paths: ['/chase-freedom'] },
      fetchMock as unknown as typeof fetch,
    );
    expect(revalidated).toEqual([]);
  });
});
