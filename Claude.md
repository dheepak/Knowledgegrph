# CLAUDE.md — KG-CMS Platform Bootstrap Specification

> **This file is the single source of truth for Claude Code.**  
> Read it fully before executing any task. Work through phases in order.  
> Validate each phase before proceeding. Ask for clarification only when
> a task has genuine ambiguity not resolved below.

---

## 0. What We Are Building

A **Knowledge Graph-Based CMS Platform** deployed on Google Cloud Platform that:

1. Uses **Directus 11** (open-source, self-hosted) as the marketing authoring UI
2. Uses **Neo4j AuraDB** as the graph store for entities, relationships, and synonyms
3. Exposes a **Graph API Bridge** (Node.js/Fastify) for graph traversal and template rendering
4. Delivers content via **Next.js 15** (SSG/SSR/ISR)
5. Supports **multi-tenancy** — multiple independent websites share the same platform
6. Ships with a **complete example tenant**: the Chase Freedom credit card family website
7. Runs entirely on **GCP** (Cloud Run, Cloud SQL, Memorystore, Pub/Sub, Cloud CDN)

### Why a Knowledge Graph?

Credit card content is relational by nature. "Freedom Unlimited" is a PRODUCT that EARNS "Cash Back",
which is REDEEMED_VIA "Ultimate Rewards", which INCLUDES "Chase Travel". A traditional CMS stores
this as flat pages with duplicate text. A graph stores it once and renders it everywhere — every page
that references Freedom Unlimited updates automatically when its canonical entity changes.

---

## 1. Repository Structure

Bootstrap this exact monorepo layout using **pnpm workspaces** and **Turborepo**:

```
kg-cms-platform/
├── CLAUDE.md                          ← this file
├── .env.example                       ← env template (never .env in git)
├── .gitignore
├── package.json                       ← root workspace
├── pnpm-workspace.yaml
├── turbo.json
├── docker-compose.yml                 ← local dev stack
│
├── infra/                             ← Terraform (GCP)
│   ├── main.tf
│   ├── variables.tf
│   ├── outputs.tf
│   ├── terraform.tfvars.example
│   └── modules/
│       ├── cloud-run/
│       ├── cloud-sql/
│       ├── memorystore/
│       ├── pubsub/
│       ├── networking/
│       └── storage/
│
├── services/
│   ├── directus/                      ← Directus CMS container
│   │   ├── Dockerfile
│   │   ├── directus.config.js
│   │   └── extensions/
│   │       └── graph-editor/          ← Custom Directus Vue.js module
│   │           ├── package.json
│   │           └── src/
│   │               ├── index.ts
│   │               ├── GraphEditorApp.vue
│   │               ├── components/
│   │               │   ├── ForceCanvas.vue
│   │               │   ├── NodeInspector.vue
│   │               │   ├── AiPanel.vue
│   │               │   └── TypeFilter.vue
│   │               └── composables/
│   │                   ├── useGraph.ts
│   │                   └── useAI.ts
│   │
│   ├── graph-api-bridge/              ← Core graph service
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts               ← Fastify app entry
│   │       ├── config.ts
│   │       ├── routes/
│   │       │   ├── traverse.ts        ← GET /api/:tenant/traverse/:id
│   │       │   ├── render.ts          ← GET /api/:tenant/render/:templateId
│   │       │   ├── synonyms.ts        ← GET /api/:tenant/synonyms/resolve
│   │       │   ├── gaps.ts            ← GET /api/:tenant/gaps
│   │       │   └── extract.ts         ← POST /api/:tenant/extract
│   │       ├── neo4j/
│   │       │   ├── client.ts
│   │       │   ├── queries.ts         ← All Cypher query templates
│   │       │   └── sync.ts            ← Directus → Neo4j MERGE sync
│   │       ├── pubsub/
│   │       │   └── subscriber.ts      ← Cloud Pub/Sub listener
│   │       ├── cache/
│   │       │   └── redis.ts           ← Redis query cache
│   │       └── middleware/
│   │           ├── auth.ts
│   │           └── tenant.ts
│   │
│   ├── ai-service/                    ← Claude API wrapper
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── routes/
│   │       │   ├── extract.ts
│   │       │   ├── synonyms.ts
│   │       │   ├── generate.ts
│   │       │   └── compliance.ts
│   │       └── prompts/
│   │           ├── extract.ts
│   │           ├── synonyms.ts
│   │           └── compliance.ts
│   │
│   └── webhook-worker/                ← Pub/Sub event processor
│       ├── Dockerfile
│       ├── package.json
│       └── src/
│           ├── index.ts
│           ├── handlers/
│           │   ├── entitySync.ts
│           │   └── cdnInvalidation.ts
│           └── pubsub/
│               └── subscriber.ts
│
├── apps/
│   └── delivery-web/                  ← Next.js 15 delivery app
│       ├── Dockerfile
│       ├── package.json
│       ├── next.config.ts
│       └── src/
│           ├── app/
│           │   ├── layout.tsx
│           │   ├── page.tsx           ← Root redirects to default tenant
│           │   └── [tenant]/
│           │       ├── layout.tsx     ← Tenant shell (header, footer, brand)
│           │       ├── page.tsx       ← Tenant home (product family landing)
│           │       ├── [slug]/
│           │       │   └── page.tsx   ← Card detail page
│           │       └── compare/
│           │           └── page.tsx   ← Comparison tool
│           ├── components/
│           │   ├── tenant/
│           │   │   ├── TenantProvider.tsx
│           │   │   └── TenantHeader.tsx
│           │   ├── cards/
│           │   │   ├── CardHero.tsx
│           │   │   ├── CardGrid.tsx
│           │   │   ├── CardDetail.tsx
│           │   │   └── CardComparison.tsx
│           │   └── graph/
│           │       ├── EntityCard.tsx
│           │       ├── RewardsChain.tsx
│           │       └── FeatureBadge.tsx
│           ├── lib/
│           │   ├── graph-client.ts    ← Graph API Bridge client
│           │   ├── directus.ts        ← Directus SDK client
│           │   └── tenant.ts          ← Tenant resolution
│           └── types/
│               ├── entity.ts
│               ├── relationship.ts
│               └── tenant.ts
│
├── packages/
│   ├── graph-types/                   ← Shared TypeScript types
│   │   ├── package.json
│   │   └── src/
│   │       ├── entity.ts
│   │       ├── relationship.ts
│   │       ├── template.ts
│   │       └── tenant.ts
│   ├── graph-client/                  ← Isomorphic Graph API Bridge client
│   │   ├── package.json
│   │   └── src/
│   │       └── index.ts
│   └── ui-tokens/                     ← Shared design tokens
│       ├── package.json
│       └── src/
│           └── index.ts
│
├── tenants/
│   └── chase-freedom/                 ← Example tenant
│       ├── config.json
│       ├── seed/
│       │   ├── entities.json          ← 22 entities
│       │   ├── relationships.json     ← 22 relationships
│       │   ├── synonyms.json          ← 10 synonym clusters
│       │   └── templates.json         ← 3 page templates
│       └── theme/
│           ├── tokens.css             ← Brand CSS variables
│           └── logo.svg
│
└── scripts/
    ├── bootstrap.sh                   ← Full local dev bootstrap
    ├── create-tenant.ts               ← Create new tenant via CLI
    ├── seed-tenant.ts                 ← Seed a tenant from JSON
    ├── directus-schema.ts             ← Apply Directus schema snapshot
    └── neo4j-constraints.cypher       ← Neo4j index + constraint DDL
```

---

