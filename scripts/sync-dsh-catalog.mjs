#!/usr/bin/env node
/**
 * Bulk-imports the full real DeepSeek Harness community plugin ecosystem
 * from https://awesome-dsh-plugin.com/plugins.json (15,000+ real plugins)
 * into our local Wrangler D1 SQLite database while preserving any existing
 * AI Project Overviews (`overview_zh/en/ja`) and READMEs.
 *
 * Usage:
 *   node scripts/sync-dsh-catalog.mjs
 *   node scripts/sync-dsh-catalog.mjs --limit 2000
 */
import Database from 'better-sqlite3';
import { ensureSqliteSchema, resolveSqlitePath } from './lib/db-path.mjs';

const CATALOG_URL = process.env.DSH_CATALOG_URL ?? 'https://awesome-dsh-plugin.com/plugins.json';

const limitArgIdx = process.argv.indexOf('--limit');
const maxItems =
  limitArgIdx !== -1 && process.argv[limitArgIdx + 1]
    ? Number.parseInt(process.argv[limitArgIdx + 1], 10)
    : 0;

function parseSemverNum(ver) {
  if (!ver) return { num: 0, pre: 0 };
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(String(ver).trim());
  if (!m) return { num: 0, pre: 0 };
  const major = Number.parseInt(m[1], 10);
  const minor = Number.parseInt(m[2], 10);
  const patch = Number.parseInt(m[3], 10);
  const pre = m[4] ? 1 : 0;
  // 64-bit safe JS number encoding matching @dsh/core
  const num = major * 1e10 + minor * 1e6 + patch * 1e2 + (pre ? 0 : 1);
  return { num, pre };
}

function buildSearchKey(parts) {
  const tokens = [];
  const seen = new Set();
  for (const raw of parts) {
    if (!raw) continue;
    const clean = String(raw).trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    tokens.push(clean);
  }
  return tokens.join(' ').slice(0, 512);
}

