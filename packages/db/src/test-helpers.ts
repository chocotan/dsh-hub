import Database from 'better-sqlite3';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(__dirname, '../migrations');
const ALL_MIGRATION_SQLS = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith('.sql') && !f.includes('default_seeds'))
  .sort()
  .map((f) => readFileSync(resolve(MIGRATIONS_DIR, f), 'utf8'));

export const INIT_MIGRATION_SQL = ALL_MIGRATION_SQLS.join('\n');

/**
 * Lightweight in-memory better-sqlite3 adapter implementing Cloudflare's D1Database contract
 * for fast deterministic unit & integration testing.
 */
export function createInMemoryD1(): { d1: D1Database; sqlite: Database.Database } {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  for (const sql of ALL_MIGRATION_SQLS) {
    sqlite.exec(sql);
  }

  function makePrepared(query: string, bound: unknown[] = []): D1PreparedStatement {
    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]) {
        return makePrepared(query, values);
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const row = sqlite.prepare(query).get(...bound) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const info = sqlite.prepare(query).run(...bound);
        return {
          results: [] as T[],
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: info.changes,
            last_row_id: Number(info.lastInsertRowid),
            changed_db: info.changes > 0,
            changes: info.changes,
          },
        };
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const rows = sqlite.prepare(query).all(...bound) as T[];
        return {
          results: rows,
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0,
          },
        };
      },
      raw: (async (options?: { columnNames?: boolean }) => {
        const prepared = sqlite.prepare(query).raw(true);
        const rows = prepared.all(...bound);
        if (options?.columnNames) {
          const cols = sqlite.prepare(query).columns().map((c) => c.name);
          return [cols, ...rows];
        }
        return rows;
      }) as D1PreparedStatement['raw'],
    };
    (stmt as unknown as { __query: string; __bound: unknown[] }).__query = query;
    (stmt as unknown as { __query: string; __bound: unknown[] }).__bound = bound;
    return stmt;
  }

  const d1 = {
    prepare(query: string) {
      return makePrepared(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      const tx = sqlite.transaction((stmts: D1PreparedStatement[]) => {
        for (const s of stmts) {
          const internal = s as unknown as { __query: string; __bound: unknown[] };
          const compiled = sqlite.prepare(internal.__query);
          if (compiled.reader) {
            const rows = compiled.all(...internal.__bound) as T[];
            results.push({
              results: rows,
              success: true,
              meta: {
                duration: 0,
                size_after: 0,
                rows_read: rows.length,
                rows_written: 0,
                last_row_id: 0,
                changed_db: false,
                changes: 0,
              },
            });
          } else {
            const info = compiled.run(...internal.__bound);
            results.push({
              results: [] as T[],
              success: true,
              meta: {
                duration: 0,
                size_after: 0,
                rows_read: 0,
                rows_written: info.changes,
                last_row_id: Number(info.lastInsertRowid),
                changed_db: info.changes > 0,
                changes: info.changes,
              },
            });
          }
        }
      });
      tx(statements);
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession(): D1DatabaseSession {
      throw new Error('withSession not mocked in in-memory D1');
    },
  } as unknown as D1Database;

  return { d1, sqlite };
}