## 2. Technology Stack

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Package manager | pnpm | 9.x | Workspaces enabled |
| Build orchestration | Turborepo | 2.x | Parallel builds, caching |
| Language | TypeScript | 5.x | Strict mode, ESM |
| Runtime | Node.js | 22 LTS | All services |
| CMS | Directus | 11.x | Self-hosted on Cloud Run |
| CMS extensions | Vue.js | 3.x | Directus native stack |
| Graph database | Neo4j AuraDB | 5.x | GCP Marketplace managed |
| Graph queries | Cypher | — | Native to Neo4j |
| API framework | Fastify | 5.x | Graph API Bridge |
| Delivery framework | Next.js | 15.x | SSG / SSR / ISR |
| Delivery styling | Tailwind CSS | 4.x | Utility-first |
| UI components | Radix UI | 1.x | Accessible primitives |
| Graph visualisation | D3.js | 7.x | Force canvas in extension |
| Relational DB | PostgreSQL | 16 | Cloud SQL (Directus data) |
| Cache | Redis | 7 | Memorystore |
| Message bus | Cloud Pub/Sub | — | GCP managed |
| AI | Anthropic SDK | latest | claude-sonnet-4-5 |
| Container registry | GCP Artifact Registry | — | Docker images |
| Testing (unit) | Vitest | 2.x | All packages |
| Testing (e2e) | Playwright | 1.x | Delivery layer |
| Infrastructure | Terraform | 1.9.x | GCP resources |
| Linting | ESLint + Prettier | latest | Shared config |

---

## 3. Environment Variables

Create `.env.example` at repo root with ALL of these. Services read from `.env` in local dev,
from GCP Secret Manager in production.

```bash
# ── GCP ──────────────────────────────────────────────────────
GCP_PROJECT_ID=kg-cms-prod
GCP_REGION=us-central1
GCP_ARTIFACT_REGISTRY=us-central1-docker.pkg.dev/${GCP_PROJECT_ID}/services

# ── PostgreSQL (Cloud SQL / Directus) ────────────────────────
DB_HOST=localhost                          # 10.0.1.10 in production
DB_PORT=5432
DB_DATABASE=directus
DB_USER=directus
DB_PASSWORD=CHANGEME

# ── Directus ─────────────────────────────────────────────────
DIRECTUS_URL=http://localhost:8055
DIRECTUS_ADMIN_EMAIL=admin@example.com
DIRECTUS_ADMIN_PASSWORD=CHANGEME
DIRECTUS_SECRET=CHANGEME_JWT_SECRET_32_CHARS_MIN
PUBLIC_URL=http://localhost:8055

# ── Neo4j ────────────────────────────────────────────────────
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=CHANGEME
NEO4J_DATABASE=neo4j

# ── Redis (Memorystore) ──────────────────────────────────────
REDIS_URL=redis://localhost:6379

# ── Cloud Pub/Sub ────────────────────────────────────────────
PUBSUB_TOPIC_ENTITY_EVENTS=kg-entity-events
PUBSUB_TOPIC_SYNC_RESULTS=kg-sync-results
PUBSUB_TOPIC_REBUILD_TRIGGERS=kg-rebuild-triggers
PUBSUB_TOPIC_AI_JOBS=kg-ai-jobs
PUBSUB_SUBSCRIPTION_BRIDGE=kg-bridge-sub
PUBSUB_SUBSCRIPTION_WORKER=kg-worker-sub

# ── Anthropic ────────────────────────────────────────────────
ANTHROPIC_API_KEY=sk-ant-CHANGEME

# ── Graph API Bridge ─────────────────────────────────────────
BRIDGE_PORT=3000
BRIDGE_URL=http://localhost:3000
BRIDGE_JWT_SECRET=CHANGEME_BRIDGE_SECRET

# ── AI Service ───────────────────────────────────────────────
AI_SERVICE_PORT=3001
AI_SERVICE_URL=http://localhost:3001

# ── Delivery ─────────────────────────────────────────────────
NEXT_PUBLIC_BRIDGE_URL=http://localhost:3000
NEXT_PUBLIC_DEFAULT_TENANT=chase-freedom
DELIVERY_PORT=3002

# ── Storage ──────────────────────────────────────────────────
STORAGE_DRIVER=local                       # 'gcs' in production
STORAGE_LOCAL_ROOT=./uploads
GCS_BUCKET_ASSETS=kg-cms-assets-dev
GCS_BUCKET_STATIC=kg-cms-static-dev

# ── App ──────────────────────────────────────────────────────
NODE_ENV=development
LOG_LEVEL=info
```

---

## 4. Multi-Tenancy Design

### 4.1 Tenant Model

Every website on this platform is a **tenant**. Tenants share:
- The same Directus CMS instance
- The same Neo4j database (with tenant isolation by `tenantId` property)
- The same Graph API Bridge service
- The same Next.js delivery app (multi-tenant routing)

Each tenant has:
- Isolated content (entities, relationships, templates)
- Its own brand tokens (colours, fonts, logo)
- Optional custom domain
- Its own users and roles scoped within Directus

### 4.2 Tenant Record (Directus collection: `kg_tenants`)

```typescript
interface Tenant {
  id: string;              // UUID
  slug: string;            // UNIQUE — used in all URLs: /chase-freedom/...
  name: string;            // Display: "Chase Freedom Cards"
  domain: string | null;   // Custom domain: "chase-freedom.example.com"
  status: 'active' | 'inactive' | 'archived';
  config: {
    primaryColor: string;  // "#006DAE"
    accentColor: string;   // "#1D9E75"
    logoUrl: string;
    defaultTemplate: string;  // Template slug for home page
    seoTitle: string;
    seoDescription: string;
    canonicalBaseUrl: string;
  };
  created_at: string;
  updated_at: string;
}
```

### 4.3 Tenant Isolation Rules

**PostgreSQL (Directus):**
- All content collections (`kg_entities`, `kg_relationships`, `kg_synonyms`, `kg_templates`)
  have a `tenant_id` UUID field with a FK to `kg_tenants.id`
- Directus access policies filter every query by `tenant_id`
- Directus users are assigned a `tenant_id` in their profile; their policies enforce
  that they can only see records where `tenant_id` matches their own

**Neo4j:**
- Every node has property `tenantId: string`
- Composite index: `CREATE INDEX entity_tenant FOR (n:Entity) ON (n.tenantId, n.id)`
- Every Cypher query in the Graph API Bridge MUST include `WHERE n.tenantId = $tenantId`
- No cross-tenant traversal is possible in any query — this is enforced at the service layer

**Redis:**
- Cache keys are always prefixed: `{tenantId}:{keyType}:{key}`
- TTL per tenant configurable via `kg_tenants.config`

**Delivery (Next.js):**
- Tenant resolved from URL: `/:tenant/...` or from custom domain header
- All API calls include `tenantId` from resolved context
- ISR revalidation scoped to tenant: `/api/revalidate?tenant=chase-freedom&path=/`

### 4.4 Tenant Resolution Middleware

```typescript
// apps/delivery-web/src/lib/tenant.ts
export async function resolveTenant(
  domain: string,
  pathSegment: string
): Promise<Tenant> {
  // 1. Check domain registry first (custom domains)
  // 2. Fall back to path segment (/[tenant]/...)
  // 3. Return 404 tenant if not found
}
```

---

## 5. Directus Schema Specification

### 5.1 Collections to Create

Implement all collections using Directus schema snapshots (YAML). Apply with:
`npx directus schema apply ./services/directus/snapshot.yaml`

#### `kg_tenants`
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK, auto-generated |
| slug | string | UNIQUE, URL-safe, required |
| name | string | Required |
| domain | string | Nullable |
| status | select | active/inactive/archived, default: active |
| config | json | Brand config, templates, SEO |
| date_created | timestamp | Auto |
| date_updated | timestamp | Auto |

