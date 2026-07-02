import { env } from './env.js';

/**
 * Minimal Directus REST client for operational scripts.
 * Authenticates once with admin credentials and reuses the access token.
 */
export class DirectusClient {
  private token: string | null = null;
  readonly baseUrl: string;

  constructor(baseUrl = env('DIRECTUS_URL', 'http://localhost:8055')) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  get accessToken(): string {
    if (!this.token) throw new Error('Not authenticated — call login() first');
    return this.token;
  }

  async login(): Promise<void> {
    const res = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: env('DIRECTUS_ADMIN_EMAIL'),
        password: env('DIRECTUS_ADMIN_PASSWORD'),
      }),
    });
    if (!res.ok) {
      throw new Error(`Directus login failed (${res.status}): ${await res.text()}`);
    }
    const body = (await res.json()) as { data: { access_token: string } };
    this.token = body.data.access_token;
  }

  async request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    if (!this.token) await this.login();
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.token}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Directus ${method} ${path} failed (${res.status}): ${await res.text()}`);
    }
    if (res.status === 204) return undefined as T;
    const json = (await res.json().catch(() => ({}))) as { data?: T };
    return (json.data ?? json) as T;
  }

  /** Find one record on a system endpoint (/roles, /policies, /flows, ...). */
  async findOneSystem<T = Record<string, unknown>>(
    endpoint: string,
    filter: Record<string, unknown>,
  ): Promise<T | null> {
    const params = new URLSearchParams({ filter: JSON.stringify(filter), limit: '1' });
    const items = await this.request<T[]>('GET', `${endpoint}?${params}`);
    return items[0] ?? null;
  }

  /** Find one item by filter; returns null when absent. */
  async findOne<T = Record<string, unknown>>(
    collection: string,
    filter: Record<string, unknown>,
  ): Promise<T | null> {
    const params = new URLSearchParams({
      filter: JSON.stringify(filter),
      limit: '1',
    });
    const items = await this.request<T[]>('GET', `/items/${collection}?${params}`);
    return items[0] ?? null;
  }

  /** Idempotent create: returns the existing item when the filter matches. */
  async upsert<T = Record<string, unknown>>(
    collection: string,
    filter: Record<string, unknown>,
    payload: Record<string, unknown>,
  ): Promise<T> {
    const existing = await this.findOne<T & { id: string }>(collection, filter);
    if (existing) {
      return this.request<T>('PATCH', `/items/${collection}/${existing.id}`, payload);
    }
    return this.request<T>('POST', `/items/${collection}`, payload);
  }
}
