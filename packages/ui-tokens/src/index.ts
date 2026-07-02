import type { EntityType, EntityTypeRecord, TenantConfig } from '@kg-cms/graph-types';

/** CSS custom property names injected per tenant by the delivery layout. */
export const CSS_VARS = {
  primary: '--kg-color-primary',
  accent: '--kg-color-accent',
  surface: '--kg-color-surface',
  text: '--kg-color-text',
  radius: '--kg-radius',
} as const;

/** Platform-wide defaults, overridden per tenant. */
export const BASE_TOKENS = {
  color: {
    surface: '#ffffff',
    surfaceMuted: '#f5f7fa',
    text: '#111827',
    textMuted: '#4b5563',
    border: '#e5e7eb',
  },
  radius: {
    sm: '0.375rem',
    md: '0.75rem',
    lg: '1.25rem',
  },
  font: {
    sans: "'Inter', system-ui, -apple-system, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
  },
} as const;

/** Canonical colors/icons/radii for the 7 entity types (graph visualisation). */
export const ENTITY_TYPE_TOKENS: readonly EntityTypeRecord[] = [
  { id: 'ORG', label: 'Organization', color: '#6366F1', icon: 'apartment', defaultRadius: 26 },
  { id: 'PRODUCT_LINE', label: 'Product Line', color: '#0EA5E9', icon: 'category', defaultRadius: 30 },
  { id: 'PRODUCT', label: 'Product', color: '#006DAE', icon: 'credit_card', defaultRadius: 24 },
  { id: 'PROGRAM', label: 'Program', color: '#8B5CF6', icon: 'loyalty', defaultRadius: 22 },
  { id: 'SERVICE', label: 'Service', color: '#1D9E75', icon: 'support_agent', defaultRadius: 20 },
  { id: 'CONCEPT', label: 'Concept', color: '#F59E0B', icon: 'lightbulb', defaultRadius: 18 },
  { id: 'FEATURE', label: 'Feature', color: '#EF4444', icon: 'star', defaultRadius: 16 },
] as const;

export function entityTypeColor(type: EntityType | string): string {
  return ENTITY_TYPE_TOKENS.find((t) => t.id === type)?.color ?? '#9CA3AF';
}

/** Serialize a tenant config into a CSS custom-property block for inline injection. */
export function tenantCssVariables(config: Pick<TenantConfig, 'primaryColor' | 'accentColor'>): string {
  return [
    `${CSS_VARS.primary}: ${config.primaryColor};`,
    `${CSS_VARS.accent}: ${config.accentColor};`,
    `${CSS_VARS.surface}: ${BASE_TOKENS.color.surface};`,
    `${CSS_VARS.text}: ${BASE_TOKENS.color.text};`,
    `${CSS_VARS.radius}: ${BASE_TOKENS.radius.md};`,
  ].join(' ');
}