#### `kg_entity_types`
| Field | Type | Notes |
|---|---|---|
| id | string | PK (ORG, PRODUCT_LINE, PRODUCT, PROGRAM, SERVICE, CONCEPT, FEATURE) |
| label | string | Display name |
| color | string | Hex color for graph visualization |
| icon | string | Icon name for Directus UI |
| default_radius | integer | Node radius in force graph |

Seed with the 7 types at startup — these are shared across all tenants.

#### `kg_entities`
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| tenant_id | uuid | FK → kg_tenants.id, required |
| entity_key | string | slug-style unique per tenant (e.g., "freedom-unlimited") |
| name | string | Canonical display name |
| short | string | Abbreviated label for graph canvas |
| type | string | FK → kg_entity_types.id |
| description | text | One-sentence canonical description |
| status | select | draft/in_review/published/archived |
| owner | uuid | FK → directus_users.id |
| version | integer | Auto-increment on each publish |
| external_url | string | Nullable |
| legal_disclaimer | text | Nullable |
| date_created | timestamp | Auto |
| date_updated | timestamp | Auto |
| date_published | timestamp | Set on first publish |

#### `kg_relationships`
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| tenant_id | uuid | FK → kg_tenants.id |
| source_entity | uuid | FK → kg_entities.id |
| target_entity | uuid | FK → kg_entities.id |
| rel_type | string | e.g., EARNS, INCLUDES, ISSUED_ON |
| status | select | draft/published/archived |
| properties | json | Optional metadata on the edge |
| date_created | timestamp | Auto |
| date_updated | timestamp | Auto |

#### `kg_synonyms`
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| tenant_id | uuid | FK → kg_tenants.id |
| entity_id | uuid | FK → kg_entities.id |
| term | string | The synonym / alias |
| date_created | timestamp | Auto |

Unique constraint: `(tenant_id, term)` — a term can only belong to one entity per tenant.

#### `kg_templates`
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| tenant_id | uuid | FK → kg_tenants.id (nullable = shared template) |
| slug | string | UNIQUE per tenant, e.g., "product-family-landing" |
| name | string | Display name |
| description | text | What this template renders |
| cypher_query | text | Parameterized Cypher; `$tenantId` and `$rootEntityId` always available |
| output_schema | json | TypeScript-compatible JSON Schema for the query result |
| layout | json | Slot definitions: `{ hero: "Entity", cards: "Entity[]" }` |
| status | select | draft/published |
| date_created | timestamp | Auto |

#### `kg_audit_log` (read-only via Directus activity)
Use the built-in `directus_activity` table — no custom collection needed.
Directus auto-logs every create/update/delete with user, IP, delta.

### 5.2 Directus Roles

Configure these 5 roles in Directus with the described access policies:

| Role | `kg_tenants` | `kg_entities` | `kg_relationships` | `kg_synonyms` | `kg_templates` |
|---|---|---|---|---|---|
| **Viewer** | Read (own tenant) | Read published | Read published | Read | Read published |
| **Editor** | Read | CRUD (draft only) | CRUD (draft only) | CRUD | Read |
| **Reviewer** | Read | CRUD + status→in_review | CRUD | CRUD | Read |
| **Publisher** | Read | Full CRUD + publish | Full CRUD + publish | CRUD | CRUD |
| **Admin** | Full CRUD | Full CRUD | Full CRUD | Full CRUD | Full CRUD |

All roles: users can only see records where `tenant_id` matches their assigned tenant
(enforced via Directus access policy filter: `{ "tenant_id": { "_eq": "$CURRENT_USER.tenant_id" }`).

### 5.3 Webhooks to Configure in Directus

Configure these webhooks pointing to Cloud Pub/Sub via the Bridge's webhook proxy endpoint:

```
POST http://graph-api-bridge:3000/webhook/directus

Trigger: On create/update/delete of:
  - kg_entities (when status changes to 'published' or 'archived')
  - kg_relationships (when status changes to 'published' or 'archived')
  - kg_synonyms (any change)

Payload includes: collection, action, key, data, accountability
```

---

## 6. Neo4j Graph Model

### 6.1 Node Labels and Properties

All nodes carry the `:Entity` label plus a type-specific sub-label:

```cypher
(:Entity:Product {
  tenantId: String,          // REQUIRED on every node
  id: String,                // UUID from Directus kg_entities.id
  entityKey: String,         // URL-safe slug: "freedom-unlimited"
  name: String,
  short: String,
  type: String,              // ORG | PRODUCT_LINE | PRODUCT | ...
  description: String,
  status: String,            // published | archived
  version: Integer,
  datePublished: DateTime
})

(:Synonym {
  tenantId: String,
  term: String,              // The synonym text (lowercase normalized)
  normalizedTerm: String     // For case-insensitive lookup
})
```

### 6.2 Relationship Types

```cypher
// All relationships carry tenantId on the edge too
(source)-[:PARENT_OF    { tenantId: String }]->(target)
(source)-[:MEMBER_OF    { tenantId: String }]->(target)
(source)-[:OWNS         { tenantId: String }]->(target)
(source)-[:OPERATES     { tenantId: String }]->(target)
(source)-[:LICENSED_FROM{ tenantId: String }]->(target)
(source)-[:INCLUDES     { tenantId: String }]->(target)
(source)-[:EARNS        { tenantId: String }]->(target)
(source)-[:HAS_FEATURE  { tenantId: String }]->(target)
(source)-[:OFFERS       { tenantId: String }]->(target)
(source)-[:SUPPORTS     { tenantId: String }]->(target)
(source)-[:REDEEMED_VIA { tenantId: String }]->(target)
(source)-[:ISSUED_ON    { tenantId: String }]->(target)
(source)-[:ENABLES      { tenantId: String }]->(target)
(source)-[:HAS_SYNONYM  { tenantId: String }]->(synonym:Synonym)
```

### 6.3 Indexes and Constraints (apply from `scripts/neo4j-constraints.cypher`)

```cypher
// Uniqueness: no duplicate entity per tenant
CREATE CONSTRAINT entity_unique IF NOT EXISTS
  FOR (n:Entity) REQUIRE (n.tenantId, n.id) IS UNIQUE;

// Synonym uniqueness per tenant
CREATE CONSTRAINT synonym_unique IF NOT EXISTS
  FOR (n:Synonym) REQUIRE (n.tenantId, n.normalizedTerm) IS UNIQUE;

// Performance indexes
CREATE INDEX entity_tenant_key IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.entityKey);
CREATE INDEX entity_tenant_type IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.type);
CREATE INDEX entity_tenant_status IF NOT EXISTS
  FOR (n:Entity) ON (n.tenantId, n.status);
```

---

## 7. Graph API Bridge — API Specification

Base URL: `http://graph-api-bridge:3000`  
All endpoints require `Authorization: Bearer <JWT>` (issued by Directus or a service account).  
All endpoints include `tenantId` either in the path or derived from the JWT.

### 7.1 Traversal Endpoints

```
GET /api/:tenantId/traverse/:entityId
  ?depth=<int=2>         Max hop depth (1–6)
  ?rel=<string>          Filter by relationship type (optional)
  ?status=<string>       Filter node status (default: published)

Response: {
  root: Entity,
  nodes: Entity[],
  edges: { source: string, target: string, type: string, properties: object }[]
}

---

GET /api/:tenantId/traverse/path
  ?from=<entityId>
  ?to=<entityId>

Response: {
  path: Entity[],
  relationships: string[]
}

---

GET /api/:tenantId/synonyms/resolve
  ?term=<string>         Any alias or abbreviation

Response: {
  entity: Entity | null,
  matchedTerm: string
}

---

GET /api/:tenantId/render/:templateSlug
  ?rootEntityId=<entityId>   Root entity for the Cypher query

Response: {
  template: { slug, name, layout },
  data: object              // Typed by template's output_schema
}
```

