<template>
  <private-view title="Graph Editor">
    <template #actions>
      <select v-model="graph.selectedTenant.value" class="tenant-select" @change="reload">
        <option v-for="t in graph.tenants.value" :key="t.id" :value="t.id">
          {{ t.name }}
        </option>
      </select>
      <button class="ai-toggle" @click="aiOpen = !aiOpen">✨ AI</button>
    </template>

    <div class="graph-editor">
      <div class="toolbar">
        <TypeFilter
          :entity-types="graph.entityTypes.value"
          :active-types="graph.activeTypes.value"
          @toggle="graph.toggleType"
        />
        <span v-if="graph.loading.value" class="status">Loading…</span>
        <span v-else class="status">
          {{ graph.visibleNodes.value.length }} entities ·
          {{ graph.visibleLinks.value.length }} relationships
        </span>
      </div>

      <p v-if="graph.error.value" class="error">{{ graph.error.value }}</p>

      <div class="canvas-wrap">
        <ForceCanvas
          :nodes="graph.visibleNodes.value"
          :links="graph.visibleLinks.value"
          :entity-types="graph.entityTypes.value"
          :selected-id="selected?.id ?? null"
          @select="selected = $event"
        />

        <NodeInspector
          v-if="selected && !aiOpen"
          :node="selected"
          :entity-types="graph.entityTypes.value"
          @close="selected = null"
          @save="onSave"
        />

        <AiPanel
          v-if="aiOpen"
          :tenant-slug="selectedTenantSlug"
          :nodes="graph.nodes.value"
          @close="aiOpen = false"
          @apply="onApplyProposals"
        />
      </div>
    </div>
  </private-view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import ForceCanvas from './components/ForceCanvas.vue';
import NodeInspector from './components/NodeInspector.vue';
import TypeFilter from './components/TypeFilter.vue';
import AiPanel from './components/AiPanel.vue';
import { useGraph, type GraphNode } from './composables/useGraph.js';

const graph = useGraph();
const selected = ref<GraphNode | null>(null);
const aiOpen = ref(false);

const selectedTenantSlug = computed(() => {
  const tenant = graph.tenants.value.find((t) => t.id === graph.selectedTenant.value);
  return tenant?.slug ?? '';
});

async function reload(): Promise<void> {
  selected.value = null;
  await graph.loadGraph();
}

async function onSave(id: string, patch: Partial<GraphNode>): Promise<void> {
  await graph.saveEntity(id, patch);
  selected.value = null;
}

async function onApplyProposals(
  entities: { entityKey: string; name: string; short: string; type: string; description: string }[],
  relationships: { sourceKey: string; targetKey: string; relType: string }[],
): Promise<void> {
  for (const entity of entities) {
    await graph.createEntity({ ...entity, status: 'draft' });
  }
  const byKey = new Map(graph.nodes.value.map((n) => [n.entityKey, n.id]));
  for (const rel of relationships) {
    const sourceId = byKey.get(rel.sourceKey);
    const targetId = byKey.get(rel.targetKey);
    if (sourceId && targetId) {
      await graph.createRelationship(sourceId, targetId, rel.relType);
    }
  }
  aiOpen.value = false;
}

onMounted(async () => {
  await graph.loadTenants();
  await graph.loadGraph();
});
</script>

<style scoped>
.graph-editor {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 120px);
  padding: 0 16px 16px;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
}
.status {
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
}
.error {
  color: #dc2626;
  font-size: 13px;
  padding: 8px 0;
}
.canvas-wrap {
  position: relative;
  flex: 1;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
}
.tenant-select {
  padding: 6px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
}
.ai-toggle {
  margin-left: 8px;
  padding: 6px 12px;
  border: none;
  border-radius: 6px;
  background: var(--theme--primary, #006dae);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
</style>
