# KG-CMS Platform

A multi-tenant, knowledge graph-based CMS platform on GCP. Content is modelled
once as canonical entities and relationships in **Neo4j**, authored in
**Directus 11**, served through a **Graph API Bridge** (Fastify), and rendered
by a **Next.js 15** delivery app. Ships with a complete example tenant: the
**Chase Freedom** credit card family website.

> Full specification: [Claude.md](./Claude.md)

## Architecture

```
Directus 11 (authoring + RBAC + graph editor extension)
    │  webhooks (flows)
    ▼
Graph API Bridge (Fastify) ── Redis cache ── Cloud Pub/Sub ── webhook-worker
    │  Cypher (tenant-scoped)                                     │
    ▼                                                             ▼
Neo4j AuraDB (entities / relationships / synonyms)      Next.js ISR revalidation
    ▲
    │  /extract, /synonyms, /compliance, /generate
AI Service (Claude API wrapper)
```

## Monorepo layout

| Path | What it is |
|---|---|
| `packages/graph-types` | Shared TypeScript types (entities, relationships, templates, API contracts) |
| `packages/graph-client` | Isomorphic client for the Graph API Bridge |
| `packages/ui-tokens` | Shared design tokens + entity-type palette |
| `services/graph-api-bridge` | Traversal / render / synonyms / gaps / extract API over Neo4j |
| `services/ai-service` | Claude wrapper: extraction, synonyms, compliance, generation |
| `services/webhook-worker` | Pub/Sub consumer: entity sync + ISR/CDN invalidation |
| `services/directus` | Directus container, schema snapshot, graph-editor Vue extension |
| `apps/delivery-web` | Multi-tenant Next.js 15 delivery app (SSG/SSR/ISR) |
| `tenants/chase-freedom` | Example tenant: 22 entities, 23 relationships, synonyms, templates |
| `scripts/` | bootstrap, Neo4j constraints, Directus schema/roles, tenant CLIs |
| `infra/` | Terraform for GCP (Cloud Run, Cloud SQL, Memorystore, Pub/Sub, CDN…) |

## Quickstart (local)

Prerequisites: Docker, pnpm 9+, Node.js 22.

```bash
./scripts/bootstrap.sh
```

Then open:

- Directus Studio — http://localhost:8055
- Graph API Bridge — http://localhost:3000
- Chase Freedom site — http://localhost:3002/chase-freedom
- Neo4j Browser — http://localhost:7474

Try the API:

```bash
curl http://localhost:3000/api/chase-freedom/traverse/chase-freedom
curl "http://localhost:3000/api/chase-freedom/synonyms/resolve?term=CFU"
curl "http://localhost:3000/api/chase-freedom/render/product-family-landing?rootEntityId=chase-freedom"
```

## Adding a tenant

```bash
pnpm exec tsx scripts/create-tenant.ts --config tenants/<slug>/config.json
pnpm exec tsx scripts/seed-tenant.ts   --tenant <slug> --dir tenants/<slug>/seed
# → http://localhost:3002/<slug>
```

No code changes required — the delivery app routes dynamically by tenant slug,
and tenant isolation is enforced by `tenantId` in every Cypher query, Redis
key, and Directus access policy.

## Development

```bash
pnpm install       # install all workspaces
pnpm build         # turbo build (packages, services, extension, delivery app)
pnpm test          # vitest suites (bridge routes, AI routes, worker, clients)
pnpm typecheck     # strict TS across the monorepo
```