### 7.2 Content Intelligence Endpoints

```
GET /api/:tenantId/gaps
Response: {
  orphanNodes: Entity[],           // Entities with no relationships
  emptyDescriptions: Entity[],     // Entities missing description
  lowSynonymCoverage: Entity[],    // Entities with < 2 synonyms
  staleEntities: Entity[]          // Not updated in > 90 days
}

---

POST /api/:tenantId/extract
Body: { text: string, includeRelationships?: boolean }
Response: {
  proposedEntities: ProposedEntity[],
  proposedRelationships: ProposedRelationship[],
  existingMatches: { term: string, entityId: string }[]
}
```

### 7.3 Internal Sync Endpoints (called by Pub/Sub subscriber)

```
POST /internal/sync
  Body: { tenantId, entityId, action: 'upsert' | 'archive' }
  Idempotent MERGE into Neo4j.

POST /internal/invalidate
  Body: { tenantId, paths: string[] }
  Calls Next.js revalidation endpoint.
```

### 7.4 Key Cypher Query Templates (`services/graph-api-bridge/src/neo4j/queries.ts`)

```typescript
export const QUERIES = {
  // Fetch entity with all direct relationships (depth=1)
  entityWithRelationships: `
    MATCH (root:Entity { tenantId: $tenantId, id: $entityId, status: 'published' })
    OPTIONAL MATCH (root)-[r { tenantId: $tenantId }]-(neighbor:Entity { status: 'published' })
    RETURN root, collect(DISTINCT { rel: type(r), dir: CASE WHEN startNode(r)=root THEN 'out' ELSE 'in' END, node: neighbor }) AS connections
  `,

  // N-hop traversal (depth parameterized)
  nHopTraversal: `
    MATCH path = (root:Entity { tenantId: $tenantId, id: $entityId, status: 'published' })
                 -[*1..$depth { tenantId: $tenantId }]-
                 (node:Entity { status: 'published', tenantId: $tenantId })
    RETURN root, collect(DISTINCT node) AS nodes,
           collect(DISTINCT { source: startNode(last(relationships(path))).id,
                               target: endNode(last(relationships(path))).id,
                               type: type(last(relationships(path))) }) AS edges
  `,

  // Resolve synonym to canonical entity
  resolveSynonym: `
    MATCH (s:Synonym { tenantId: $tenantId, normalizedTerm: toLower($term) })<-[:HAS_SYNONYM]-(e:Entity)
    RETURN e
    LIMIT 1
  `,

  // MERGE (upsert) entity from Directus payload
  upsertEntity: `
    MERGE (e:Entity { tenantId: $tenantId, id: $id })
    SET e += $props
    WITH e
    CALL apoc.create.addLabels(e, [$typeLabel]) YIELD node
    RETURN node
  `,

  // Product family template query
  productFamilyLanding: `
    MATCH (pl:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' })
    MATCH (pl)-[:INCLUDES { tenantId: $tenantId }]->(product:Entity { status: 'published' })
    OPTIONAL MATCH (pl)-[:EARNS { tenantId: $tenantId }]->(reward:Entity)
    OPTIONAL MATCH (pl)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity)
    RETURN pl AS productLine,
           collect(DISTINCT product) AS products,
           collect(DISTINCT reward) AS rewards,
           collect(DISTINCT feature) AS features
  `,
};
```

---

## 8. AI Service — Prompt Specifications

### 8.1 Entity Extraction Prompt (`services/ai-service/src/prompts/extract.ts`)

```typescript
export function buildExtractionPrompt(text: string, existingEntities: string): string {
  return `You are a knowledge graph extractor for a financial product content platform.

EXISTING ENTITIES (do NOT re-add these — reference them by id in relationships):
${existingEntities}

VALID ENTITY TYPES: ORG, PRODUCT_LINE, PRODUCT, PROGRAM, SERVICE, CONCEPT, FEATURE

TEXT TO ANALYZE:
${text}

Extract NEW entities and relationships not already listed. Rules:
- Use snake_case for entity keys (e.g., "balance_transfer")
- Only extract entities explicitly named or strongly implied
- Only extract relationships explicitly stated
- Use directional relationship names in SCREAMING_SNAKE_CASE

Return ONLY valid JSON, no markdown:
{
  "new_entities": [
    {
      "entityKey": "snake_case_key",
      "name": "Full Canonical Name",
      "short": "Short Label",
      "type": "ENTITY_TYPE",
      "description": "One-sentence canonical description"
    }
  ],
  "new_relationships": [
    {
      "sourceKey": "existing_or_new_entity_key",
      "targetKey": "existing_or_new_entity_key",
      "relType": "RELATIONSHIP_TYPE"
    }
  ]
}`;
}
```

### 8.2 Synonym Suggestion Prompt

```typescript
export function buildSynonymPrompt(entityName: string, entityType: string): string {
  return `For the following credit card platform entity, suggest common synonyms, abbreviations, and variant names that users might search for or use in copy.

Entity name: ${entityName}
Entity type: ${entityType}

Return ONLY valid JSON:
{
  "synonyms": ["variant1", "variant2", "abbreviation", ...]
}

Include: abbreviations (e.g. "CFU" for "Chase Freedom Unlimited"), common shorthand, 
variant spellings, marketing names. Max 8 synonyms. No generic terms.`;
}
```

### 8.3 Compliance Check Prompt

```typescript
export function buildCompliancePrompt(
  description: string,
  entityType: string,
  rules: string[]
): string {
  return `Review this content description for compliance with financial marketing rules.

Entity type: ${entityType}
Description: "${description}"

Compliance rules to check:
${rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}

Return ONLY valid JSON:
{
  "passed": boolean,
  "flags": [
    { "rule": "rule text", "severity": "warning|error", "suggestion": "how to fix" }
  ]
}`;
}
```

---

## 9. Next.js Delivery App — Page Specifications

### 9.1 Tenant Layout (`apps/delivery-web/src/app/[tenant]/layout.tsx`)

```typescript
// This layout:
// 1. Resolves the tenant from the URL segment
// 2. Fetches tenant config (name, colors, logo) from Graph API Bridge
// 3. Injects CSS custom properties for brand tokens
// 4. Renders TenantProvider context
// 5. Renders TenantHeader with navigation
// 6. Wraps children
```

### 9.2 Product Family Landing Page (`[tenant]/page.tsx`)

Calls: `GET /api/:tenantId/render/product-family-landing?rootEntityId=<productLineId>`

Renders:
1. **Hero section** — Product line name, description, key features (No Annual Fee, etc.)
2. **Card grid** — Each card in the product line as a `CardHero` component
   - Card name, description, network (Visa/Mastercard)
   - Primary reward rate
   - CTA button → card detail page
3. **Rewards section** — What the product line earns and how to redeem
4. **Feature badges** — Shared features across all cards

### 9.3 Card Detail Page (`[tenant]/[slug]/page.tsx`)

Slug = `entityKey` of the specific PRODUCT entity (e.g., "freedom-unlimited")

Calls: `GET /api/:tenantId/traverse/freedom-unlimited?depth=2`

Renders:
1. **Card hero** — Full card name, network logo, key metrics
2. **Reward earning section** — What the card earns (from EARNS relationships)
3. **Features section** — Feature entities (HAS_FEATURE relationships)
4. **Digital wallet support** — (SUPPORTS → Digital Wallet → INCLUDES Apple Pay, Google Pay)
5. **Eligibility / Apply CTA** — Static content
6. **JSON-LD structured data** — Auto-generated from entity properties

### 9.4 Comparison Page (`[tenant]/compare/page.tsx`)

