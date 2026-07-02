export type TenantStatus = 'active' | 'inactive' | 'archived';

/** Per-tenant brand + rendering configuration (kg_tenants.config). */
export interface TenantConfig {
  primaryColor: string;
  accentColor: string;
  logoUrl?: string;
  logoText?: string;
  /** Template slug rendered on the tenant home page */
  defaultTemplate: string;
  /** entityKey of the root entity used for the home template */
  rootEntityKey?: string;
  seoTitle: string;
  seoDescription: string;
  canonicalBaseUrl: string;
  /** Optional per-tenant cache TTL overrides (seconds) */
  cacheTtl?: { entity?: number; synonyms?: number };
}

/** A website on the platform (kg_tenants). */
export interface Tenant {
  id: string;
  /** UNIQUE — used in all URLs: /chase-freedom/... */
  slug: string;
  name: string;
  /** Custom domain, e.g. "chase-freedom.example.com" */
  domain: string | null;
  status: TenantStatus;
  config: TenantConfig;
  createdAt?: string;
  updatedAt?: string;
}
