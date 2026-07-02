/**
 * Configure Directus access control and webhooks (CLAUDE.md §5.2 / §5.3):
 *
 *  1. Adds a `tenant_id` field to directus_users (tenant assignment)
 *  2. Creates the 5 roles (Viewer / Editor / Reviewer / Publisher / Admin)
 *     each backed by a policy whose permissions are tenant-scoped via
 *     { tenant_id: { _eq: "$CURRENT_USER.tenant_id" } }
 *  3. Creates a Flow that POSTs create/update/delete events on
 *     kg_entities / kg_relationships / kg_synonyms to the Graph API Bridge
 *     webhook proxy (which republishes to Cloud Pub/Sub)
 *
 * Idempotent — looks up each object by name before creating.
 */
import { DirectusClient } from './lib/directus.js';
import { env } from './lib/env.js';

const TENANT_FILTER = { tenant_id: { _eq: '$CURRENT_USER.tenant_id' } };
const PUBLISHED = { _and: [TENANT_FILTER, { status: { _eq: 'published' } }] };
const DRAFT_ONLY = { _and: [TENANT_FILTER, { status: { _eq: 'draft' } }] };

type Perm = {
  collection: string;
  action: 'create' | 'read' | 'update' | 'delete';
  permissions?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  fields?: string[];
};

function crud(collection: string, filter: Record<string, unknown>): Perm[] {
  return (['create', 'read', 'update', 'delete'] as const).map((action) => ({
    collection,
    action,
    permissions: action === 'create' ? undefined : filter,
  }));
}

/** §5.2 role/permission matrix. */
const ROLE_POLICIES: Record<string, Perm[]> = {
  'KG Viewer': [
    { collection: 'kg_tenants', action: 'read', permissions: { id: { _eq: '$CURRENT_USER.tenant_id' } } },
    { collection: 'kg_entities', action: 'read', permissions: PUBLISHED },
    { collection: 'kg_relationships', action: 'read', permissions: PUBLISHED },
    { collection: 'kg_synonyms', action: 'read', permissions: TENANT_FILTER },
    { collection: 'kg_templates', action: 'read', permissions: { status: { _eq: 'published' } } },
    { collection: 'kg_entity_types', action: 'read' },
  ],
  'KG Editor': [
    { collection: 'kg_tenants', action: 'read' },
    ...crud('kg_entities', DRAFT_ONLY).map((p) =>
      p.action === 'create' || p.action === 'update'
        ? { ...p, validation: { status: { _in: ['draft'] } } }
        : p,
    ),
    ...crud('kg_relationships', DRAFT_ONLY),
    ...crud('kg_synonyms', TENANT_FILTER),
    { collection: 'kg_templates', action: 'read' },
    { collection: 'kg_entity_types', action: 'read' },
  ],
  'KG Reviewer': [
    { collection: 'kg_tenants', action: 'read' },
    ...crud('kg_entities', TENANT_FILTER).map((p) =>
      p.action === 'create' || p.action === 'update'
        ? { ...p, validation: { status: { _in: ['draft', 'in_review'] } } }
        : p,
    ),
    ...crud('kg_relationships', TENANT_FILTER),
    ...crud('kg_synonyms', TENANT_FILTER),
    { collection: 'kg_templates', action: 'read' },
    { collection: 'kg_entity_types', action: 'read' },
  ],
  'KG Publisher': [
    { collection: 'kg_tenants', action: 'read' },
    ...crud('kg_entities', TENANT_FILTER),
    ...crud('kg_relationships', TENANT_FILTER),
    ...crud('kg_synonyms', TENANT_FILTER),
    ...crud('kg_templates', TENANT_FILTER),
    { collection: 'kg_entity_types', action: 'read' },
  ],
  'KG Admin': [
    ...crud('kg_tenants', { id: { _eq: '$CURRENT_USER.tenant_id' } }),
    ...crud('kg_entities', TENANT_FILTER),
    ...crud('kg_relationships', TENANT_FILTER),
    ...crud('kg_synonyms', TENANT_FILTER),
    ...crud('kg_templates', TENANT_FILTER),
    { collection: 'kg_entity_types', action: 'read' },
  ],
};