Fetches all PRODUCT entities for the tenant.  
Renders a feature-matrix table: products as columns, features as rows.  
Columns: card name, network, rewards rate, annual fee, sign-up bonus.

### 9.5 ISR Revalidation

All pages use `revalidate = 60` (1 minute) as the base ISR interval.  
The webhook-worker additionally calls `fetch('/api/revalidate', { method: 'POST', body: { tenant, path } })`
whenever an entity is published, for instant revalidation.

```typescript
// apps/delivery-web/src/app/api/revalidate/route.ts
export async function POST(request: Request) {
  // Verify secret header
  // Call revalidatePath() for affected tenant paths
  // Return { revalidated: true, paths: [...] }
}
```

---

## 10. Chase Freedom Tenant — Seed Data

### 10.1 Tenant Config (`tenants/chase-freedom/config.json`)

```json
{
  "slug": "chase-freedom",
  "name": "Chase Freedom Cards",
  "domain": null,
  "status": "active",
  "config": {
    "primaryColor": "#006DAE",
    "accentColor": "#1D9E75",
    "logoText": "Chase Freedom",
    "defaultTemplate": "product-family-landing",
    "rootEntityKey": "chase-freedom",
    "seoTitle": "Chase Freedom Credit Cards — Cash Back with No Annual Fee",
    "seoDescription": "Compare Chase Freedom Unlimited, Flex, and Rise — no annual fee cash back cards with Ultimate Rewards.",
    "canonicalBaseUrl": "http://localhost:3002/chase-freedom"
  }
}
```

### 10.2 Entities (`tenants/chase-freedom/seed/entities.json`)

The seed file must contain all 22 entities with the following structure.
**Implement all 22 — do not truncate:**

```json
[
  { "entityKey": "jpmorgan",           "name": "JPMorgan Chase & Co.", "short": "JPMorgan",     "type": "ORG",          "description": "Global financial holding company and parent of Chase." },
  { "entityKey": "chase",              "name": "Chase",                 "short": "Chase",        "type": "ORG",          "description": "Consumer banking division of JPMorgan Chase and primary credit card issuer." },
  { "entityKey": "fdic",               "name": "FDIC",                  "short": "FDIC",         "type": "ORG",          "description": "Federal Deposit Insurance Corporation — Chase Bank is a member." },
  { "entityKey": "visa",               "name": "Visa",                  "short": "Visa",         "type": "ORG",          "description": "Global card payment network used by Freedom Unlimited and Freedom Rise." },
  { "entityKey": "mastercard",         "name": "Mastercard",            "short": "Mastercard",   "type": "ORG",          "description": "Global card payment network used by Freedom Flex." },
  { "entityKey": "emvco",              "name": "EMVCo",                 "short": "EMVCo",        "type": "ORG",          "description": "Licensor of the Contactless Symbol trademark used on Chase cards." },
  { "entityKey": "chase-freedom",      "name": "Chase Freedom",         "short": "Freedom",      "type": "PRODUCT_LINE", "description": "No-annual-fee cash back credit card family from Chase." },
  { "entityKey": "freedom-unlimited",  "name": "Freedom Unlimited",     "short": "Unlimited",    "type": "PRODUCT",      "description": "Flat-rate 1.5% cash back on all purchases, issued on Visa with no annual fee." },
  { "entityKey": "freedom-flex",       "name": "Freedom Flex",          "short": "Flex",         "type": "PRODUCT",      "description": "Rotating 5% quarterly categories, issued on Mastercard with no annual fee." },
  { "entityKey": "freedom-rise",       "name": "Freedom Rise",          "short": "Rise",         "type": "PRODUCT",      "description": "Credit-building entry card issued on Visa with no annual fee." },
  { "entityKey": "chase-mobile-app",   "name": "Chase Mobile® App",     "short": "Mobile App",   "type": "PRODUCT",      "description": "App for account management, payments, and rewards." },
  { "entityKey": "ultimate-rewards",   "name": "Chase Ultimate Rewards®","short": "Ult. Rewards", "type": "PROGRAM",      "description": "Chase loyalty program — redeem for travel, cash back, and gift cards." },
  { "entityKey": "cashback-moments",   "name": "Cashback Moments",      "short": "CB Moments",   "type": "PROGRAM",      "description": "Exclusive events with cash back perks for Chase Freedom cardholders." },
  { "entityKey": "pay-over-time",      "name": "Chase Pay Over Time®",  "short": "Pay Over Time","type": "SERVICE",      "description": "Installment payment option for eligible Chase credit card purchases." },
  { "entityKey": "chase-travel",       "name": "Chase Travel",          "short": "Chase Travel", "type": "SERVICE",      "description": "Chase booking portal for flights, hotels, cruises, and car rentals." },
  { "entityKey": "apple-pay",          "name": "Apple Pay",             "short": "Apple Pay",    "type": "SERVICE",      "description": "Apple's NFC-based contactless mobile payment service." },
  { "entityKey": "google-pay",         "name": "Google Pay",            "short": "Google Pay",   "type": "SERVICE",      "description": "Google's digital wallet and mobile payment service." },
  { "entityKey": "digital-wallet",     "name": "Digital Wallet",        "short": "Dig. Wallet",  "type": "CONCEPT",      "description": "Contactless mobile payment mechanism using NFC technology." },
  { "entityKey": "cash-back-rewards",  "name": "Cash Back Rewards",     "short": "Cash Back",    "type": "CONCEPT",      "description": "Percentage of spend returned to the cardholder; never expires while account is open." },
  { "entityKey": "authorized-user",    "name": "Authorized User",       "short": "Auth. User",   "type": "CONCEPT",      "description": "Secondary cardholder whose rewards credit to the primary account holder." },
  { "entityKey": "no-annual-fee",      "name": "No Annual Fee",         "short": "No Ann. Fee",  "type": "FEATURE",      "description": "$0 yearly fee across all Chase Freedom family credit cards." },
  { "entityKey": "paperless-statements","name": "Paperless Statements", "short": "Paperless",    "type": "FEATURE",      "description": "Statements and notices delivered electronically instead of by mail." }
]
```

### 10.3 Relationships (`tenants/chase-freedom/seed/relationships.json`)

```json
[
  { "sourceKey": "jpmorgan",          "relType": "PARENT_OF",    "targetKey": "chase" },
  { "sourceKey": "chase",             "relType": "MEMBER_OF",    "targetKey": "fdic" },
  { "sourceKey": "chase",             "relType": "OWNS",         "targetKey": "chase-freedom" },
  { "sourceKey": "chase",             "relType": "OPERATES",     "targetKey": "chase-mobile-app" },
  { "sourceKey": "chase",             "relType": "LICENSED_FROM","targetKey": "emvco" },
  { "sourceKey": "chase-freedom",     "relType": "INCLUDES",     "targetKey": "freedom-unlimited" },
  { "sourceKey": "chase-freedom",     "relType": "INCLUDES",     "targetKey": "freedom-flex" },
  { "sourceKey": "chase-freedom",     "relType": "INCLUDES",     "targetKey": "freedom-rise" },
  { "sourceKey": "chase-freedom",     "relType": "EARNS",        "targetKey": "cash-back-rewards" },
  { "sourceKey": "chase-freedom",     "relType": "HAS_FEATURE",  "targetKey": "no-annual-fee" },
  { "sourceKey": "chase-freedom",     "relType": "OFFERS",       "targetKey": "pay-over-time" },
  { "sourceKey": "chase-freedom",     "relType": "OFFERS",       "targetKey": "cashback-moments" },
  { "sourceKey": "chase-freedom",     "relType": "SUPPORTS",     "targetKey": "authorized-user" },
  { "sourceKey": "cash-back-rewards", "relType": "REDEEMED_VIA", "targetKey": "ultimate-rewards" },
  { "sourceKey": "ultimate-rewards",  "relType": "INCLUDES",     "targetKey": "chase-travel" },
  { "sourceKey": "freedom-unlimited", "relType": "ISSUED_ON",    "targetKey": "visa" },
  { "sourceKey": "freedom-flex",      "relType": "ISSUED_ON",    "targetKey": "mastercard" },
  { "sourceKey": "freedom-rise",      "relType": "ISSUED_ON",    "targetKey": "visa" },
  { "sourceKey": "chase-mobile-app",  "relType": "SUPPORTS",     "targetKey": "digital-wallet" },
  { "sourceKey": "digital-wallet",    "relType": "INCLUDES",     "targetKey": "apple-pay" },
  { "sourceKey": "digital-wallet",    "relType": "INCLUDES",     "targetKey": "google-pay" },
  { "sourceKey": "chase-mobile-app",  "relType": "ENABLES",      "targetKey": "paperless-statements" }
]
```

