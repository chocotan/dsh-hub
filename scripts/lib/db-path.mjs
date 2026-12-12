import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function getArgValue(flag, argv = process.argv) {
  const idx = argv.indexOf(flag);
  if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith('--')) {
    return argv[idx + 1].trim();
  }
  return '';
}

/**
 * Resolves the target SQLite database path with deterministic precedence:
 * 1. CLI `--db <path>`
 * 2. Environment `DSH_SQLITE_PATH`
 * 3. Local Wrangler D1 state `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite`
 */
export function resolveSqlitePath(options = {}) {
  const { argv = process.argv, env = process.env, allowCreate = false } = options;
  const explicit = getArgValue('--db', argv) || (env.DSH_SQLITE_PATH ?? '').trim();
  if (explicit) {
    const abs = resolve(explicit);
    if (allowCreate) {
      mkdirSync(dirname(abs), { recursive: true });
    } else if (!existsSync(abs)) {
      throw new Error(`SQLite database not found at --db path: ${abs}`);
    }
    return abs;
  }

  const wranglerDir = resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
  if (existsSync(wranglerDir)) {
    const files = readdirSync(wranglerDir)
      .filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')
      .sort();
    if (files.length > 0) {
      return join(wranglerDir, files[0]);
    }
  }

  const fallbackSnapshot = resolve('data/catalog.sqlite');
  if (existsSync(fallbackSnapshot) || allowCreate) {
    if (allowCreate) mkdirSync(dirname(fallbackSnapshot), { recursive: true });
    return fallbackSnapshot;
  }

  throw new Error(
    'No SQLite database found. Pass --db <path>, set DSH_SQLITE_PATH, or unpack a snapshot to data/catalog.sqlite.',
  );
}

/**
 * Ensures core schema tables exist when initializing a brand-new SQLite database
 * outside Wrangler (e.g., fresh CI bootstrap).
 */
export function ensureSqliteSchema(db) {
  const hasPlugins = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'plugins'`)
    .get();
  if (hasPlugins) return;

  const migrationsDir = resolve('packages/db/migrations');
  if (!existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found at ${migrationsDir}`);
  }
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const f of files) {
    const sql = readFileSync(join(migrationsDir, f), 'utf8');
    db.exec(sql);
  }
}
