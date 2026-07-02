<template>
  <div class="type-filter">
    <button
      v-for="t in entityTypes"
      :key="t.id"
      class="chip"
      :class="{ inactive: !activeTypes.has(t.id) }"
      :style="{ '--chip-color': t.color }"
      @click="$emit('toggle', t.id)"
    >
      <span class="dot" />
      {{ t.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { EntityTypeMeta } from '../composables/useGraph.js';

defineProps<{
  entityTypes: EntityTypeMeta[];
  activeTypes: Set<string>;
}>();

defineEmits<{ toggle: [type: string] }>();
</script>

<style scoped>
.type-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #fff;
  font-size: 12px;
  cursor: pointer;
}
.chip .dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: var(--chip-color, #9ca3af);
}
.chip.inactive {
  opacity: 0.35;
}
</style>
