/**
 * Directus runtime configuration (CONFIG_PATH file).
 * Values come from the environment (.env locally, Secret Manager in prod).
 */
module.exports = function (env) {
  return {
    // ── Database (Cloud SQL / local postgres) ─────────────────
    DB_CLIENT: 'pg',
    DB_HOST: env.DB_HOST ?? 'localhost',
    DB_PORT: env.DB_PORT ?? '5432',
    DB_DATABASE: env.DB_DATABASE ?? 'directus',
    DB_USER: env.DB_USER ?? 'directus',
    DB_PASSWORD: env.DB_PASSWORD,

    // ── Core ──────────────────────────────────────────────────
    PUBLIC_URL: env.PUBLIC_URL ?? 'http://localhost:8055',
    SECRET: env.DIRECTUS_SECRET ?? env.SECRET,
    ADMIN_EMAIL: env.DIRECTUS_ADMIN_EMAIL ?? env.ADMIN_EMAIL,
    ADMIN_PASSWORD: env.DIRECTUS_ADMIN_PASSWORD ?? env.ADMIN_PASSWORD,

    // ── Cache (Memorystore / local redis) ─────────────────────
    CACHE_ENABLED: 'true',
    CACHE_STORE: 'redis',
    REDIS: env.REDIS_URL ?? 'redis://localhost:6379',

    // ── Storage (local in dev, GCS in production) ─────────────
    STORAGE_LOCATIONS: env.STORAGE_DRIVER === 'gcs' ? 'gcs' : 'local',
    STORAGE_LOCAL_DRIVER: 'local',
    STORAGE_LOCAL_ROOT: env.STORAGE_LOCAL_ROOT ?? './uploads',
    STORAGE_GCS_DRIVER: 'gcs',
    STORAGE_GCS_BUCKET: env.GCS_BUCKET_ASSETS,

    // ── Extensions ────────────────────────────────────────────
    EXTENSIONS_PATH: './extensions',
    EXTENSIONS_AUTO_RELOAD: env.NODE_ENV !== 'production' ? 'true' : 'false',

    // ── Flows / webhooks may call the bridge and AI service ───
    FLOWS_EXEC_ALLOWED_MODULES: 'node:crypto',
    IMPORT_IP_DENY_LIST: '',

    // ── Logging ───────────────────────────────────────────────
    LOG_LEVEL: env.LOG_LEVEL ?? 'info',
    LOG_STYLE: 'raw',

    // ── Websockets (graph editor live updates) ────────────────
    WEBSOCKETS_ENABLED: 'true',
  };
};
