<template>
  <aside class="node-inspector">
    <header>
      <h2>{{ draft.name || 'Entity' }}</h2>
      <button class="close" @click="$emit('close')">✕</button>
    </header>

    <label>
      <span>Name</span>
      <input v-model="draft.name" type="text" />
    </label>

    <label>
      <span>Short label</span>
      <input v-model="draft.short" type="text" />
    </label>

    <label>
      <span>Type</span>
      <select v-model="draft.type">
        <option v-for="t in entityTypes" :key="t.id" :value="t.id">{{ t.label }}</option>
      </select>
    </label>

    <label>
      <span>Status</span>
      <select v-model="draft.status">
        <option value="draft">Draft</option>
        <option value="in_review">In review</option>
        <option value="published">Published</option>
        <option value="archived">Archived</option>
      </select>
    </label>

    <label>
      <span>Description</span>
      <textarea v-model="draft.description" rows="5" />
    </label>

    <p class="meta">key: {{ node.entityKey }}</p>

    <footer>
      <button class="save" :disabled="saving" @click="save">
        {{ saving ? 'Saving…' : 'Save' }}
      </button>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import type { EntityTypeMeta, GraphNode } from '../composables/useGraph.js';

const props = defineProps<{
  node: GraphNode;
  entityTypes: EntityTypeMeta[];
}>();

const emit = defineEmits<{
  close: [];
  save: [id: string, patch: Partial<GraphNode>];
}>();

const saving = ref(false);
const draft = reactive({
  name: props.node.name,
  short: props.node.short,
  type: props.node.type,
  status: props.node.status,
  description: props.node.description,
});

watch(
  () => props.node,
  (node) => {
    draft.name = node.name;
    draft.short = node.short;
    draft.type = node.type;
    draft.status = node.status;
    draft.description = node.description;
  },
);

function save(): void {
  saving.value = true;
  emit('save', props.node.id, { ...draft });
  saving.value = false;
}
</script>

<style scoped>
.node-inspector {
  position: absolute;
  top: 0;
  right: 0;
  width: 340px;
  height: 100%;
  padding: 16px;
  overflow-y: auto;
  background: var(--theme--background, #fff);
  border-left: 1px solid #e5e7eb;
  box-shadow: -8px 0 24px rgb(0 0 0 / 0.06);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  font-size: 16px;
  font-weight: 700;
}
.close {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}
input,
select,
textarea {
  padding: 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  font-family: inherit;
}
.meta {
  font-size: 11px;
  color: #94a3b8;
}
.save {
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: 6px;
  background: var(--theme--primary, #006dae);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.save:disabled {
  opacity: 0.6;
}
</style>