async function ensureUserTenantField(directus: DirectusClient): Promise<void> {
  try {
    await directus.request('GET', '/fields/directus_users/tenant_id');
    console.log('✓ directus_users.tenant_id exists');
  } catch {
    await directus.request('POST', '/fields/directus_users', {
      field: 'tenant_id',
      type: 'uuid',
      meta: { interface: 'select-dropdown-m2o', special: ['m2o'], note: 'Tenant this user belongs to' },
      schema: { is_nullable: true, foreign_key_table: 'kg_tenants', foreign_key_column: 'id' },
    });
    console.log('✓ Added tenant_id to directus_users');
  }
}

async function ensureRoles(directus: DirectusClient): Promise<void> {
  for (const [roleName, perms] of Object.entries(ROLE_POLICIES)) {
    let policy = await directus
      .findOneSystem<{ id: string }>('/policies', { name: { _eq: `${roleName} Policy` } })
      .catch(() => null);
    if (!policy) {
      policy = await directus.request<{ id: string }>('POST', '/policies', {
        name: `${roleName} Policy`,
        app_access: true,
      });
      for (const perm of perms) {
        await directus.request('POST', '/permissions', {
          policy: policy.id,
          collection: perm.collection,
          action: perm.action,
          permissions: perm.permissions ?? {},
          validation: perm.validation ?? {},
          fields: perm.fields ?? ['*'],
        });
      }
    }

    const existingRole = await directus
      .findOneSystem<{ id: string }>('/roles', { name: { _eq: roleName } })
      .catch(() => null);
    if (!existingRole) {
      await directus.request('POST', '/roles', {
        name: roleName,
        icon: 'badge',
        policies: [{ policy: policy.id }],
      });
      console.log(`✓ Role "${roleName}" created`);
    } else {
      console.log(`✓ Role "${roleName}" exists`);
    }
  }
}

async function ensureWebhookFlow(directus: DirectusClient): Promise<void> {
  const flowName = 'KG → Graph API Bridge sync';
  const existing = await directus
    .findOneSystem<{ id: string }>('/flows', { name: { _eq: flowName } })
    .catch(() => null);
  if (existing) {
    console.log('✓ Webhook flow exists');
    return;
  }

  const bridgeUrl = env('BRIDGE_URL', 'http://graph-api-bridge:3000');
  const flow = await directus.request<{ id: string }>('POST', '/flows', {
    name: flowName,
    icon: 'sync_alt',
    status: 'active',
    trigger: 'event',
    accountability: 'all',
    options: {
      type: 'action',
      scope: ['items.create', 'items.update', 'items.delete'],
      collections: ['kg_entities', 'kg_relationships', 'kg_synonyms'],
    },
  });

  const operation = await directus.request<{ id: string }>('POST', '/operations', {
    flow: flow.id,
    name: 'POST to bridge webhook proxy',
    key: 'post_bridge',
    type: 'request',
    position_x: 19,
    position_y: 1,
    options: {
      method: 'POST',
      url: `${bridgeUrl}/webhook/directus`,
      headers: [{ header: 'Content-Type', value: 'application/json' }],
      body: '{{$trigger}}',
    },
  });

  await directus.request('PATCH', `/flows/${flow.id}`, { operation: operation.id });
  console.log('✓ Webhook flow created → ' + bridgeUrl + '/webhook/directus');
}

async function main(): Promise<void> {
  const directus = new DirectusClient();
  await directus.login();
  await ensureUserTenantField(directus);
  await ensureRoles(directus);
  await ensureWebhookFlow(directus);
  console.log('✓ Directus roles + webhooks configured');
}

main().catch((error) => {
  console.error('✗ directus-setup failed:', error);
  process.exitCode = 1;
});