function parseRepoFromUrl(url) {
  if (!url) return null;
  const m = /github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/[^/\s]+\/([^\s#?]+))?/i.exec(url);
  if (!m) return null;
  return {
    owner: m[1],
    repo: m[2].replace(/\.git$/i, ''),
    subpath: (m[3] ?? '').replace(/^\/+|\/+$/g, ''),
  };
}

function parseDateUnix(iso) {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.floor(t / 1000) : null;
}

const VALID_CATEGORIES = new Set([
  'agi', 'ui', 'usage', 'theme', 'model', 'identity', 'session', 'memory',
  'tools', 'wsl', 'browser', 'vision', 'voice', 'docs', 'skill', 'workflow',
  'git', 'notify', 'dev', 'security', 'remote', 'market', 'fun',
  'coding', 'devops', 'database', 'search', 'filesystem', 'productivity', 'other',
]);

async function main() {
  const sqlitePath = resolveSqlitePath({ allowCreate: true });
  console.log(`[sync] Target SQLite: ${sqlitePath}`);
  console.log(`[sync] Fetching ${CATALOG_URL}...`);

  const res = await fetch(CATALOG_URL, {
    headers: { Accept: 'application/json', 'User-Agent': 'dsh-plugin-store-sync/1.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${CATALOG_URL}`);
  const payload = await res.json();
  const all = Array.isArray(payload.plugins) ? payload.plugins : [];
  console.log(`[sync] Fetched ${all.length.toLocaleString()} real DSH plugins.`);

  // Sort by stars + downloads descending so if --limit is passed we keep the best
  const sorted = [...all].sort(
    (a, b) =>
      (Number(b.stars ?? 0) - Number(a.stars ?? 0)) ||
      (Number(b.downloads ?? 0) - Number(a.downloads ?? 0)),
  );
  const selected = maxItems > 0 ? sorted.slice(0, maxItems) : sorted;

  const db = new Database(sqlitePath);
  ensureSqliteSchema(db);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');

  const now = Math.floor(Date.now() / 1000);

  const upsertPlugin = db.prepare(`
    INSERT INTO plugins (
      id, slug, display_name, search_key, owner, repo, subpath, repo_url,
      description, default_branch, stars, forks, weekly_downloads,
      latest_version, latest_published_at, priority, next_check_at,
      sync_locked_until, ai_status, status, created_at, updated_at
    ) VALUES (
      @id, @slug, @display_name, @search_key, @owner, @repo, @subpath, @repo_url,
      @description, 'main', @stars, 0, @weekly_downloads,
      @latest_version, @latest_published_at, 10, @next_check_at,
      0, 'ready', 'active', @created_at, @updated_at
    )
    ON CONFLICT(id) DO UPDATE SET
      display_name = excluded.display_name,
      search_key = excluded.search_key,
      stars = MAX(plugins.stars, excluded.stars),
      weekly_downloads = MAX(plugins.weekly_downloads, excluded.weekly_downloads),
      latest_version = COALESCE(excluded.latest_version, plugins.latest_version),
      latest_published_at = COALESCE(excluded.latest_published_at, plugins.latest_published_at),
      description = COALESCE(plugins.description, excluded.description),
      updated_at = excluded.updated_at
  `);

  const upsertSource = db.prepare(`
    INSERT INTO plugin_sources (plugin_id, source_type, external_id, external_url, last_synced_at)
    VALUES (@plugin_id, @source_type, @external_id, @external_url, @now)
    ON CONFLICT(source_type, external_id) DO UPDATE SET
      external_url = excluded.external_url,
      last_synced_at = excluded.last_synced_at
  `);

  const upsertVersion = db.prepare(`
    INSERT INTO plugin_versions (
      plugin_id, version, semver_num, is_prerelease, published_at,
      runtime, package_verified, install_snippets_json, config_schema_json, dependencies_json
    ) VALUES (
      @plugin_id, @version, @semver_num, @is_prerelease, @published_at,
      'node', @package_verified, @install_snippets_json, '[]', '[]'
    )
    ON CONFLICT(plugin_id, version) DO UPDATE SET
      package_verified = MAX(plugin_versions.package_verified, excluded.package_verified),
      install_snippets_json = CASE
        WHEN plugin_versions.install_snippets_json = '{}' THEN excluded.install_snippets_json
        ELSE plugin_versions.install_snippets_json
      END
  `);

  // Preserve existing AI overviews / richer insights when already enriched
  const upsertInsight = db.prepare(`
    INSERT INTO plugin_insights (
      plugin_id, context_hash, prompt_version, enrichment_source,
      category, tags_json, tldr_zh, tldr_en, tldr_ja,
      use_cases_json, capabilities_json, security_level, permissions_json,
      security_note_zh, security_note_en, updated_at
    ) VALUES (
      @plugin_id, @context_hash, 'catalog-v1', 'cloud-agent',
      @category, @tags_json, @tldr_zh, @tldr_en, NULL,
      '[]', '[]', 'low', @permissions_json,
      '', '', @now
    )
    ON CONFLICT(plugin_id) DO UPDATE SET
      category = excluded.category,
      tldr_zh = COALESCE(plugin_insights.tldr_zh, excluded.tldr_zh),
      tldr_en = COALESCE(plugin_insights.tldr_en, excluded.tldr_en),
      updated_at = excluded.updated_at
  `);

  // Look up existing slugs to avoid unique slug collisions on id mismatch
  const existingBySlug = new Map();
  for (const row of db.prepare('SELECT id, slug FROM plugins').all()) {
    existingBySlug.set(String(row.slug).toLowerCase(), String(row.id));
  }

  let imported = 0;
  let skipped = 0;

  const tx = db.transaction((items) => {
    for (const p of items) {
      const gh = parseRepoFromUrl(p.url);
      const npmName = typeof p.npm === 'string' && p.npm.trim() ? p.npm.trim() : null;
      const owner = gh?.owner ?? (typeof p.owner === 'string' ? p.owner.trim() : null);
      const repo = gh?.repo ?? (typeof p.name === 'string' ? p.name.trim() : null);
      const subpath = gh?.subpath ?? '';

      const slug = owner && repo
        ? (subpath ? `${owner}/${repo}/${subpath}` : `${owner}/${repo}`)
        : (npmName ? `npm/${npmName}` : null);
      if (!slug) {
        skipped++;
        continue;
      }

      const canonicalId =
        existingBySlug.get(slug.toLowerCase()) ??
        (owner && repo
          ? `gh:${owner.toLowerCase()}/${repo.toLowerCase()}${subpath ? `#${subpath}` : ''}`
          : `npm:${npmName.toLowerCase()}`);

      existingBySlug.set(slug.toLowerCase(), canonicalId);

      const displayName = (typeof p.name === 'string' && p.name.trim()) || npmName || repo || slug;
      const descEn = typeof p.description === 'object' && p.description ? p.description.en ?? null : (typeof p.description === 'string' ? p.description : null);
      const descZh = typeof p.description === 'object' && p.description ? p.description.zh ?? null : null;

      const rawCats = Array.isArray(p.category) ? p.category : [p.category];
      const primaryCat = rawCats.find((c) => typeof c === 'string' && VALID_CATEGORIES.has(c)) ?? 'other';
      const tags = rawCats.filter((c) => typeof c === 'string' && c.length > 0).slice(0, 6);

      // awesome-dsh-plugin downloads is 30-day window; convert to approximate weekly downloads
      const monthlyDl = Number(p.downloads ?? 0);
      const weeklyDl = monthlyDl > 0 ? Math.max(1, Math.round(monthlyDl / 4.28)) : 0;
      const stars = Number(p.stars ?? 0);
      const addedTs = parseDateUnix(p.added) ?? now;
      const version = typeof p.version === 'string' && p.version.trim() ? p.version.trim() : null;
      const cliCmd =
        (typeof p.install === 'string' && p.install.trim()) ||
        (npmName
          ? `dsh plugin --profile web add ${npmName}`
          : `dsh plugin --profile web add github:${owner}/${repo}`);

      const searchKey = buildSearchKey([
        displayName,
        slug,
        owner,
        repo,
        npmName,
        ...tags,
      ]);

      upsertPlugin.run({
        id: canonicalId,
        slug,
        display_name: displayName,
        search_key: searchKey,
        owner,
        repo,
        subpath,
        repo_url: p.url ?? (owner && repo ? `https://github.com/${owner}/${repo}` : null),
        description: descEn ?? descZh ?? null,
        stars,
        weekly_downloads: weeklyDl,
        latest_version: version,
        latest_published_at: addedTs,
        next_check_at: now + 86_400,
        created_at: addedTs,
        updated_at: now,
      });

      if (owner && repo) {
        const ghExtId = subpath ? `${owner}/${repo}#${subpath}` : `${owner}/${repo}`;
        upsertSource.run({
          plugin_id: canonicalId,
          source_type: 'github',
          external_id: ghExtId,
          external_url: p.url ?? `https://github.com/${owner}/${repo}`,
          now,
        });
      }
      if (npmName) {
        upsertSource.run({
          plugin_id: canonicalId,
          source_type: 'npm',
          external_id: npmName,
          external_url: `https://www.npmjs.com/package/${npmName}`,
          now,
        });
      }

      const verStr = version ?? '0.0.0';
      const { num, pre } = parseSemverNum(verStr);
      upsertVersion.run({
        plugin_id: canonicalId,
        version: verStr,
        semver_num: num,
        is_prerelease: pre,
        published_at: addedTs,
        package_verified: npmName ? 1 : 0,
        install_snippets_json: JSON.stringify({ cli: cliCmd }),
      });

      const perms = Array.isArray(p.capabilities)
        ? p.capabilities.filter((x) => typeof x === 'string').slice(0, 12)
        : [];
      upsertInsight.run({
        plugin_id: canonicalId,
        context_hash: `catalog:${canonicalId}`,
        category: primaryCat,
        tags_json: JSON.stringify(tags),
        tldr_zh: descZh ? String(descZh).slice(0, 240) : null,
        tldr_en: descEn ? String(descEn).slice(0, 240) : null,
        permissions_json: JSON.stringify(perms),
        now,
      });

      imported++;
    }
  });

  const t0 = Date.now();
  tx(selected);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  const totalCount = db.prepare(`SELECT COUNT(*) AS cnt FROM plugins WHERE status = 'active'`).get().cnt;
  const npmCount = db.prepare(`SELECT COUNT(DISTINCT plugin_id) AS cnt FROM plugin_sources WHERE source_type = 'npm'`).get().cnt;
  const catCount = db.prepare(`SELECT COUNT(DISTINCT category) AS cnt FROM plugin_insights`).get().cnt;
  db.close();

  console.log(`[sync] Imported ${imported.toLocaleString()} plugins (skipped ${skipped}) in ${elapsed}s!`);
  console.log(`[sync] Local D1 totals -> Active plugins: ${totalCount.toLocaleString()} | npm one-click: ${npmCount.toLocaleString()} | Categories: ${catCount}`);
}

main().catch((err) => {
  console.error('[sync] FAILED:', err);
  process.exit(1);
});