### 10.4 Synonyms (`tenants/chase-freedom/seed/synonyms.json`)

```json
[
  { "entityKey": "chase",            "synonyms": ["Chase Bank", "JPMorgan Chase", "JPMC", "JPMorgan Chase & Co.", "JPMorgan Chase Bank N.A."] },
  { "entityKey": "chase-freedom",    "synonyms": ["Freedom Card", "Freedom Cards", "Freedom family", "Chase Freedom cards"] },
  { "entityKey": "cash-back-rewards","synonyms": ["Cash Back", "Cashback", "CB Rewards"] },
  { "entityKey": "ultimate-rewards", "synonyms": ["Ultimate Rewards", "UR Points", "UR", "Rewards Portal", "Chase Rewards"] },
  { "entityKey": "chase-mobile-app", "synonyms": ["Chase Mobile", "Chase App", "Mobile Banking App", "Chase banking app"] },
  { "entityKey": "freedom-unlimited","synonyms": ["Chase Freedom Unlimited", "CFU", "Freedom 1.5%"] },
  { "entityKey": "freedom-flex",     "synonyms": ["Chase Freedom Flex", "CFF", "Freedom 5%"] },
  { "entityKey": "freedom-rise",     "synonyms": ["Chase Freedom Rise", "Freedom Rise"] },
  { "entityKey": "no-annual-fee",    "synonyms": ["No AF", "$0 Annual Fee", "No yearly fee", "Annual Fee: $0", "no fee"] },
  { "entityKey": "digital-wallet",   "synonyms": ["Mobile Wallet", "Contactless Payment", "NFC payment", "tap to pay"] }
]
```

### 10.5 Page Templates (`tenants/chase-freedom/seed/templates.json`)

```json
[
  {
    "slug": "product-family-landing",
    "name": "Product Family Landing Page",
    "description": "Assembles all cards in the Freedom family with features and rewards chain",
    "cypher_query": "MATCH (pl:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' }) MATCH (pl)-[:INCLUDES { tenantId: $tenantId }]->(product:Entity { status: 'published' }) OPTIONAL MATCH (pl)-[:EARNS { tenantId: $tenantId }]->(reward:Entity) OPTIONAL MATCH (pl)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity) RETURN pl AS productLine, collect(DISTINCT product) AS products, collect(DISTINCT reward) AS rewards, collect(DISTINCT feature) AS features",
    "output_schema": { "productLine": "Entity", "products": "Entity[]", "rewards": "Entity[]", "features": "Entity[]" },
    "layout": { "hero": "productLine", "cards": "products", "rewards": "rewards", "features": "features" }
  },
  {
    "slug": "card-detail",
    "name": "Card Detail Page",
    "description": "Full single-card page with all connected data",
    "cypher_query": "MATCH (p:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' }) OPTIONAL MATCH (p)-[:ISSUED_ON { tenantId: $tenantId }]->(network:Entity) OPTIONAL MATCH (p)<-[:INCLUDES { tenantId: $tenantId }]-(family:Entity) OPTIONAL MATCH (family)-[:EARNS { tenantId: $tenantId }]->(reward:Entity) OPTIONAL MATCH (family)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity) RETURN p AS card, network, family, collect(DISTINCT reward) AS rewards, collect(DISTINCT feature) AS features",
    "output_schema": { "card": "Entity", "network": "Entity", "family": "Entity", "rewards": "Entity[]", "features": "Entity[]" },
    "layout": { "hero": "card", "network": "network", "rewards": "rewards", "features": "features" }
  },
  {
    "slug": "card-comparison",
    "name": "Card Comparison Page",
    "description": "Side-by-side comparison of all cards in the family",
    "cypher_query": "MATCH (pl:Entity { tenantId: $tenantId, id: $rootEntityId, status: 'published' })-[:INCLUDES { tenantId: $tenantId }]->(p:Entity { status: 'published' }) OPTIONAL MATCH (p)-[:ISSUED_ON { tenantId: $tenantId }]->(network:Entity) OPTIONAL MATCH (pl)-[:HAS_FEATURE { tenantId: $tenantId }]->(feature:Entity) RETURN pl AS productLine, collect(DISTINCT { card: p, network: network }) AS cards, collect(DISTINCT feature) AS sharedFeatures",
    "output_schema": { "productLine": "Entity", "cards": "{ card: Entity, network: Entity }[]", "sharedFeatures": "Entity[]" },
    "layout": { "columns": "cards", "rows": "sharedFeatures" }
  }
]
```

---

## 11. Bootstrap Script Specification (`scripts/bootstrap.sh`)

This script must be idempotent — safe to run multiple times.

```bash
#!/usr/bin/env bash
# Bootstraps the full local development environment
# Prerequisites: Docker, pnpm, Node.js 22

set -euo pipefail

echo "▶ KG-CMS Platform Bootstrap"

# 1. Copy env file if missing
[ -f .env ] || cp .env.example .env
echo "✓ .env ready"

# 2. Install all dependencies
pnpm install
echo "✓ Dependencies installed"

# 3. Start infrastructure (PostgreSQL, Redis, Neo4j)
docker-compose up -d postgres redis neo4j
echo "⏳ Waiting for services..."
sleep 10

# 4. Apply Neo4j constraints and indexes
npx ts-node scripts/neo4j-constraints.ts
echo "✓ Neo4j schema ready"

# 5. Start Directus (auto-runs schema on boot)
docker-compose up -d directus
sleep 8

# 6. Apply Directus schema snapshot
npx ts-node scripts/directus-schema.ts
echo "✓ Directus schema applied"

# 7. Seed entity types (shared across tenants)
npx ts-node scripts/seed-entity-types.ts
echo "✓ Entity types seeded"

# 8. Create and seed Chase Freedom tenant
npx ts-node scripts/create-tenant.ts --config tenants/chase-freedom/config.json
npx ts-node scripts/seed-tenant.ts   --tenant chase-freedom --dir tenants/chase-freedom/seed
echo "✓ Chase Freedom tenant seeded"

# 9. Start all services
docker-compose up -d graph-api-bridge ai-service webhook-worker delivery-web
echo "✓ All services started"

echo ""
echo "═══════════════════════════════════════════"
echo "  KG-CMS Platform is ready!"
echo "  Directus Studio : http://localhost:8055"
echo "  Graph API Bridge: http://localhost:3000"
echo "  Credit Card Site: http://localhost:3002/chase-freedom"
echo "  Neo4j Browser   : http://localhost:7474"
echo "═══════════════════════════════════════════"
```

---

## 12. Docker Compose (Local Dev)

