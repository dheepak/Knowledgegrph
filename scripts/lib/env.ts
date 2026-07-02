import { config } from 'dotenv';
import { resolve } from 'node:path';

// Load .env from the repo root regardless of cwd.
config({ path: resolve(import.meta.dirname, '../../.env') });

export function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
