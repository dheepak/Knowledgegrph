<template>
  <svg ref="svgRef" class="force-canvas" @click.self="$emit('select', null)">
    <g ref="rootRef">
      <g class="links">
        <g v-for="link in links" :key="link.id" class="link">
          <line
            :x1="pos(link.source).x"
            :y1="pos(link.source).y"
            :x2="pos(link.target).x"
            :y2="pos(link.target).y"
          />
          <text
            :x="(pos(link.source).x + pos(link.target).x) / 2"
            :y="(pos(link.source).y + pos(link.target).y) / 2 - 4"
          >
            {{ link.relType }}
          </text>
        </g>
      </g>
      <g class="nodes">
        <g
          v-for="node in nodes"
          :key="node.id"
          class="node"
          :class="{ selected: selectedId === node.id, draft: node.status !== 'published' }"
          :transform="`translate(${node.x ?? 0}, ${node.y ?? 0})`"
          @click.stop="$emit('select', node)"
          @pointerdown="startDrag(node, $event)"
        >
          <circle :r="radius(node)" :fill="color(node)" />
          <text dy="4">{{ node.short }}</text>
        </g>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  select,
  zoom,
  type Simulation,
} from 'd3';
import type { EntityTypeMeta, GraphLink, GraphNode } from '../composables/useGraph.js';

const props = defineProps<{
  nodes: GraphNode[];
  links: GraphLink[];
  entityTypes: EntityTypeMeta[];
  selectedId: string | null;
}>();

defineEmits<{ select: [node: GraphNode | null] }>();

const svgRef = ref<SVGSVGElement | null>(null);
const rootRef = ref<SVGGElement | null>(null);
let simulation: Simulation<GraphNode, GraphLink> | null = null;
const tick = ref(0);

function typeMeta(node: GraphNode): EntityTypeMeta | undefined {
  return props.entityTypes.find((t) => t.id === node.type);
}

function color(node: GraphNode): string {
  return typeMeta(node)?.color ?? '#9CA3AF';
}

function radius(node: GraphNode): number {
  return typeMeta(node)?.default_radius ?? 20;
}

function pos(end: string | GraphNode): { x: number; y: number } {
  void tick.value; // re-evaluate positions every simulation tick
  if (typeof end === 'string') {
    const found = props.nodes.find((n) => n.id === end);
    return { x: found?.x ?? 0, y: found?.y ?? 0 };
  }
  return { x: end.x ?? 0, y: end.y ?? 0 };
}

function restartSimulation(): void {
  simulation?.stop();
  const width = svgRef.value?.clientWidth ?? 900;
  const height = svgRef.value?.clientHeight ?? 640;

  simulation = forceSimulation<GraphNode>(props.nodes)
    .force(
      'link',
      forceLink<GraphNode, GraphLink>(props.links)
        .id((d) => d.id)
        .distance(130),
    )
    .force('charge', forceManyBody().strength(-320))
    .force('center', forceCenter(width / 2, height / 2))
    .force('collide', forceCollide<GraphNode>().radius((d) => radius(d) + 8))
    .on('tick', () => {
      tick.value += 1;
    });
}

function startDrag(node: GraphNode, event: PointerEvent): void {
  event.preventDefault();
  const svg = svgRef.value;
  if (!svg) return;
  simulation?.alphaTarget(0.3).restart();

  const move = (e: PointerEvent): void => {
    const rect = svg.getBoundingClientRect();
    node.fx = e.clientX - rect.left;
    node.fy = e.clientY - rect.top;
  };
  const up = (): void => {
    simulation?.alphaTarget(0);
    node.fx = null;
    node.fy = null;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

onMounted(() => {
  restartSimulation();
  if (svgRef.value && rootRef.value) {
    const g = select(rootRef.value);
    select(svgRef.value).call(
      zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.25, 4])
        .on('zoom', (event) => {
          g.attr('transform', event.transform.toString());
        }),
    );
  }
});

watch(
  () => [props.nodes, props.links] as const,
  () => restartSimulation(),
  { deep: false },
);

onBeforeUnmount(() => simulation?.stop());
</script>

<style scoped>
.force-canvas {
  width: 100%;
  height: 100%;
  min-height: 640px;
  background: var(--theme--background, #f8fafc);
  cursor: grab;
}
.link line {
  stroke: #94a3b8;
  stroke-width: 1.5;
  stroke-opacity: 0.7;
}
.link text {
  font-size: 9px;
  fill: #64748b;
  text-anchor: middle;
  pointer-events: none;
}
.node {
  cursor: pointer;
}
.node circle {
  stroke: #fff;
  stroke-width: 2;
}
.node.selected circle {
  stroke: #111827;
  stroke-width: 3;
}
.node.draft circle {
  stroke-dasharray: 4 3;
}
.node text {
  font-size: 10px;
  font-weight: 600;
  fill: #fff;
  text-anchor: middle;
  pointer-events: none;
}
</style>
