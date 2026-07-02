import Link from 'next/link';
import type { Tenant } from '@kg-cms/graph-types';

export function TenantHeader({ tenant }: { tenant: Tenant }) {
  const base = `/${tenant.slug}`;
  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-[var(--kg-color-surface)]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href={base} className="flex items-center gap-2 font-bold text-lg text-ink">
          <span
            aria-hidden
            className="inline-block h-8 w-8 rounded-lg"
            style={{ background: 'var(--kg-color-primary)' }}
          />
          {tenant.config.logoText ?? tenant.name}
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-ink-muted">
          <Link href={base} className="hover:text-[var(--kg-color-primary)]">
            Cards
          </Link>
          <Link href={`${base}/compare`} className="hover:text-[var(--kg-color-primary)]">
            Compare
          </Link>
          <a
            href="#apply"
            className="rounded-full px-4 py-2 text-white"
            style={{ background: 'var(--kg-color-primary)' }}
          >
            Apply now
          </a>
        </nav>
      </div>
    </header>
  );
}
