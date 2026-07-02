import neo4j, { Driver } from 'neo4j-driver';
import { env } from './env.js';

export function createDriver(): Driver {
  return neo4j.driver(
    env('NEO4J_URI', 'bolt://localhost:7687'),
    neo4j.auth.basic(env('NEO4J_USER', 'neo4j'), env('NEO4J_PASSWORD')),
  );
}

export const NEO4J_DATABASE = process.env.NEO4J_DATABASE ?? 'neo4j';

/** Map an entity type to its Neo4j sub-label (PRODUCT_LINE → ProductLine). */
export function typeLabel(type: string): string {
  return type
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}
