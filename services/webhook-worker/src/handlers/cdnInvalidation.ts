import { config } from '../config.js';
import { logger } from '../logger.js';

export interface RebuildTrigger {
  tenantId: string;
  paths: string[];
}

/**
 * CDN/ISR invalidation (Phase 4.10): calls the Next.js revalidation endpoint
 * for each affected tenant path. In production Cloud CDN honours the origin's
 * fresh responses after ISR revalidation, so no direct CDN purge is needed.
 */
export async function handleCdnInvalidation(
  trigger: RebuildTrigger,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const revalidated: string[] = [];
  for (const path of trigger.paths) {
    const res = await fetchImpl(`${config.DELIVERY_URL}/api/revalidate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-secret': config.REVALIDATE_SECRET,
      },
      body: JSON.stringify({ tenant: trigger.tenantId, path }),
    });
    if (res.ok) {
      revalidated.push(path);
    } else {
      logger.warn({ path, status: res.status }, 'revalidation failed');
    }
  }
  logger.info({ tenantId: trigger.tenantId, revalidated }, 'cdn invalidation processed');
  return revalidated;
}
