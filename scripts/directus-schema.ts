/**
 * Apply the Directus schema snapshot (services/directus/snapshot.yaml) via the
 * Directus schema API: diff first, then apply the returned diff.
 *
 * Idempotent — an empty diff is a no-op.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DirectusClient } from './lib/directus.js';

async function main(): Promise<void> {
  const snapshotPath = resolve(import.meta.dirname, '../services/directus/snapshot.yaml');
  const snapshotYaml = readFileSync(snapshotPath, 'utf8');

  const directus = new DirectusClient();
  await directus.login();

  // The schema endpoints accept YAML with the right content type.
  const diffRes = await fetch(`${directus.baseUrl}/schema/diff?force=true`, {
    method: 'POST',
    headers: {
      'content-type': 'application/yaml',
      authorization: `Bearer ${directus.accessToken}`,
    },
    body: snapshotYaml,
  });

  if (diffRes.status === 204) {
    console.log('✓ Directus schema already up to date');
    return;
  }
  if (!diffRes.ok) {
    throw new Error(`Schema diff failed (${diffRes.status}): ${await diffRes.text()}`);
  }

  const diff = (await diffRes.json()) as { data: unknown };
  const applyRes = await fetch(`${directus.baseUrl}/schema/apply`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${directus.accessToken}`,
    },
    body: JSON.stringify(diff.data),
  });
  if (!applyRes.ok) {
    throw new Error(`Schema apply failed (${applyRes.status}): ${await applyRes.text()}`);
  }
  console.log('✓ Directus schema snapshot applied');
}

main().catch((error) => {
  console.error('✗ directus-schema failed:', error);
  process.exitCode = 1;
});
