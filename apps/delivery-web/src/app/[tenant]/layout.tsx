import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { TenantProvider } from '@/components/tenant/TenantProvider';
import { TenantHeader } from '@/components/tenant/TenantHeader';
import { resolveTenant } from '@/lib/tenant';

interface TenantLayoutProps {
  children: ReactNode;
  params: Promise<{ tenant: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string }>;
}): Promise<Metadata> {
  const { tenant: slug } = await params;
  const tenant = await resolveTenant(null, slug);
  if (!tenant) return {};
  return {
    title: { default: tenant.config.seoTitle, template: `%s — ${tenant.name}` },
    description: tenant.config.seoDescription,
    ...(tenant.config.canonicalBaseUrl
      ? { alternates: { canonical: tenant.config.canonicalBaseUrl } }
      : {}),
  };
}

/**
 * Tenant shell (§9.1): resolves the tenant (custom domain first, then path
 * segment), injects the brand CSS custom properties, and renders the header.
 */
export default async function TenantLayout({ children, params }: TenantLayoutProps) {
  const { tenant: slug } = await params;
  const headerList = await headers();
  const domain = headerList.get('x-forwarded-host') ?? headerList.get('host');

  const tenant = await resolveTenant(domain, slug);
  if (!tenant) notFound();

  const brandVars = {
    '--kg-color-primary': tenant.config.primaryColor,
    '--kg-color-accent': tenant.config.accentColor,
  } as React.CSSProperties;

  return (
    <div data-tenant={tenant.slug} style={brandVars} className="min-h-screen">
      <TenantProvider tenant={tenant}>
        <TenantHeader tenant={tenant} />
        <main>{children}</main>
        <footer className="mt-16 border-t border-black/5 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-8 text-xs text-ink-muted">
            <p>
              {tenant.name} — content assembled from the knowledge graph. Cards, rates, and
              features shown are illustrative example content.
            </p>
          </div>
        </footer>
      </TenantProvider>
    </div>
  );
}
