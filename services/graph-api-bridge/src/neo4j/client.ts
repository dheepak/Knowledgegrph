import neo4j, { Driver, ManagedTransaction, Record as Neo4jRecord } from 'neo4j-driver';
import type { Entity } from '@kg-cms/graph-types';
import { config } from '../config.js';

let driver: Driver | null = null;

export function getDriver(): Driver {
  if (!driver) {
    driver = neo4j.driver(
      config.NEO4J_URI,
      neo4j.auth.basic(config.NEO4J_USER, config.NEO4J_PASSWORD),
      {
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 10_000,
        maxTransactionRetryTime: 15_000, // built-in retry for executeRead/Write
      },
    );
  }
  return driver;
}

export async function closeDriver(): Promise<void> {
  if (driver) {
    await driver.close();
    driver = null;
  }
}

type TxWork<T> = (tx: ManagedTransaction) => Promise<T>;

export async function executeRead<T>(work: TxWork<T>): Promise<T> {
  const session = getDriver().session({
    database: config.NEO4J_DATABASE,
    defaultAccessMode: neo4j.session.READ,
  });
  try {
    return await session.executeRead(work);
  } finally {
    await session.close();
  }
}

export async function executeWrite<T>(work: TxWork<T>): Promise<T> {
  const session = getDriver().session({
    database: config.NEO4J_DATABASE,
    defaultAccessMode: neo4j.session.WRITE,
  });
  try {
    return await session.executeWrite(work);
  } finally {
    await session.close();
  }
}

/** Convert a raw Neo4j value (node props / plain object) to JSON-safe values. */
export function toPlain(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (neo4j.isInt(value)) return value.toNumber();
  if (neo4j.isDateTime(value) || neo4j.isDate(value)) return value.toString();
  if (Array.isArray(value)) return value.map(toPlain);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    // Neo4j Node objects expose .properties
    if ('properties' in obj && 'labels' in obj) {
      return toPlain(obj.properties);
    }
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toPlain(v)]));
  }
  return value;
}

/** Map a Neo4j node (or properties object) to the shared Entity shape. */
export function toEntity(value: unknown): Entity {
  return toPlain(value) as Entity;
}

export function recordValue<T = unknown>(record: Neo4jRecord, key: string): T {
  return toPlain(record.get(key)) as T;
}