```yaml
# docker-compose.yml
version: '3.9'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${DB_DATABASE}
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports: ["5432:5432"]
    volumes: ["postgres_data:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 5s; timeout: 5s; retries: 10

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass ${REDIS_PASSWORD:-}
    ports: ["6379:6379"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s; timeout: 3s; retries: 10

  neo4j:
    image: neo4j:5
    environment:
      NEO4J_AUTH: ${NEO4J_USER}/${NEO4J_PASSWORD}
      NEO4J_PLUGINS: '["apoc"]'
    ports: ["7474:7474", "7687:7687"]
    volumes: ["neo4j_data:/data"]

  directus:
    build: ./services/directus
    depends_on: [postgres, redis]
    env_file: .env
    ports: ["8055:8055"]
    volumes:
      - ./services/directus/extensions:/directus/extensions
      - directus_uploads:/directus/uploads

  graph-api-bridge:
    build: ./services/graph-api-bridge
    depends_on: [postgres, redis, neo4j]
    env_file: .env
    ports: ["3000:3000"]
    command: pnpm dev

  ai-service:
    build: ./services/ai-service
    env_file: .env
    ports: ["3001:3001"]
    command: pnpm dev

  webhook-worker:
    build: ./services/webhook-worker
    depends_on: [graph-api-bridge]
    env_file: .env
    command: pnpm dev

  delivery-web:
    build: ./apps/delivery-web
    depends_on: [graph-api-bridge]
    env_file: .env
    ports: ["3002:3002"]
    command: pnpm dev

volumes:
  postgres_data:
  neo4j_data:
  directus_uploads:
```

---

## 13. Adding a New Tenant (Multi-Tenancy Usage)

To add a second credit card website (e.g., Chase Sapphire):

```bash
# 1. Create tenant config
mkdir -p tenants/chase-sapphire/seed

cat > tenants/chase-sapphire/config.json << 'EOF'
{
  "slug": "chase-sapphire",
  "name": "Chase Sapphire Cards",
  "config": {
    "primaryColor": "#1A1A2E",
    "accentColor": "#4285F4",
    "defaultTemplate": "product-family-landing"
  }
}
EOF

# 2. Create seed data files (entities.json, relationships.json, synonyms.json, templates.json)
# ... populate these with Chase Sapphire entities ...

# 3. Run the seeder
npx ts-node scripts/create-tenant.ts --config tenants/chase-sapphire/config.json
npx ts-node scripts/seed-tenant.ts --tenant chase-sapphire --dir tenants/chase-sapphire/seed

# 4. Access the new site immediately
# http://localhost:3002/chase-sapphire
```

No code changes required — the delivery app routes dynamically by tenant slug.
The new tenant's entities, relationships, and templates are isolated in both
PostgreSQL and Neo4j by `tenantId`.

---

## 14. GCP Infrastructure (Terraform)

The `infra/` directory must define these GCP resources. Use Terraform modules.

### Required Resources

```hcl
# infra/main.tf — outline

module "networking" {
  # VPC: kg-cms-vpc (10.0.0.0/16)
  # Subnet: services (10.0.1.0/24)
  # Serverless VPC Connector for Cloud Run → private services
  # Cloud NAT for outbound internet from Cloud Run
}

module "cloud_sql" {
  # PostgreSQL 16, db-n1-standard-2
  # Private IP only (10.0.1.10)
  # Automated backups, 7-day PITR
  # HA replica in same region
}

module "memorystore" {
  # Redis 7, 1GB Basic tier
  # Private IP (10.0.1.20)
  # AUTH enabled, TLS in transit
}

module "pubsub" {
  # Topics: kg-entity-events, kg-sync-results, kg-rebuild-triggers, kg-ai-jobs
  # Subscriptions: kg-bridge-sub, kg-worker-sub
  # Dead-letter topics for each
  # Retention: 7 days
}

module "cloud_run" {
  # Services: directus, graph-api-bridge, ai-service, delivery-web, webhook-worker
  # All: min_instances=1 except ai-service (0)
  # All: attached to Serverless VPC Connector
  # All: secrets injected from Secret Manager
  # All: Cloud Run Service Accounts with minimal IAM
}

module "storage" {
  # gs://kg-cms-assets-prod — Directus media uploads
  # gs://kg-cms-static-prod — Static HTML output
  # Both: multi-region, SSE-KMS, Lifecycle rules
}

module "cdn" {
  # Cloud CDN backend for Cloud Storage (static)
  # Cloud CDN backend for delivery-web Cloud Run
  # Global Load Balancer with managed SSL
  # Cloud Armor policy: OWASP CRS, rate limit 100 req/s per IP
}

module "artifact_registry" {
  # Docker repo: kg-cms-services
  # Vulnerability scanning enabled
}

module "secret_manager" {
  # Secrets: db-password, neo4j-password, redis-password,
  #          directus-secret, jwt-secret, anthropic-api-key
  # Each Cloud Run service account granted secretAccessor only for its secrets
}

module "monitoring" {
  # Uptime checks for each Cloud Run service
  # Alert policies: P99 > 500ms, error rate > 1%
  # Log sink to BigQuery for analytics
  # Dashboard: graph sync lag, cache hit rate, entity publish rate
}
```

### Terraform Variables (`infra/variables.tf`)

```hcl
variable "project_id"         { type = string }
variable "region"             { type = string; default = "us-central1" }
variable "environment"        { type = string; default = "prod" }
variable "db_tier"            { type = string; default = "db-n1-standard-2" }
variable "neo4j_connection_uri"{ type = string; sensitive = true }
variable "anthropic_api_key"  { type = string; sensitive = true }
variable "alert_email"        { type = string }
variable "domain"             { type = string; description = "Base domain for the platform" }
```

---

## 15. Implementation Phases — Ordered Task List

Claude Code should complete tasks in this order. Each phase ends with a validation step.

### Phase 1 — Repository Scaffold (DO FIRST)

- [ ] 1.1 Create root `package.json` with pnpm workspaces config
- [ ] 1.2 Create `pnpm-workspace.yaml` listing all packages
- [ ] 1.3 Create `turbo.json` with build/dev/test pipelines
- [ ] 1.4 Create `.gitignore` (node_modules, .env, dist, .next, *.pptx)
- [ ] 1.5 Create `.env.example` with all variables from §3
- [ ] 1.6 Create `packages/graph-types/` with TypeScript interfaces for all entities
- [ ] 1.7 Create `packages/graph-client/` with isomorphic API client
- [ ] 1.8 Create shared ESLint + Prettier config at root

**Validate:** `pnpm install` completes without errors. `pnpm build` in graph-types produces output.

### Phase 2 — Infrastructure & Local Dev

- [ ] 2.1 Create `docker-compose.yml` exactly as specified in §12
- [ ] 2.2 Create `infra/` Terraform structure with all modules from §14
- [ ] 2.3 Create `scripts/neo4j-constraints.ts` applying all constraints from §6.3
- [ ] 2.4 Create `scripts/bootstrap.sh` exactly as specified in §11

**Validate:** `docker-compose up -d` starts all 4 infrastructure services. Neo4j browser accessible at :7474.

### Phase 3 — Directus CMS

- [ ] 3.1 Create `services/directus/Dockerfile` (FROM directus/directus:11)
- [ ] 3.2 Create Directus schema snapshot YAML with all 7 collections from §5.1
- [ ] 3.3 Create `scripts/directus-schema.ts` to apply the snapshot
- [ ] 3.4 Configure the 5 roles with access policies from §5.2
- [ ] 3.5 Configure webhooks pointing to Graph API Bridge from §5.3
- [ ] 3.6 Create `scripts/seed-entity-types.ts` seeding the 7 entity types
- [ ] 3.7 Create `scripts/create-tenant.ts` CLI script
- [ ] 3.8 Create `scripts/seed-tenant.ts` CLI script reading from `tenants/*/seed/`

