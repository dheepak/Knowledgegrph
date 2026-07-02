import { Redis } from 'ioredis';
import { config } from '../config.js';
import { logger } from '../logger.js';

let redis: Redis | null = null;
let redisHealthy = true;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => Math.min(times * 500, 5_000),
    });
    redis.on('error', (err) => {
      if (redisHealthy) {
        logger.warn({ err: err.message }, 'redis unavailable — cache disabled');
        redisHealthy = false;
      }
    });
    redis.on('ready', () => {
      redisHealthy = true;
    });
  }
  return redis;
}

export async function closeRedis(): Promise<void> {
  if (redis) {
    redis.disconnect();
    redis = null;
  }
}

/** Cache keys are always tenant-prefixed: {tenantId}:{keyType}:{key} (§4.3). */
export function cacheKey(tenantId: string, keyType: string, key: string): string {
  return `${tenantId}:${keyType}:${key}`;
}

/**
 * Read-through cache. Redis failures never break the request — the loader
 * result is returned uncached instead.
 */
export async function withCache<T>(
  tenantId: string,
  keyType: string,
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const fullKey = cacheKey(tenantId, keyType, key);
  try {
    const cached = await getRedis().get(fullKey);
    if (cached !== null) return JSON.parse(cached) as T;
  } catch {
    /* cache miss path below */
  }

  const value = await loader();
  try {
    await getRedis().set(fullKey, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    /* best-effort */
  }
  return value;
}

/** Drop all cached values for a tenant (called after every graph write). */
export async function invalidateTenantCache(tenantId: string): Promise<void> {
  try {
    const client = getRedis();
    const stream = client.scanStream({ match: `${tenantId}:*`, count: 200 });
    const keys: string[] = [];
    for await (const batch of stream) {
      keys.push(...(batch as string[]));
    }
    if (keys.length > 0) await client.del(...keys);
  } catch {
    logger.warn({ tenantId }, 'cache invalidation skipped — redis unavailable');
  }
}
