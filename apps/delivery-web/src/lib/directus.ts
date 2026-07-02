/**
 * Directus SDK-style client for the delivery app. Only used for tenant
 * metadata — all graph content flows through the Graph API Bridge.
 */
const DIRECTUS_URL = process.env.DIRECTUS_URL ?? 'http://localhost:8055';
const DIRECTUS_STATIC_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

export async function directusItems<T = Record<string, unknown>>(
  collection: string,
  params: Record<string, string> = {},
): Promise<T[]> {
  if (!DIRECTUS_STATIC_TOKEN) return [];
  const search = new URLSearchParams(params);
  const res = await fetch(`${DIRECTUS_URL}/items/${collection}?${search}`, {
    headers: { authorization: `Bearer ${DIRECTUS_STATIC_TOKEN}` },
    next: { revalidate: 300 },
  });
  if (!res.ok) return [];
  const body = (await res.json()) as { data: T[] };
  return body.data;
}
