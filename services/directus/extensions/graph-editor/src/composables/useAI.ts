import { ref, Ref } from 'vue';
import { useApi } from '@directus/extensions-sdk';
import type { GraphNode } from './useGraph.js';

export interface ProposedEntity {
  entityKey: string;
  name: string;
  short: string;
  type: string;
  description: string;
  accepted: boolean;
}

export interface ProposedRelationship {
  sourceKey: string;
  targetKey: string;
  relType: string;
  accepted: boolean;
}

interface UseAI {
  extracting: Ref<boolean>;
  proposedEntities: Ref<ProposedEntity[]>;
  proposedRelationships: Ref<ProposedRelationship[]>;
  existingMatches: Ref<{ term: string; entityId: string }[]>;
  aiError: Ref<string | null>;
  extract: (tenantSlug: string, text: string) => Promise<void>;
  clear: () => void;
  diffAgainst: (nodes: GraphNode[]) => void;
}

/**
 * Extraction call + diff logic: sends pasted text to the Graph API Bridge
 * (which enriches with existing-entity context and calls the AI service),
 * then marks proposals that collide with entities already in the canvas.
 */
export function useAI(): UseAI {
  const api = useApi();

  const extracting = ref(false);
  const proposedEntities = ref<ProposedEntity[]>([]);
  const proposedRelationships = ref<ProposedRelationship[]>([]);
  const existingMatches = ref<{ term: string; entityId: string }[]>([]);
  const aiError = ref<string | null>(null);

  async function extract(tenantSlug: string, text: string): Promise<void> {
    extracting.value = true;
    aiError.value = null;
    try {
      // The bridge is reachable from the Studio origin via the same host in
      // local dev; route through Directus' proxying `/graph-bridge` is not
      // configured, so call it directly.
      const bridgeUrl =
        (window as unknown as { KG_BRIDGE_URL?: string }).KG_BRIDGE_URL ??
        'http://localhost:3000';
      const res = await fetch(`${bridgeUrl}/api/${tenantSlug}/extract`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, includeRelationships: true }),
      });
      if (!res.ok) throw new Error(`Extraction failed (${res.status})`);
      const body = (await res.json()) as {
        proposedEntities: Omit<ProposedEntity, 'accepted'>[];
        proposedRelationships: Omit<ProposedRelationship, 'accepted'>[];
        existingMatches: { term: string; entityId: string }[];
      };
      proposedEntities.value = body.proposedEntities.map((e) => ({ ...e, accepted: true }));
      proposedRelationships.value = body.proposedRelationships.map((r) => ({
        ...r,
        accepted: true,
      }));
      existingMatches.value = body.existingMatches;
    } catch (e) {
      aiError.value = e instanceof Error ? e.message : 'Extraction failed';
    } finally {
      extracting.value = false;
    }
  }

  /** Mark proposals that already exist in the canvas as not-accepted (diff overlay). */
  function diffAgainst(nodes: GraphNode[]): void {
    const existingKeys = new Set(nodes.map((n) => n.entityKey));
    proposedEntities.value = proposedEntities.value.map((e) => ({
      ...e,
      accepted: e.accepted && !existingKeys.has(e.entityKey),
    }));
  }

  function clear(): void {
    proposedEntities.value = [];
    proposedRelationships.value = [];
    existingMatches.value = [];
    aiError.value = null;
  }

  // keep the api reference for future authenticated bridge calls
  void api;

  return {
    extracting,
    proposedEntities,
    proposedRelationships,
    existingMatches,
    aiError,
    extract,
    clear,
    diffAgainst,
  };
}
