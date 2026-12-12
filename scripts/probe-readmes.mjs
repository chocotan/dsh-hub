#!/usr/bin/env node
/**
 * Incremental Native README Prober for High-Signal Plugins.
 *
 * Fetches native GitHub README.md / README.zh-CN.md / README.en.md (falling back
 * to npm registry packument README) into `plugin_readmes` so static SSG builds
 * bake complete, SEO-indexable documentation directly into HTML.
 *
 * Usage:
 *   node scripts/probe-readmes.mjs --indexable-only --limit 200
 *   node scripts/probe-readmes.mjs --db data/catalog.sqlite --slugs bowenliang123/dsh-context
 */
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { getArgValue, resolveSqlitePath } from './lib/db-path.mjs';

function argNum(flag, fallback) {
  const v = Number.parseInt(getArgValue(flag), 10);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

const INDEXABLE_ONLY = process.argv.includes('--indexable-only');
const FORCE = process.argv.includes('--force');
const LIMIT = argNum('--limit', 200);
const CONCURRENCY = argNum('--concurrency', 8);
const SLUGS = getArgValue('--slugs')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function sha256Hex(str) {
  return createHash('sha256').update(str).digest('hex');
}

function encodeNpmName(pkg) {
  const lower = pkg.trim().toLowerCase();
  return lower.startsWith('@')
    ? `@${encodeURIComponent(lower.slice(1))}`
    : encodeURIComponent(lower);
}

function detectReadmeLang(md) {
  // Strip HTML tags, URLs, and code blocks so shields.io badge walls don't fool CJK ratio detection
  const stripped = String(md ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3500);
  const cjk = (stripped.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const kana = (stripped.match(/[\u3040-\u30ff]/g) ?? []).length;
  if (kana >= 15) return 'ja';
  if (cjk >= 30 && cjk / Math.max(1, stripped.length) > 0.08) return 'zh-CN';
  return 'en';
}

async function fetchTextSafe(url, timeoutMs = 8000) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'dsh-plugin-store-readme-prober/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.trim().length >= 30 ? text : null;
  } catch {
    return null;
  }
}

