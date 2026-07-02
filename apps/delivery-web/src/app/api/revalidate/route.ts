import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET ?? 'dev-revalidate-secret';

/**
 * Webhook-triggered ISR revalidation (§9.5). Called by the webhook-worker /
 * Graph API Bridge whenever an entity is published, for instant updates ahead
 * of the 60 s base interval.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const secret =
    request.headers.get('x-revalidate-secret') ?? request.nextUrl.searchParams.get('secret');
  if (secret !== REVALIDATE_SECRET) {
    return NextResponse.json({ error: 'Invalid revalidation secret' }, { status: 401 });
  }

  let body: { tenant?: string; path?: string };
  try {
    body = (await request.json()) as { tenant?: string; path?: string };
  } catch {
    body = {
      tenant: request.nextUrl.searchParams.get('tenant') ?? undefined,
      path: request.nextUrl.searchParams.get('path') ?? undefined,
    };
  }

  const { tenant, path } = body;
  if (!tenant) {
    return NextResponse.json({ error: 'tenant is required' }, { status: 400 });
  }

  // Revalidation is scoped to the tenant (§4.3).
  const paths =
    path && path !== '/'
      ? [path.startsWith(`/${tenant}`) ? path : `/${tenant}${path}`]
      : [`/${tenant}`, `/${tenant}/compare`];

  for (const p of paths) {
    revalidatePath(p);
  }
  // Card detail pages under the tenant segment.
  revalidatePath(`/${tenant}/[slug]`, 'page');

  return NextResponse.json({ revalidated: true, paths });
}
