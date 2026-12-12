#!/usr/bin/env node
/**
 * Syncs local Wrangler D1 data (plugins, plugin_sources, plugin_versions,
 * plugin_insights, plugin_readmes) to remote Cloudflare D1 in safe batched SQL chunks.
 *
 * Usage:
 *   node scripts/sync-local-to-remote-d1.mjs
 *   node scripts/sync-local-to-remote-d1.mjs --only-insights   # push insights + readmes only
 */
import Database from 'better-sqlite3';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ONLY_INSIGHTS = process.argv.includes('--only-insights');
const ONLY_READMES = process.argv.includes('--only-readmes');
const MAX_CHUNK_BYTES = 1_000_000; // ~1 MB per remote wrangler d1 execute --file
const MAX_STMT_BYTES = 45_000; // D1 single SQL statement limit is 100 KB
const MAX_CELL_CHARS = 30_000; // Keep individual markdown cells safely under D1's 100KB statement cap
const MAX_ROWS_PER_STMT = 60;

function findLocalD1Sqlite() {
  const dir = resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
  if (files.length === 0) throw new Error(`No local D1 sqlite found under ${dir}`);
  return join(dir, files[0]);
}

function sqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'bigint') return String(val);
  if (Buffer.isBuffer(val)) return `X'${val.toString('hex')}'`;
  const str = String(val);
  const clipped = str.length > MAX_CELL_CHARS ? `${str.slice(0, MAX_CELL_CHARS)}\n\n...` : str;
  return `'${clipped.replace(/'/g, "''")}'`;
}

function exportTableChunks(db, table, outDir) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  const rows = db.prepare(`SELECT * FROM ${table}`).all();
  if (rows.length === 0) return [];

  const colList = cols.map((c) => `"${c}"`).join(', ');
  const chunkFiles = [];
  let chunkIdx = 0;
  let buffer = [];
  let bufferBytes = 0;

  const flushChunk = () => {
    if (buffer.length === 0) return;
    const filename = join(outDir, `${table}_${String(++chunkIdx).padStart(3, '0')}.sql`);
    writeFileSync(filename, buffer.join('\n') + '\n', 'utf8');
    chunkFiles.push({ table, filename, bytes: bufferBytes });
    buffer = [];
    bufferBytes = 0;
  };

  const prefix = `INSERT OR REPLACE INTO "${table}" (${colList}) VALUES\n`;
  let stmtRows = [];
  let stmtBytes = Buffer.byteLength(prefix, 'utf8') + 2;

  const flushStmt = () => {
    if (stmtRows.length === 0) return;
    const stmt = `${prefix}${stmtRows.join(',\n')};`;
    const bytes = Buffer.byteLength(stmt, 'utf8');
    if (bufferBytes > 0 && bufferBytes + bytes > MAX_CHUNK_BYTES) {
      flushChunk();
    }
    buffer.push(stmt);
    bufferBytes += bytes;
    stmtRows = [];
    stmtBytes = Buffer.byteLength(prefix, 'utf8') + 2;
  };

  for (const r of rows) {
    const rowSql = `(${cols.map((c) => sqlLiteral(r[c])).join(',')})`;
    const rowBytes = Buffer.byteLength(rowSql, 'utf8') + 2;
    if (stmtRows.length > 0 && (stmtRows.length >= MAX_ROWS_PER_STMT || stmtBytes + rowBytes > MAX_STMT_BYTES)) {
      flushStmt();
    }
    stmtRows.push(rowSql);
    stmtBytes += rowBytes;
  }
  flushStmt();
  flushChunk();

  console.log(`[d1-sync] Exported ${table}: ${rows.length.toLocaleString()} rows -> ${chunkFiles.length} SQL chunk(s)`);
  return chunkFiles;
}

function runWranglerRemoteSql(sqlFile) {
  execFileSync(
    'pnpm',
    ['--filter', '@dsh/pipeline', 'exec', 'wrangler', 'd1', 'execute', 'dsh-plugin-store', '--remote', '--file', sqlFile, '-y'],
    { stdio: 'pipe', cwd: resolve('.') },
  );
}

async function main() {
  const sqlitePath = findLocalD1Sqlite();
  const db = new Database(sqlitePath, { readonly: true });

  const outDir = '/tmp/dsh-d1-export';
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const tables = ONLY_READMES
    ? ['plugin_readmes']
    : ONLY_INSIGHTS
      ? ['plugin_insights', 'plugin_readmes']
      : ['plugins', 'plugin_sources', 'plugin_versions', 'plugin_insights', 'plugin_readmes'];

  const allChunks = [];
  for (const table of tables) {
    allChunks.push(...exportTableChunks(db, table, outDir));
  }
  db.close();

  console.log(`[d1-sync] Uploading ${allChunks.length} SQL chunk(s) to remote Cloudflare D1...`);
  for (let i = 0; i < allChunks.length; i++) {
    const ch = allChunks[i];
    const t0 = Date.now();
    try {
      runWranglerRemoteSql(ch.filename);
    } catch (err) {
      // Retry once on transient Cloudflare network blip
      console.warn(`  [retry] ${ch.table} chunk ${i + 1}/${allChunks.length}...`);
      runWranglerRemoteSql(ch.filename);
    }
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(
      `  [${String(i + 1).padStart(2)}/${allChunks.length}] OK ${ch.table} (${(ch.bytes / 1024).toFixed(0)} KB) in ${elapsed}s`,
    );
  }

  rmSync(outDir, { recursive: true, force: true });
  console.log('[d1-sync] Remote Cloudflare D1 sync complete!');
}

main().catch((err) => {
  console.error('[d1-sync] FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
