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

/**
 * Idempotently ensures the AI News tables (`ai_news_articles`, `ai_news_digests`)
 * exist even on older SQLite snapshots created before migration 0006.
 */
export function ensureAiNewsTables(db) {
  const migrationPath = resolve('packages/db/migrations/0006_ai_news.sql');
  if (existsSync(migrationPath)) {
    db.exec(readFileSync(migrationPath, 'utf8'));
  } else {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ai_news_articles (
        id TEXT PRIMARY KEY,
        digest_date TEXT NOT NULL,
        slug TEXT NOT NULL,
        rank INTEGER NOT NULL,
        category TEXT NOT NULL,
        title_zh TEXT NOT NULL,
        title_en TEXT NOT NULL,
        excerpt_zh TEXT NOT NULL,
        excerpt_en TEXT NOT NULL,
        takeaway_zh TEXT NOT NULL,
        takeaway_en TEXT NOT NULL,
        content_zh_md TEXT NOT NULL,
        content_en_md TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        source_name TEXT NOT NULL,
        source_url TEXT NOT NULL,
        related_sources_json TEXT NOT NULL,
        heat_score INTEGER NOT NULL DEFAULT 50,
        published_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(digest_date, slug)
      );
      CREATE INDEX IF NOT EXISTS idx_ai_news_articles_date_rank ON ai_news_articles(digest_date DESC, rank ASC);
      CREATE INDEX IF NOT EXISTS idx_ai_news_articles_source_url ON ai_news_articles(source_url);
      CREATE INDEX IF NOT EXISTS idx_ai_news_articles_cat ON ai_news_articles(category, digest_date DESC);
      CREATE TABLE IF NOT EXISTS ai_news_digests (
        digest_date TEXT PRIMARY KEY,
        issue_number INTEGER NOT NULL UNIQUE,
        title_zh TEXT NOT NULL,
        title_en TEXT NOT NULL,
        intro_zh TEXT NOT NULL,
        intro_en TEXT NOT NULL,
        trends_zh_json TEXT NOT NULL,
        trends_en_json TEXT NOT NULL,
        article_ids_json TEXT NOT NULL,
        article_count INTEGER NOT NULL,
        model_used TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
  }

  // Idempotently ensure image columns (0007_ai_news_images.sql) exist on older snapshots
  const cols = new Set(db.prepare(`PRAGMA table_info(ai_news_articles)`).all().map((c) => c.name));
  if (!cols.has('cover_image_url')) {
    db.exec(`ALTER TABLE ai_news_articles ADD COLUMN cover_image_url TEXT`);
  }
  if (!cols.has('images_json')) {
    db.exec(`ALTER TABLE ai_news_articles ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]'`);
  }
}
