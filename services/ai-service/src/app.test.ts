import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';

const completeJsonMock = vi.fn();

vi.mock('./claude.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('./claude.js')>();
  return { ...original, completeJson: completeJsonMock };
});

const { buildApp } = await import('./app.js');
const { extractJson } = await import('./claude.js');

describe('extractJson', () => {
  it('parses bare JSON', () => {
    expect(JSON.parse(extractJson('{"a": 1}'))).toEqual({ a: 1 });
  });

  it('strips markdown fences', () => {
    expect(JSON.parse(extractJson('```json\n{"a": 1}\n```'))).toEqual({ a: 1 });
  });

  it('ignores pre/post-amble around the JSON object', () => {
    const raw = 'Here is the result:\n{"synonyms": ["CFU"]}\nHope that helps!';
    expect(JSON.parse(extractJson(raw))).toEqual({ synonyms: ['CFU'] });
  });

  it('handles braces inside string values', () => {
    const raw = '{"description": "uses { and } inside"} trailing';
    expect(JSON.parse(extractJson(raw))).toEqual({ description: 'uses { and } inside' });
  });

  it('throws when no JSON is present', () => {
    expect(() => extractJson('no json here')).toThrow();
  });
});

describe('ai-service routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    completeJsonMock.mockReset();
    app = await buildApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /health responds ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.json()).toMatchObject({ status: 'ok' });
  });

  it('POST /extract returns proposed entities and relationships', async () => {
    completeJsonMock.mockResolvedValue({
      new_entities: [
        {
          entityKey: 'sapphire_preferred',
          name: 'Sapphire Preferred',
          short: 'Sapphire',
          type: 'PRODUCT',
          description: 'Travel rewards credit card.',
        },
      ],
      new_relationships: [
        { sourceKey: 'sapphire_preferred', targetKey: 'dining', relType: 'EARNS' },
      ],
    });

    const res = await app.inject({
      method: 'POST',
      url: '/extract',
      payload: {
        tenantId: 'chase-freedom',
        text: 'The Sapphire Preferred card earns 3x on dining and travel.',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().new_entities[0].entityKey).toBe('sapphire_preferred');
    // The prompt must embed the analyzed text.
    const [prompt] = completeJsonMock.mock.calls[0] as [string];
    expect(prompt).toContain('Sapphire Preferred card earns 3x');
  });

  it('POST /extract validates the body', async () => {
    const res = await app.inject({ method: 'POST', url: '/extract', payload: { text: '' } });
    expect(res.statusCode).toBe(400);
  });

  it('POST /synonyms returns suggestions', async () => {
    completeJsonMock.mockResolvedValue({ synonyms: ['CFU', 'Freedom 1.5%'] });
    const res = await app.inject({
      method: 'POST',
      url: '/synonyms',
      payload: { entityName: 'Chase Freedom Unlimited', entityType: 'PRODUCT' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().synonyms).toContain('CFU');
  });

  it('POST /compliance flags issues', async () => {
    completeJsonMock.mockResolvedValue({
      passed: false,
      flags: [
        { rule: 'No superlatives', severity: 'error', suggestion: 'Remove "best card ever"' },
      ],
    });
    const res = await app.inject({
      method: 'POST',
      url: '/compliance',
      payload: { description: 'The best card ever!', entityType: 'PRODUCT' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().passed).toBe(false);
    expect(res.json().flags).toHaveLength(1);
  });

  it('POST /generate returns a description', async () => {
    completeJsonMock.mockResolvedValue({ description: 'A flat-rate cash back card.' });
    const res = await app.inject({
      method: 'POST',
      url: '/generate',
      payload: { entityName: 'Freedom Unlimited', entityType: 'PRODUCT' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().description).toContain('cash back');
  });

  it('maps exhausted Claude retries to a 502', async () => {
    completeJsonMock.mockRejectedValue(new Error('rate limited'));
    const res = await app.inject({
      method: 'POST',
      url: '/generate',
      payload: { entityName: 'X', entityType: 'PRODUCT' },
    });
    expect(res.statusCode).toBe(502);
  });
});
