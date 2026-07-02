import type { Entity } from './entity.js';
import type { GraphEdge } from './relationship.js';

/** GET /api/:tenantId/traverse/:entityId */
export interface TraverseQuery {
  /** Max hop depth (1–6), default 2 */
  depth?: number;
  /** Filter by relationship type */
  rel?: string;
  /** Filter node status, default 'published' */
  status?: string;
}

export interface TraverseResponse {
  root: Entity;
  nodes: Entity[];
  edges: GraphEdge[];
}

/** GET /api/:tenantId/traverse/path?from=&to= */
export interface PathResponse {
  path: Entity[];
  relationships: string[];
}

/** GET /api/:tenantId/synonyms/resolve?term= */
export interface SynonymResolveResponse {
  entity: Entity | null;
  matchedTerm: string;
}

/** GET /api/:tenantId/render/:templateSlug?rootEntityId= */
export interface RenderResponse<TData = Record<string, unknown>> {
  template: {
    slug: string;
    name: string;
    layout: Record<string, string>;
  };
  data: TData;
}

/** GET /api/:tenantId/gaps */
export interface GapsResponse {
  /** Entities with no relationships */
  orphanNodes: Entity[];
  /** Entities missing description */
  emptyDescriptions: Entity[];
  /** Entities with < 2 synonyms */
  lowSynonymCoverage: Entity[];
  /** Not updated in > 90 days */
  staleEntities: Entity[];
}

/** POST /api/:tenantId/extract */
export interface ExtractRequest {
  text: string;
  includeRelationships?: boolean;
}

export interface ProposedEntity {
  entityKey: string;
  name: string;
  short: string;
  type: string;
  description: string;
}

export interface ProposedRelationship {
  sourceKey: string;
  targetKey: string;
  relType: string;
}

export interface ExtractResponse {
  proposedEntities: ProposedEntity[];
  proposedRelationships: ProposedRelationship[];
  existingMatches: { term: string; entityId: string }[];
}

/** POST /internal/sync */
export interface SyncRequest {
  tenantId: string;
  entityId: string;
  action: 'upsert' | 'archive';
}

export interface SyncResponse {
  ok: boolean;
  action: string;
  entityId: string;
}

/** POST /internal/invalidate */
export interface InvalidateRequest {
  tenantId: string;
  paths: string[];
}

export interface InvalidateResponse {
  ok: boolean;
  revalidated: string[];
}

/** AI service: POST /synonyms */
export interface SynonymSuggestRequest {
  entityName: string;
  entityType: string;
}

export interface SynonymSuggestResponse {
  synonyms: string[];
}

/** AI service: POST /compliance */
export interface ComplianceCheckRequest {
  description: string;
  entityType: string;
  rules: string[];
}

export interface ComplianceFlag {
  rule: string;
  severity: 'warning' | 'error';
  suggestion: string;
}

export interface ComplianceCheckResponse {
  passed: boolean;
  flags: ComplianceFlag[];
}

/** AI service: POST /generate */
export interface GenerateDescriptionRequest {
  entityName: string;
  entityType: string;
  context?: string;
}

export interface GenerateDescriptionResponse {
  description: string;
}

/** Directus webhook payload proxied to Pub/Sub via POST /webhook/directus */
export interface DirectusWebhookPayload {
  collection: string;
  action: 'create' | 'update' | 'delete';
  key: string | string[];
  data?: Record<string, unknown>;
  accountability?: { user?: string | null; role?: string | null };
}

/** Message published to kg-entity-events */
export interface EntityEventMessage {
  tenantId: string;
  collection: string;
  action: 'upsert' | 'archive' | 'delete';
  entityId: string;
  occurredAt: string;
}