**Validate:** Directus Studio accessible at :8055. Login works. All 7 collections visible. Chase Freedom tenant seeded with 22 entities.

### Phase 4 — Graph API Bridge

- [ ] 4.1 Scaffold Fastify app in `services/graph-api-bridge/src/index.ts`
- [ ] 4.2 Implement Neo4j client with connection pool and retry logic
- [ ] 4.3 Implement all Cypher query templates from §7.4
- [ ] 4.4 Implement all route handlers from §7.1 and §7.2
- [ ] 4.5 Implement Pub/Sub subscriber for Directus events
- [ ] 4.6 Implement `sync.ts` — idempotent MERGE from Directus payload to Neo4j
- [ ] 4.7 Implement Redis caching middleware on all GET routes (TTL: 5 min entity, 24h synonyms)
- [ ] 4.8 Implement JWT auth middleware
- [ ] 4.9 Implement tenant middleware (extract tenantId from path, validate against db)
- [ ] 4.10 Implement `webhook-worker` service to handle CDN invalidation

**Validate:** 
```bash
curl http://localhost:3000/api/chase-freedom/traverse/chase-freedom
# Returns: { root: {...}, nodes: [...], edges: [...] }

curl "http://localhost:3000/api/chase-freedom/synonyms/resolve?term=CFU"
# Returns: { entity: { name: "Freedom Unlimited", ... } }

curl "http://localhost:3000/api/chase-freedom/render/product-family-landing?rootEntityId=<uuid>"
# Returns: { productLine: {...}, products: [...], rewards: [...], features: [...] }
```

### Phase 5 — AI Service

- [ ] 5.1 Scaffold Fastify app in `services/ai-service/src/index.ts`
- [ ] 5.2 Implement entity extraction route with prompt from §8.1
- [ ] 5.3 Implement synonym suggestion route with prompt from §8.2
- [ ] 5.4 Implement compliance check route with prompt from §8.3
- [ ] 5.5 Implement description generation route
- [ ] 5.6 Add structured output parsing (strip markdown, validate JSON)
- [ ] 5.7 Add error handling for Claude API failures (retry + fallback)

**Validate:**
```bash
curl -X POST http://localhost:3001/extract \
  -H "Content-Type: application/json" \
  -d '{ "tenantId": "chase-freedom", "text": "The Sapphire Preferred card earns 3x on dining and travel." }'
# Returns: { proposedEntities: [...], proposedRelationships: [...] }
```

### Phase 6 — Graph Editor Extension

- [ ] 6.1 Scaffold Directus Module extension in `services/directus/extensions/graph-editor/`
- [ ] 6.2 Implement `ForceCanvas.vue` — D3 force-directed graph with zoom/pan/drag
- [ ] 6.3 Implement `NodeInspector.vue` — slide-over panel for entity edit
- [ ] 6.4 Implement `TypeFilter.vue` — filter by entity type with color legend
- [ ] 6.5 Implement `AiPanel.vue` — paste text → call AI Service → show diff overlay
- [ ] 6.6 Implement `useGraph.ts` composable — fetch entities/relationships from Directus
- [ ] 6.7 Implement `useAI.ts` composable — extraction call + diff logic
- [ ] 6.8 Register extension in Directus; verify it appears in Studio sidebar

**Validate:** Log into Directus Studio → click "Graph Editor" in sidebar → see Chase Freedom graph rendered as interactive force canvas.

### Phase 7 — Next.js Delivery App

- [ ] 7.1 Scaffold Next.js 15 app with TypeScript, Tailwind CSS, App Router
- [ ] 7.2 Implement `lib/tenant.ts` — resolve tenant from path or domain
- [ ] 7.3 Implement `lib/graph-client.ts` — typed API client for Graph API Bridge
- [ ] 7.4 Implement `[tenant]/layout.tsx` — brand-injected shell
- [ ] 7.5 Implement `[tenant]/page.tsx` — product family landing (calls product-family-landing template)
- [ ] 7.6 Implement `[tenant]/[slug]/page.tsx` — card detail page
- [ ] 7.7 Implement `[tenant]/compare/page.tsx` — comparison tool
- [ ] 7.8 Implement `TenantHeader` component with navigation links
- [ ] 7.9 Implement `CardHero`, `CardGrid`, `CardDetail`, `CardComparison` components
- [ ] 7.10 Implement `FeatureBadge`, `RewardsChain`, `EntityCard` graph components
- [ ] 7.11 Implement ISR with `revalidate = 60` and webhook-triggered revalidation route
- [ ] 7.12 Implement JSON-LD structured data generation from entity properties
- [ ] 7.13 Apply Chase Freedom brand tokens to the site theme

**Validate:**
- `http://localhost:3002/chase-freedom` — renders product family landing showing Freedom Unlimited, Flex, Rise
- `http://localhost:3002/chase-freedom/freedom-unlimited` — renders full card detail page
- `http://localhost:3002/chase-freedom/compare` — renders comparison table
- `view-source:` on any page — JSON-LD `<script type="application/ld+json">` is present

### Phase 8 — End-to-End Test

- [ ] 8.1 Publish a new entity in Directus → verify it appears in Neo4j within 10 seconds
- [ ] 8.2 Change an entity description in Directus → verify page updates within 60 seconds
- [ ] 8.3 Add a new synonym in Directus → verify `/synonyms/resolve` returns it
- [ ] 8.4 Use the AI extraction panel → paste text → approve entity → verify it appears in graph canvas
- [ ] 8.5 Navigate to `/chase-freedom` → inspect network → verify CDN cache headers
- [ ] 8.6 Add a second tenant via CLI → verify it has a working delivery URL

---

## 16. Code Style and Quality Requirements

- **TypeScript strict mode** on all packages (`"strict": true` in tsconfig)
- **No `any` types** — use `unknown` and runtime validation (Zod) for external data
- **All async functions** must handle errors explicitly — no unhandled rejections
- **All Cypher queries** must include `{ tenantId: $tenantId }` — enforced by code review
- **No secrets in code** — always read from environment variables or Secret Manager
- **All API endpoints** must have request/response type definitions in `packages/graph-types`
- **Logging**: Use structured JSON logging (pino) with `tenantId` in every log entry
- **Tests**: Every route handler must have at least one Vitest unit test
- **Docker**: All services must run identically in Docker as they do locally

---

## 17. Known Constraints and Decisions

| Decision | Rationale |
|---|---|
| Directus over custom CMS | Saves 4–6 months; built-in RBAC, audit, versioning, REST+GraphQL |
| Neo4j property-based tenancy | Simpler than database-per-tenant; good performance with composite indexes |
| Single Next.js app, path-based routing | Avoids managing N deployments; custom domains added as middleware later |
| Fastify over Express | 2x throughput; native TypeScript; schema validation built-in |
| pnpm + Turborepo | Strict dependency isolation; parallel builds; caching across CI |
| APOC plugin in Neo4j | Required for `apoc.create.addLabels` to set dynamic type labels |
| All stateful services private | No Cloud Run service has a public URL except delivery-web and directus |

---

## 18. What Success Looks Like

At the end of Phase 8, you should be able to:

1. Open `http://localhost:8055` → log in as `admin@example.com` → see Directus Studio with all Chase Freedom entities in the Graph Editor
2. Open `http://localhost:3002/chase-freedom` → see a working credit card website with the Freedom family cards
3. Edit the description of "Freedom Unlimited" in Directus → publish → refresh the website → see the new description
4. Run `npx ts-node scripts/create-tenant.ts --config tenants/some-other-tenant/config.json` → immediately access `http://localhost:3002/some-other-tenant`
5. Paste text about a new card product into the AI panel in Directus → see proposed entities extracted and merged into the graph

This is a production-ready platform. Treat every implementation decision with production quality.
