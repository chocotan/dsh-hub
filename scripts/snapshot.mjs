#!/usr/bin/env node
/**
 * Pack / Unpack the single-file SQLite catalog snapshot (`dsh-catalog.sqlite.gz`)
 * stored on GitHub Release `data-snapshot` (never committed to git history).
 *
 * Usage:
 *   node scripts/snapshot.mjs pack [--db path.sqlite] --out dist-data/dsh-catalog.sqlite.gz
 *   node scripts/snapshot.mjs unpack --in dist-data/dsh-catalog.sqlite.gz --out data/catalog.sqlite
 *   node scripts/snapshot.mjs stats [--db path.sqlite]
 */
import Database from 'better-sqlite3';
import { createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGunzip, createGzip } from 'node:zlib';
import { getArgValue, resolveSqlitePath } from './lib/db-path.mjs';

function readDbStats(dbPath) {
  const db = new Database(dbPath, { readonly: true });
  try {
    const activePlugins = db.prepare(`SELECT COUNT(*) AS c FROM plugins WHERE status = 'active'`).get().c;
    const totalInsights = db.prepare(`SELECT COUNT(*) AS c FROM plugin_insights`).get().c;
    const editorialOverviews = db
      .prepare(`SELECT COUNT(*) AS c FROM plugin_insights WHERE prompt_version = 'v3-editorial'`)
      .get().c;
    const readmes = db.prepare(`SELECT COUNT(*) AS c FROM plugin_readmes`).get().c;
    const indexable = db
      .prepare(
        `SELECT COUNT(*) AS c
         FROM plugins p
         LEFT JOIN plugin_insights i ON i.plugin_id = p.id
         WHERE p.status = 'active'
           AND (p.stars >= 15 OR p.weekly_downloads >= 5000 OR i.prompt_version = 'v3-editorial')`,
      )
      .get().c;
    return { activePlugins, totalInsights, editorialOverviews, readmes, indexable };
  } finally {
    db.close();
  }
}

async function pack() {
  const dbPath = resolveSqlitePath();
  const outPath = resolve(getArgValue('--out') || 'dist-data/dsh-catalog.sqlite.gz');
  mkdirSync(dirname(outPath), { recursive: true });

  const tmpCleanPath = `${outPath}.clean.sqlite`;
  if (existsSync(tmpCleanPath)) rmSync(tmpCleanPath, { force: true });

  console.log(`[snapshot] Packing from ${dbPath}`);
  const db = new Database(dbPath, { readonly: true });
  try {
    // Hot atomic copy + defragmentation without touching or locking source DB
    const escaped = tmpCleanPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escaped}'`);
  } finally {
    db.close();
  }

  try {
    const stats = readDbStats(tmpCleanPath);
    const rawBytes = statSync(tmpCleanPath).size;
    await pipeline(
      createReadStream(tmpCleanPath),
      createGzip({ level: 9 }),
      createWriteStream(outPath),
    );
    const gzBytes = statSync(outPath).size;
    console.log(
      `[snapshot] Packed ${outPath} | raw=${(rawBytes / 1048576).toFixed(2)} MB -> gz=${(gzBytes / 1048576).toFixed(2)} MB`,
    );
    console.log(
      `[snapshot] Stats: active=${stats.activePlugins}, insights=${stats.totalInsights}, v3_overviews=${stats.editorialOverviews}, readmes=${stats.readmes}, indexable=${stats.indexable}`,
    );
  } finally {
    if (existsSync(tmpCleanPath)) rmSync(tmpCleanPath, { force: true });
  }
}

async function unpack() {
  const inPath = resolve(getArgValue('--in') || 'dist-data/dsh-catalog.sqlite.gz');
  const outPath = resolve(getArgValue('--out') || 'data/catalog.sqlite');
  if (!existsSync(inPath)) {
    throw new Error(`Snapshot archive not found: ${inPath}`);
  }
  mkdirSync(dirname(outPath), { recursive: true });
  const tmpPath = `${outPath}.unpack.tmp`;
  if (existsSync(tmpPath)) rmSync(tmpPath, { force: true });

  console.log(`[snapshot] Unpacking ${inPath} -> ${outPath}`);
  await pipeline(createReadStream(inPath), createGunzip(), createWriteStream(tmpPath));

  // Verify SQLite integrity before replacing target
  const db = new Database(tmpPath, { readonly: true });
  try {
    const check = db.prepare('PRAGMA quick_check').get();
    const val = Object.values(check ?? {})[0];
    if (val !== 'ok') {
      throw new Error(`SQLite quick_check failed: ${val}`);
    }
  } finally {
    db.close();
  }

  if (existsSync(outPath)) rmSync(outPath, { force: true });
  const { renameSync } = await import('node:fs');
  renameSync(tmpPath, outPath);

  const stats = readDbStats(outPath);
  const rawBytes = statSync(outPath).size;
  console.log(
    `[snapshot] Ready ${outPath} (${(rawBytes / 1048576).toFixed(2)} MB) | active=${stats.activePlugins}, v3_overviews=${stats.editorialOverviews}, readmes=${stats.readmes}`,
  );
}

async function statsCmd() {
  const dbPath = resolveSqlitePath();
  const stats = readDbStats(dbPath);
  console.log(JSON.stringify({ dbPath, ...stats }, null, 2));
}

const cmd = process.argv[2];
if (cmd === 'pack') {
  pack().catch((err) => {
    console.error('[snapshot] pack failed:', err);
    process.exit(1);
  });
} else if (cmd === 'unpack') {
  unpack().catch((err) => {
    console.error('[snapshot] unpack failed:', err);
    process.exit(1);
  });
} else if (cmd === 'stats') {
  statsCmd().catch((err) => {
    console.error('[snapshot] stats failed:', err);
    process.exit(1);
  });
} else {
  console.error('Usage: node scripts/snapshot.mjs <pack|unpack|stats> [--db path] [--in path] [--out path]');
  process.exit(1);
}
