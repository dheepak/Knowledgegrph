/**
 * Apply Neo4j constraints and indexes from scripts/neo4j-constraints.cypher.
 * Idempotent: all statements use IF NOT EXISTS.
 *
 * Composite uniqueness constraints require Neo4j Enterprise/AuraDB; on
 * Community edition those statements fail and are logged as warnings while
 * the plain indexes still apply.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createDriver, NEO4J_DATABASE } from './lib/neo4j.js';

async function main(): Promise<void> {
  const cypherFile = resolve(import.meta.dirname, 'neo4j-constraints.cypher');
  const statements = readFileSync(cypherFile, 'utf8')
    .split(';')
    .map((s) =>
      s
        .split('\n')
        .filter((line) => !line.trim().startsWith('//'))
        .join('\n')
        .trim(),
    )
    .filter(Boolean);

  const driver = createDriver();
  const session = driver.session({ database: NEO4J_DATABASE });
  let applied = 0;
  let skipped = 0;
  try {
    for (const statement of statements) {
      try {
        await session.run(statement);
        applied += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/Enterprise|composite/i.test(message)) {
          skipped += 1;
          console.warn(`⚠ Skipped (requires Enterprise edition): ${statement.split('\n')[0]}`);
        } else {
          throw error;
        }
      }
    }
  } finally {
    await session.close();
    await driver.close();
  }
  console.log(`✓ Neo4j schema: ${applied} statements applied, ${skipped} skipped`);
}

main().catch((error) => {
  console.error('✗ neo4j-constraints failed:', error);
  process.exitCode = 1;
});
