import { config } from './config.js';
import { logger } from './logger.js';

/**
 * Ask the Next.js delivery app to revalidate tenant paths (ISR §9.5).
 * Authenticated with the shared REVALIDATE_SECRET header.
 */
export async function revalidateDeliveryPaths(
  tenantId: string,
  paths: string[],
): Promise<string[]> {
  const revalidated: string[] = [];
  for (const path of paths) {
    try {
      const res = await fetch(`${config.DELIVERY_URL}/api/revalidate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-revalidate-secret': config.REVALIDATE_SECRET,
        },
        body: JSON.stringify({ tenant: tenantId, path }),
      });
      if (res.ok) revalidated.push(path);
      else logger.warn({ tenantId, path, status: res.status }, 'revalidation rejected');
    } catch (error) {
      logger.warn({ tenantId, path, err: (error as Error).message }, 'revalidation unreachable');
    }
  }
  return revalidated;
}
