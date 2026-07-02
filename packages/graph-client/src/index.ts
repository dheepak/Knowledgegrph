import type {
  ExtractRequest,
  ExtractResponse,
  GapsResponse,
  PathResponse,
  RenderResponse,
  SynonymResolveResponse,
  TraverseQuery,
  TraverseResponse,
} from '@kg-cms/graph-types';

export interface GraphClientOptions {
  /** Base URL of the Graph API Bridge, e.g. http://localhost:3000 */
  baseUrl: string;
  /** Tenant slug or id used in all request paths */
  tenantId: string;
  /** Bearer token (Directus or service-account JWT) */
  token?: string;
  /** Custom fetch implementation (defaults to globalThis.fetch) */
  fetch?: typeof globalThis.fetch;
  /** Next.js fetch cache options passed through when running server-side */
  next?: { revalidate?: number; tags?: string[] };
}

export class GraphApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly url: string,
    message: string,
  ) {
    super(message);
    this.name = 'GraphApiError';
  }
}

/**
 * Isomorphic client for the Graph API Bridge. Works in Node 22, the browser,
 * and Next.js server components (pass `next` options for ISR-aware fetches).
 */
export class GraphClient {
  private readonly baseUrl: string;
  private readonly tenantId: string;
  private readonly token?: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly nextOptions?: { revalidate?: number; tags?: string[] };

  constructor(options: GraphClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.tenantId = options.tenantId;
    this.token = options.token;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.nextOptions = options.next;
  }

  async traverse(entityId: string, query: TraverseQuery = {}): Promise<TraverseResponse> {
    const params = new URLSearchParams();
    if (query.depth !== undefined) params.set('depth', String(query.depth));
    if (query.rel) params.set('rel', query.rel);
    if (query.status) params.set('status', query.status);
    return this.request<TraverseResponse>(
      `/api/${this.tenantId}/traverse/${encodeURIComponent(entityId)}`,
      params,
    );
  }

  async path(from: string, to: string): Promise<PathResponse> {
    const params = new URLSearchParams({ from, to });
    return this.request<PathResponse>(`/api/${this.tenantId}/traverse/path`, params);
  }

  async resolveSynonym(term: string): Promise<SynonymResolveResponse> {
    const params = new URLSearchParams({ term });
    return this.request<SynonymResolveResponse>(`/api/${this.tenantId}/synonyms/resolve`, params);
  }

  async render<TData = Record<string, unknown>>(
    templateSlug: string,
    rootEntityId: string,
  ): Promise<RenderResponse<TData>> {
    const params = new URLSearchParams({ rootEntityId });
    return this.request<RenderResponse<TData>>(
      `/api/${this.tenantId}/render/${encodeURIComponent(templateSlug)}`,
      params,
    );
  }

  async gaps(): Promise<GapsResponse> {
    return this.request<GapsResponse>(`/api/${this.tenantId}/gaps`);
  }

  async extract(body: ExtractRequest): Promise<ExtractResponse> {
    return this.request<ExtractResponse>(`/api/${this.tenantId}/extract`, undefined, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  private async request<T>(
    path: string,
    params?: URLSearchParams,
    init: RequestInit = {},
  ): Promise<T> {
    const qs = params && params.size > 0 ? `?${params.toString()}` : '';
    const url = `${this.baseUrl}${path}${qs}`;
    const headers: Record<string, string> = {
      accept: 'application/json',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
    };
    const requestInit: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {
      ...init,
      headers,
    };
    if (this.nextOptions) requestInit.next = this.nextOptions;

    const res = await this.fetchImpl(url, requestInit);
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new GraphApiError(res.status, url, `Graph API ${res.status}: ${text || res.statusText}`);
    }
    return (await res.json()) as T;
  }
}

export function createGraphClient(options: GraphClientOptions): GraphClient {
  return new GraphClient(options);
}

export type {
  TraverseResponse,
  PathResponse,
  SynonymResolveResponse,
  RenderResponse,
  GapsResponse,
  ExtractRequest,
  ExtractResponse,
};
