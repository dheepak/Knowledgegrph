import { computed, ref, Ref } from 'vue';
import { useApi } from '@directus/extensions-sdk';

export interface GraphNode {
  id: string;
  entityKey: string;
  name: string;
  short: string;
  type: string;
  description: string;
  status: string;
  // d3-force mutates these at runtime
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphLink {
  id: string;
  source: string | GraphNode;
  target: string | GraphNode;
  relType: string;
}

export interface EntityTypeMeta {
  id: string;
  label: string;
  color: string;
  icon: string;
  default_radius: number;
}

export interface TenantOption {
  id: string;
  slug: string;
  name: string;
}

interface UseGraph {
  tenants: Ref<TenantOption[]>;
  selectedTenant: Ref<string | null>;
  nodes: Ref<GraphNode[]>;
  links: Ref<GraphLink[]>;
  entityTypes: Ref<EntityTypeMeta[]>;
  activeTypes: Ref<Set<string>>;
  visibleNodes: Ref<GraphNode[]>;
  visibleLinks: Ref<GraphLink[]>;
  loading: Ref<boolean>;
  error: Ref<string | null>;
  loadTenants: () => Promise<void>;
  loadGraph: () => Promise<void>;
  saveEntity: (id: string, patch: Partial<GraphNode>) => Promise<void>;
  createEntity: (entity: Omit<GraphNode, 'id'>) => Promise<GraphNode>;
  createRelationship: (sourceId: string, targetId: string, relType: string) => Promise<void>;
  toggleType: (type: string) => void;
}

/** Fetch entities + relationships from Directus and expose d3-ready graph data. */
export function useGraph(): UseGraph {
  const api = useApi();

  const tenants = ref<TenantOption[]>([]);
  const selectedTenant = ref<string | null>(null);
  const nodes = ref<GraphNode[]>([]);
  const links = ref<GraphLink[]>([]);
  const entityTypes = ref<EntityTypeMeta[]>([]);
  const activeTypes = ref<Set<string>>(new Set());
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function loadTenants(): Promise<void> {
    const res = await api.get('/items/kg_tenants', {
      params: { fields: ['id', 'slug', 'name'], filter: { status: { _eq: 'active' } } },
    });
    tenants.value = res.data.data;
    if (!selectedTenant.value && tenants.value.length > 0) {
      selectedTenant.value = tenants.value[0].id;
    }
  }

  async function loadGraph(): Promise<void> {
    if (!selectedTenant.value) return;
    loading.value = true;
    error.value = null;
    try {
      const [typesRes, entitiesRes, relsRes] = await Promise.all([
        api.get('/items/kg_entity_types', { params: { limit: -1 } }),
        api.get('/items/kg_entities', {
          params: {
            limit: -1,
            filter: {
              tenant_id: { _eq: selectedTenant.value },
              status: { _neq: 'archived' },
            },
            fields: ['id', 'entity_key', 'name', 'short', 'type', 'description', 'status'],
          },
        }),
        api.get('/items/kg_relationships', {
          params: {
            limit: -1,
            filter: {
              tenant_id: { _eq: selectedTenant.value },
              status: { _neq: 'archived' },
            },
            fields: ['id', 'source_entity', 'target_entity', 'rel_type'],
          },
        }),
      ]);

      entityTypes.value = typesRes.data.data;
      if (activeTypes.value.size === 0) {
        activeTypes.value = new Set(entityTypes.value.map((t) => t.id));
      }

      nodes.value = entitiesRes.data.data.map(
        (e: Record<string, string>): GraphNode => ({
          id: e.id,
          entityKey: e.entity_key,
          name: e.name,
          short: e.short || e.name,
          type: e.type,
          description: e.description ?? '',
          status: e.status,
        }),
      );

      const nodeIds = new Set(nodes.value.map((n) => n.id));
      links.value = relsRes.data.data
        .filter(
          (r: Record<string, string>) =>
            nodeIds.has(r.source_entity) && nodeIds.has(r.target_entity),
        )
        .map(
          (r: Record<string, string>): GraphLink => ({
            id: r.id,
            source: r.source_entity,
            target: r.target_entity,
            relType: r.rel_type,
          }),
        );
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load graph';
    } finally {
      loading.value = false;
    }
  }

  async function saveEntity(id: string, patch: Partial<GraphNode>): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.short !== undefined) payload.short = patch.short;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.type !== undefined) payload.type = patch.type;
    await api.patch(`/items/kg_entities/${id}`, payload);
    await loadGraph();
  }

  async function createEntity(entity: Omit<GraphNode, 'id'>): Promise<GraphNode> {
    const res = await api.post('/items/kg_entities', {
      tenant_id: selectedTenant.value,
      entity_key: entity.entityKey,
      name: entity.name,
      short: entity.short,
      type: entity.type,
      description: entity.description,
      status: entity.status || 'draft',
    });
    await loadGraph();
    return { ...entity, id: res.data.data.id };
  }

  async function createRelationship(
    sourceId: string,
    targetId: string,
    relType: string,
  ): Promise<void> {
    await api.post('/items/kg_relationships', {
      tenant_id: selectedTenant.value,
      source_entity: sourceId,
      target_entity: targetId,
      rel_type: relType,
      status: 'draft',
    });
    await loadGraph();
  }

  function toggleType(type: string): void {
    const next = new Set(activeTypes.value);
    if (next.has(type)) next.delete(type);
    else next.add(type);
    activeTypes.value = next;
  }

  const visibleNodes = computed(() => nodes.value.filter((n) => activeTypes.value.has(n.type)));
  const visibleLinks = computed(() => {
    const visible = new Set(visibleNodes.value.map((n) => n.id));
    return links.value.filter((l) => {
      const s = typeof l.source === 'string' ? l.source : l.source.id;
      const t = typeof l.target === 'string' ? l.target : l.target.id;
      return visible.has(s) && visible.has(t);
    });
  });

  return {
    tenants,
    selectedTenant,
    nodes,
    links,
    entityTypes,
    activeTypes,
    visibleNodes,
    visibleLinks,
    loading,
    error,
    loadTenants,
    loadGraph,
    saveEntity,
    createEntity,
    createRelationship,
    toggleType,
  };
}