function extractLinkedReadmePaths(md) {
  const zhLinks = [];
  const enLinks = [];
  const re = /\[([^\]]{1,40})\]\(([^)\s#]+\.md)\)/gi;
  let m;
  while ((m = re.exec(String(md ?? '').slice(0, 2500))) !== null) {
    const label = m[1].toLowerCase();
    const href = m[2].replace(/^\.\//, '');
    if (/^https?:\/\//i.test(href) || href.startsWith('..')) continue;
    if (/中文|简体|zh|cn/i.test(label) || /(?:zh|cn)/i.test(href)) zhLinks.push(href);
    else if (/english|en\b/i.test(label) || /(?:^|[._-])en(?:[._-]|$)/i.test(href)) enLinks.push(href);
  }
  return { zhLinks, enLinks };
}

async function probePluginReadmes(row) {
  const found = {};
  const branch = row.default_branch || 'HEAD';
  const sub = (row.subpath || '').replace(/^\/+|\/+$/g, '');
  const base =
    row.owner && row.repo
      ? `https://raw.githubusercontent.com/${row.owner}/${row.repo}/${branch}${sub ? `/${sub}` : ''}`
      : null;

  if (base) {
    let primaryMd = null;
    for (const fname of ['README.md', 'readme.md', 'Readme.md']) {
      const text = await fetchTextSafe(`${base}/${fname}`);
      if (text) {
        primaryMd = text.slice(0, 60_000);
        const lang = detectReadmeLang(primaryMd);
        found[lang] = primaryMd;
        break;
      }
    }

    const linked = extractLinkedReadmePaths(primaryMd);

    // Probe native secondary language READMEs (checking explicit links inside README.md first)
    if (!found['zh-CN']) {
      const zhCandidates = Array.from(
        new Set([
          ...linked.zhLinks,
          'README.zh-CN.md',
          'README.zh.md',
          'README_zh-CN.md',
          'README_zh.md',
          'README_ZH.md',
          'README_CN.md',
          'README-zh.md',
          'README-zh-CN.md',
          'README.zh-Hans.md',
        ]),
      );
      for (const fname of zhCandidates) {
        const text = await fetchTextSafe(`${base}/${fname}`, 4500);
        if (text) {
          found['zh-CN'] = text.slice(0, 60_000);
          break;
        }
      }
    }
    if (!found.en) {
      const enCandidates = Array.from(
        new Set([
          ...linked.enLinks,
          'README.en.md',
          'README_EN.md',
          'README.en-US.md',
          'README-en.md',
          'README_en.md',
        ]),
      );
      for (const fname of enCandidates) {
        const text = await fetchTextSafe(`${base}/${fname}`, 4500);
        if (text) {
          found.en = text.slice(0, 60_000);
          break;
        }
      }
    }
  }

  // Fallback to npm packument readme if GitHub raw returned nothing
  if (Object.keys(found).length === 0 && row.npm_name) {
    try {
      const res = await fetch(`https://registry.npmjs.org/${encodeNpmName(row.npm_name)}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'dsh-plugin-store-readme-prober/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.readme === 'string' && data.readme.trim().length >= 30) {
          const lang = detectReadmeLang(data.readme);
          found[lang] = data.readme.slice(0, 60_000);
        }
      }
    } catch {}
  }

  return found;
}

async function runPool(items, concurrency, fn) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const dbPath = resolveSqlitePath();
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');

  let rows = [];
  if (SLUGS.length > 0) {
    const placeholders = SLUGS.map(() => '?').join(', ');
    rows = db
      .prepare(
        `SELECT p.id, p.slug, p.owner, p.repo, p.subpath, p.default_branch, p.stars, p.weekly_downloads,
                (SELECT ps.external_id FROM plugin_sources ps WHERE ps.plugin_id = p.id AND ps.source_type = 'npm' LIMIT 1) AS npm_name
         FROM plugins p
         WHERE p.slug IN (${placeholders})`,
      )
      .all(...SLUGS);
  } else {
    const indexFilter = INDEXABLE_ONLY
      ? `AND (p.stars >= 15 OR p.weekly_downloads >= 5000 OR i.prompt_version = 'v3-editorial')`
      : '';
    const missingFilter = FORCE
      ? ''
      : `AND (
           NOT EXISTS (SELECT 1 FROM plugin_readmes r WHERE r.plugin_id = p.id AND r.lang = 'zh-CN' AND length(r.content_md) > 300)
           OR NOT EXISTS (SELECT 1 FROM plugin_readmes r WHERE r.plugin_id = p.id AND r.lang = 'en' AND length(r.content_md) > 300)
         )`;
    rows = db
      .prepare(
        `SELECT p.id, p.slug, p.owner, p.repo, p.subpath, p.default_branch, p.stars, p.weekly_downloads,
                (SELECT ps.external_id FROM plugin_sources ps WHERE ps.plugin_id = p.id AND ps.source_type = 'npm' LIMIT 1) AS npm_name
         FROM plugins p
         LEFT JOIN plugin_insights i ON i.plugin_id = p.id
         WHERE p.status = 'active'
           ${indexFilter}
           ${missingFilter}
         ORDER BY p.stars DESC, p.weekly_downloads DESC
         LIMIT ?`,
      )
      .all(LIMIT);
  }

  console.log(
    `[probe-readmes] DB=${dbPath} | targets=${rows.length} (indexableOnly=${INDEXABLE_ONLY}, force=${FORCE}, concurrency=${CONCURRENCY})`,
  );

  const upsertReadme = db.prepare(`
    INSERT INTO plugin_readmes (plugin_id, lang, source_sha256, content_md, is_translated, updated_at)
    VALUES (@plugin_id, @lang, @source_sha256, @content_md, 0, @now)
    ON CONFLICT(plugin_id, lang) DO UPDATE SET
      source_sha256 = excluded.source_sha256,
      content_md = excluded.content_md,
      is_translated = CASE WHEN plugin_readmes.is_translated = 1 THEN 0 ELSE plugin_readmes.is_translated END,
      updated_at = excluded.updated_at
    WHERE plugin_readmes.source_sha256 != excluded.source_sha256 OR plugin_readmes.is_translated = 1
  `);

  let savedPlugins = 0;
  let savedDocs = 0;
  let skipped = 0;
  const now = Math.floor(Date.now() / 1000);

  await runPool(rows, CONCURRENCY, async (row) => {
    const found = await probePluginReadmes(row);
    const langs = Object.keys(found);
    if (langs.length === 0) {
      skipped++;
      return;
    }
    savedPlugins++;
    for (const lang of langs) {
      const md = found[lang];
      upsertReadme.run({
        plugin_id: row.id,
        lang,
        source_sha256: sha256Hex(md),
        content_md: md,
        now,
      });
      savedDocs++;
    }
  });

  db.close();
  console.log(`[probe-readmes] Done! pluginsWithReadme=${savedPlugins}, docsSaved=${savedDocs}, empty=${skipped}`);
}

main().catch((err) => {
  console.error('[probe-readmes] FAILED:', err);
  process.exit(1);
});
