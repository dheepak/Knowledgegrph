#!/usr/bin/env bash
# Bootstraps the full local development environment — see CLAUDE.md §11
# Prerequisites: Docker, pnpm, Node.js 22
# Idempotent — safe to run multiple times.

set -euo pipefail
cd "$(dirname "$0")/.."

echo "▶ KG-CMS Platform Bootstrap"

# 1. Copy env file if missing
[ -f .env ] || cp .env.example .env
echo "✓ .env ready"

# 2. Install all dependencies
pnpm install
echo "✓ Dependencies installed"

# 3. Build shared packages (types, client, tokens)
pnpm --filter "@kg-cms/graph-types" --filter "@kg-cms/graph-client" --filter "@kg-cms/ui-tokens" build
echo "✓ Shared packages built"

# 4. Start infrastructure (PostgreSQL, Redis, Neo4j)
docker compose up -d postgres redis neo4j
echo "⏳ Waiting for services..."
sleep 10

# 5. Apply Neo4j constraints and indexes
pnpm exec tsx scripts/neo4j-constraints.ts
echo "✓ Neo4j schema ready"

# 6. Start Directus (auto-runs schema on boot)
docker compose up -d directus
echo "⏳ Waiting for Directus..."
until curl -sf http://localhost:8055/server/health > /dev/null 2>&1; do sleep 2; done

# 7. Apply Directus schema snapshot
pnpm exec tsx scripts/directus-schema.ts
echo "✓ Directus schema applied"

# 7b. Configure roles + webhook flow
pnpm exec tsx scripts/directus-setup.ts
echo "✓ Directus roles + webhooks configured"

# 8. Seed entity types (shared across tenants)
pnpm exec tsx scripts/seed-entity-types.ts
echo "✓ Entity types seeded"

# 9. Create and seed Chase Freedom tenant
pnpm exec tsx scripts/create-tenant.ts --config tenants/chase-freedom/config.json
pnpm exec tsx scripts/seed-tenant.ts   --tenant chase-freedom --dir tenants/chase-freedom/seed
echo "✓ Chase Freedom tenant seeded"

# 10. Start all services
docker compose up -d graph-api-bridge ai-service webhook-worker delivery-web
echo "✓ All services started"

echo ""
echo "═══════════════════════════════════════════"
echo "  KG-CMS Platform is ready!"
echo "  Directus Studio : http://localhost:8055"
echo "  Graph API Bridge: http://localhost:3000"
echo "  Credit Card Site: http://localhost:3002/chase-freedom"
echo "  Neo4j Browser   : http://localhost:7474"
echo "═══════════════════════════════════════════"
