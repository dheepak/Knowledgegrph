<template>
  <aside class="ai-panel">
    <header>
      <h2>AI extraction</h2>
      <button class="close" @click="$emit('close')">✕</button>
    </header>

    <p class="hint">
      Paste marketing copy or product text — Claude proposes new entities and
      relationships, diffed against the current graph.
    </p>

    <textarea
      v-model="text"
      rows="7"
      placeholder="e.g. The Sapphire Preferred card earns 3x points on dining…"
    />
    <button class="extract" :disabled="extracting || !text.trim()" @click="runExtract">
      {{ extracting ? 'Extracting…' : 'Extract entities' }}
    </button>

    <p v-if="aiError" class="error">{{ aiError }}</p>

    <section v-if="proposedEntities.length > 0">
      <h3>Proposed entities</h3>
      <label v-for="entity in proposedEntities" :key="entity.entityKey" class="proposal">
        <input v-model="entity.accepted" type="checkbox" />
        <div>
          <strong>{{ entity.name }}</strong>
          <span class="type">{{ entity.type }}</span>
          <p>{{ entity.description }}</p>
        </div>
      </label>
    </section>

    <section v-if="proposedRelationships.length > 0">
      <h3>Proposed relationships</h3>
      <label v-for="(rel, i) in proposedRelationships" :key="i" class="proposal">
        <input v-model="rel.accepted" type="checkbox" />
        <div>
          <code>{{ rel.sourceKey }} —{{ rel.relType }}→ {{ rel.targetKey }}</code>
        </div>
      </label>
    </section>

    <section v-if="existingMatches.length > 0">
      <h3>Already in the graph</h3>
      <p class="hint">These mentions matched existing synonyms and were skipped:</p>
      <ul>
        <li v-for="m in existingMatches" :key="m.term">{{ m.term }}</li>
      </ul>
    </section>

    <footer v-if="proposedEntities.length > 0 || proposedRelationships.length > 0">
      <button class="apply" :disabled="applying" @click="apply">
        {{ applying ? 'Applying…' : 'Add accepted to graph' }}
      </button>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useAI } from '../composables/useAI.js';
import type { GraphNode } from '../composables/useGraph.js';

const props = defineProps<{
  tenantSlug: string;
  nodes: GraphNode[];
}>();

const emit = defineEmits<{
  close: [];
  apply: [
    entities: { entityKey: string; name: string; short: string; type: string; description: string }[],
    relationships: { sourceKey: string; targetKey: string; relType: string }[],
  ];
}>();

const { extracting, proposedEntities, proposedRelationships, existingMatches, aiError, extract, diffAgainst } =
  useAI();

const text = ref('');
const applying = ref(false);

async function runExtract(): Promise<void> {
  await extract(props.tenantSlug, text.value);
  diffAgainst(props.nodes);
}

function apply(): void {
  applying.value = true;
  emit(
    'apply',
    proposedEntities.value.filter((e) => e.accepted),
    proposedRelationships.value.filter((r) => r.accepted),
  );
  applying.value = false;
}
</script>

<style scoped>
.ai-panel {
  position: absolute;
  top: 0;
  right: 0;
  width: 380px;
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
  justify-content: space-between;
  align-items: center;
}
h2 {
  font-size: 16px;
  font-weight: 700;
}
h3 {
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 6px;
}
.close {
  border: none;
  background: none;
  cursor: pointer;
}
.hint {
  font-size: 12px;
  color: #64748b;
}
textarea {
  width: 100%;
  padding: 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  font-family: inherit;
}
.extract,
.apply {
  padding: 10px;
  border: none;
  border-radius: 6px;
  background: var(--theme--primary, #006dae);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.extract:disabled,
.apply:disabled {
  opacity: 0.6;
}
.error {
  color: #dc2626;
  font-size: 12px;
}
.proposal {
  display: flex;
  gap: 8px;
  padding: 8px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 12px;
}
.proposal .type {
  margin-left: 6px;
  font-size: 10px;
  color: #64748b;
}
.proposal p {
  color: #475569;
}
code {
  font-size: 11px;
}
ul {
  padding-left: 18px;
  font-size: 12px;
}
</style>
