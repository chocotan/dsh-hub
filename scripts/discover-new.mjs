#!/usr/bin/env node
/**
 * Autonomous New-Plugin Discovery Runner (npm + GitHub + Code Search).
 *
 * Independently crawls:
 * 1. npm Search API weighted by recency (`maintenance=1.0&popularity=0&quality=0`)
 *    for `dsh`, `dsh-plugin`, `deepseek-harness`
 * 2. GitHub Repository Search with recent `pushed:>=` window (`topic:dsh-plugin`, `dsh-plugin`)
 * 3. GitHub Code Search (`filename:cordis.patch.yml`) when `GITHUB_TOKEN` is provided
 *
 * Diffs against our local Wrangler D1 database to isolate BRAND-NEW candidates,
 * strictly verifies `dsh.bundle` (npm packument or GitHub package.json + cordis.patch.yml),
 * and upserts every verified brand-new wild DSH plugin straight into local D1!
 *
 * Usage:
 *   node scripts/discover-new.mjs
 *   GITHUB_TOKEN=ghp_... node scripts/discover-new.mjs --days 3 --verify-limit 60
 */
import Database from 'better-sqlite3';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { classifyDshCategory } from '../packages/core/src/classifier.ts';
import { ensureSqliteSchema, getArgValue, resolveSqlitePath } from './lib/db-path.mjs';

function loadDotEnv() {
  const envPath = resolve('.env');
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env) || !process.env[key]) process.env[key] = val;
  }
}

loadDotEnv();

function argNum(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    const v = Number.parseInt(process.argv[idx + 1], 10);
    if (Number.isFinite(v) && v > 0) return v;
  }
  return fallback;
}

const DAYS = argNum('--days', 7);
const VERIFY_LIMIT = argNum('--verify-limit', 40);
const TOPIC_PAGES = argNum('--topic-pages', 3);
const AUTO_ENRICH = process.argv.includes('--enrich');
const TARGET_ARG = getArgValue('--target');
const JSON_OUT = getArgValue('--json-out');
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN ?? '').trim();

function encodeNpmName(pkg) {
  const lower = pkg.trim().toLowerCase();
  return lower.startsWith('@')
    ? `@${encodeURIComponent(lower.slice(1))}`
    : encodeURIComponent(lower);
}

function parseRepoFromUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const m = /github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/[^/\s]+\/([^\s#?]+))?/i.exec(rawUrl);
  if (!m) return null;
  return {
    owner: m[1],
    repo: m[2].replace(/\.git$/i, ''),
    subpath: (m[3] ?? '').replace(/^\/+|\/+$/g, ''),
  };
}

function parseSemverNum(ver) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(String(ver ?? '').trim());
  if (!m) return { num: 0, pre: 0 };
  const pre = m[4] ? 1 : 0;
  return {
    num: Number(m[1]) * 1e10 + Number(m[2]) * 1e6 + Number(m[3]) * 1e2 + (pre ? 0 : 1),
    pre,
  };
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'dsh-plugin-store-discover/1.0',
      ...headers,
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return null;
  return res.json();
}

async function discoverNpmRecent(queries, cutoffMs) {
  const found = new Map();
  for (const q of queries) {
    const url =
      `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}` +
      `&size=100&quality=0.0&popularity=0.0&maintenance=1.0`;
    const data = await fetchJson(url);
    for (const obj of data?.objects ?? []) {
      const pkg = obj.package;
      if (!pkg?.name) continue;
      const key = pkg.name.toLowerCase();
      // Skip official core packages
      if (key.startsWith('@deepseek-ai/')) continue;
      const pubMs = pkg.date ? Date.parse(pkg.date) : Date.now();
      if (Number.isFinite(pubMs) && pubMs < cutoffMs) continue;
      if (!found.has(key)) {
        found.set(key, {
          name: pkg.name,
          date: pkg.date ?? null,
          description: pkg.description ?? null,
          query: q,
        });
      }
    }
  }
  return Array.from(found.values());
}

async function discoverGitHubRecent(pushedSince) {
  const headers = GITHUB_TOKEN
    ? { Accept: 'application/vnd.github+json', Authorization: `Bearer ${GITHUB_TOKEN}` }
    : { Accept: 'application/vnd.github+json' };
  const found = new Map();

  const addRepo = (r, via) => {
    if (!r?.full_name || r.fork || r.archived) return;
    const key = r.full_name.toLowerCase();
    if (!found.has(key)) {
      found.set(key, {
        fullName: r.full_name,
        owner: r.owner?.login ?? r.full_name.split('/')[0],
        repo: r.name ?? r.full_name.split('/')[1],
        subpath: '',
        stars: Number(r.stargazers_count ?? 0),
        forks: Number(r.forks_count ?? 0),
        topics: Array.isArray(r.topics) ? r.topics.filter((t) => typeof t === 'string') : [],
        description: r.description ?? null,
        defaultBranch: r.default_branch ?? 'main',
        url: r.html_url,
        via,
      });
    }
  };

  // 1. Multi-page scan of https://github.com/topics/dsh-plugin (both newest updates AND top stars, no date cutoff)
  const topicScans = [
    { q: 'topic:dsh-plugin fork:false archived:false', sort: 'updated', pages: TOPIC_PAGES, via: 'topic-dsh-plugin-updated' },
    { q: 'topic:dsh-plugin fork:false archived:false', sort: 'stars', pages: Math.min(3, TOPIC_PAGES), via: 'topic-dsh-plugin-stars' },
    { q: `topic:deepseek-harness fork:false archived:false pushed:>=${pushedSince}`, sort: 'updated', pages: 1, via: 'topic-deepseek-harness' },
    { q: `dsh-plugin in:name,description fork:false archived:false pushed:>=${pushedSince}`, sort: 'updated', pages: 1, via: 'github-search' },
  ];

  for (const scan of topicScans) {
    for (let page = 1; page <= scan.pages; page++) {
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(scan.q)}&sort=${scan.sort}&order=desc&per_page=100&page=${page}`;
      const data = await fetchJson(url, headers);
      const items = data?.items ?? [];
      for (const r of items) addRepo(r, scan.via);
      if (items.length < 100) break;
    }
  }

  // Code Search catches untagged wild plugins (requires GITHUB_TOKEN)
  if (GITHUB_TOKEN) {
    const codeUrl = `https://api.github.com/search/code?q=${encodeURIComponent('filename:cordis.patch.yml')}&per_page=50`;
    const codeData = await fetchJson(codeUrl, headers);
    for (const item of codeData?.items ?? []) {
      const repo = item.repository;
      if (!repo?.full_name || repo.fork || repo.archived) continue;
      const filePath = String(item.path ?? '').replace(/^\/+/, '');
      const slash = filePath.lastIndexOf('/');
      const subpath = slash > 0 ? filePath.slice(0, slash) : '';
      if (subpath && /(^|\/)(test|tests|__tests__|fixtures|node_modules)(\/|$)/i.test(subpath)) continue;
      const key = `${repo.full_name}${subpath ? `#${subpath}` : ''}`.toLowerCase();
      if (!found.has(key)) {
        found.set(key, {
          fullName: repo.full_name,
          owner: repo.full_name.split('/')[0],
          repo: repo.full_name.split('/')[1],
          subpath,
          stars: 0,
          description: repo.description ?? null,
          defaultBranch: 'main',
          url: repo.html_url ?? `https://github.com/${repo.full_name}`,
          via: 'github-code-search',
        });
      }
    }
  }

  return Array.from(found.values());
}

async function verifyNpmDshBundle(pkgName) {
  const pack = await fetchJson(`https://registry.npmjs.org/${encodeNpmName(pkgName)}`);
  if (!pack?.versions) return null;
  const latestVer = pack['dist-tags']?.latest ?? Object.keys(pack.versions).pop();
  if (!latestVer) return null;
  const meta = pack.versions[latestVer];
  if (!meta?.dsh?.bundle) return null; // Strict DSH bundle gatekeeper!

  const rawRepo = typeof meta.repository === 'string' ? meta.repository : meta.repository?.url ?? (typeof pack.repository === 'string' ? pack.repository : pack.repository?.url);
  const gh = parseRepoFromUrl(rawRepo);
  const subDir = typeof meta.repository === 'object' ? meta.repository?.directory?.replace(/^\/+|\/+$/g, '') : '';
  const subpath = subDir || gh?.subpath || '';
  const pubIso = pack.time?.[latestVer];
  const pubTs = pubIso ? Math.floor(Date.parse(pubIso) / 1000) : Math.floor(Date.now() / 1000);

  return {
    npmName: pack.name,
    version: latestVer,
    harnessCompat: meta.engines?.dsh ?? null,
    description: pack.description ?? meta.description ?? null,
    license: typeof pack.license === 'string' ? pack.license : pack.license?.type ?? null,
    owner: gh?.owner ?? null,
    repo: gh?.repo ?? null,
    subpath,
    repoUrl: gh ? `https://github.com/${gh.owner}/${gh.repo}` : null,
    publishedAt: Number.isFinite(pubTs) ? pubTs : Math.floor(Date.now() / 1000),
    keywords: Array.isArray(meta.keywords) ? meta.keywords.filter((k) => typeof k === 'string').slice(0, 6) : [],
    cliCmd: `dsh plugin --profile web add ${pack.name}`,
  };
}

async function verifyGithubDshBundle(cand) {
  const prefix = cand.subpath ? `${cand.subpath}/` : '';
  const pkgUrl = `https://raw.githubusercontent.com/${cand.owner}/${cand.repo}/${cand.defaultBranch}/${prefix}package.json`;
  const pkg = await fetchJson(pkgUrl);
  if (!pkg || !pkg.dsh?.bundle) return null; // Strict DSH bundle gatekeeper!

  const mergedKeywords = Array.from(
    new Set([
      ...(Array.isArray(cand.topics) ? cand.topics : []),
      ...(Array.isArray(pkg.keywords) ? pkg.keywords : []),
    ].filter((k) => typeof k === 'string' && k.trim().length > 0).map((k) => k.trim().toLowerCase())),
  ).slice(0, 10);

  return {
    displayName: pkg.name || (cand.subpath ? cand.subpath.split('/').pop() : cand.repo),
    version: typeof pkg.version === 'string' ? pkg.version : '0.0.0',
    harnessCompat: pkg.engines?.dsh ?? null,
    description: cand.description ?? pkg.description ?? null,
    license: typeof pkg.license === 'string' ? pkg.license : null,
    owner: cand.owner,
    repo: cand.repo,
    subpath: cand.subpath,
    repoUrl: cand.url,
    stars: cand.stars,
    forks: Number(cand.forks ?? 0),
    keywords: mergedKeywords,
    cliCmd: cand.subpath
      ? `dsh plugin --profile web add "github:${cand.owner}/${cand.repo}#path:/${cand.subpath}"`
      : `dsh plugin --profile web add github:${cand.owner}/${cand.repo}`,
  };
}

async function main() {
  const sqlitePath = resolveSqlitePath({ allowCreate: true });
  const db = new Database(sqlitePath);
  ensureSqliteSchema(db);
  const existingNpm = new Set(
    db.prepare(`SELECT LOWER(external_id) AS k FROM plugin_sources WHERE source_type = 'npm'`).all().map((r) => r.k),
  );
  const existingGh = new Set(
    db.prepare(`SELECT LOWER(external_id) AS k FROM plugin_sources WHERE source_type = 'github'`).all().map((r) => r.k),
  );
  const existingSlugs = new Set(
    db.prepare(`SELECT LOWER(slug) AS k FROM plugins`).all().map((r) => r.k),
  );
  const existingTotal = existingSlugs.size;

  const verifiedNew = [];

  if (TARGET_ARG) {
    console.log(`[discover] Single-target submission mode: ${TARGET_ARG}`);
    const parsedGh = parseRepoFromUrl(TARGET_ARG);
    if (parsedGh) {
      const hit = await verifyGithubDshBundle(parsedGh);
      if (hit) verifiedNew.push({ kind: 'github', ...hit });
    } else {
      const cleanPkg = TARGET_ARG.replace(/^npm:/i, '').trim();
      const hit = await verifyNpmDshBundle(cleanPkg);
      if (hit) verifiedNew.push({ kind: 'npm', ...hit });
    }
    if (verifiedNew.length === 0) {
      const result = { ok: false, target: TARGET_ARG, error: 'Could not verify a valid dsh.bundle plugin at target.' };
      if (JSON_OUT) writeFileSync(resolve(JSON_OUT), JSON.stringify(result, null, 2));
      console.error(`[discover] ${result.error}`);
      db.close();
      process.exit(1);
    }
  } else {
    const cutoffMs = Date.now() - DAYS * 86_400 * 1000;
    const pushedSince = new Date(cutoffMs).toISOString().slice(0, 10);

    console.log(`[discover] Existing plugins in SQLite (${sqlitePath}): ${existingTotal.toLocaleString()}`);
    console.log(`[discover] Scanning npm (last ${DAYS}d) & GitHub (pushed >= ${pushedSince}${GITHUB_TOKEN ? ' + Code Search' : ''})...`);

    const [npmCands, ghCands] = await Promise.all([
      discoverNpmRecent(['dsh-plugin', 'deepseek-harness', 'dsh'], cutoffMs),
      discoverGitHubRecent(pushedSince),
    ]);

    const novelNpm = npmCands.filter((c) => !existingNpm.has(c.name.toLowerCase()));
    const novelGh = ghCands.filter((c) => {
      const ext = `${c.owner}/${c.repo}${c.subpath ? `#${c.subpath}` : ''}`.toLowerCase();
      const slug = `${c.owner}/${c.repo}${c.subpath ? `/${c.subpath}` : ''}`.toLowerCase();
      return !existingGh.has(ext) && !existingSlugs.has(slug);
    });

    console.log(`[discover] Candidates found -> npm: ${npmCands.length} (${novelNpm.length} NOT in DB) | GitHub: ${ghCands.length} (${novelGh.length} NOT in DB)`);

    // Verify novel npm candidates in parallel batches of 8
    const npmToCheck = novelNpm.slice(0, VERIFY_LIMIT);
    for (let i = 0; i < npmToCheck.length; i += 8) {
      const batch = npmToCheck.slice(i, i + 8);
      const results = await Promise.all(batch.map((c) => verifyNpmDshBundle(c.name)));
      for (const hit of results) {
        if (hit) verifiedNew.push({ kind: 'npm', ...hit });
      }
    }

    // Verify novel GitHub candidates in parallel batches of 8
    const ghToCheck = novelGh.slice(0, VERIFY_LIMIT);
    for (let i = 0; i < ghToCheck.length; i += 8) {
      const batch = ghToCheck.slice(i, i + 8);
      const results = await Promise.all(batch.map((c) => verifyGithubDshBundle(c)));
      for (const hit of results) {
        if (hit) verifiedNew.push({ kind: 'github', ...hit });
      }
    }
  }

  console.log(`[discover] Verified brand-new dsh.bundle plugins: ${verifiedNew.length}`);

  const now = Math.floor(Date.now() / 1000);
  const upsertPlugin = db.prepare(`
    INSERT OR IGNORE INTO plugins (
      id, slug, display_name, search_key, owner, repo, subpath, repo_url,
      description, license, default_branch, stars, forks, weekly_downloads,
      latest_version, latest_published_at, priority, next_check_at,
      sync_locked_until, ai_status, status, created_at, updated_at
    ) VALUES (
      @id, @slug, @display_name, @search_key, @owner, @repo, @subpath, @repo_url,
      @description, @license, 'main', @stars, @forks, 0,
      @latest_version, @latest_published_at, 50, @next_check_at,
      0, 'pending', 'active', @now, @now
    )
  `);
  const upsertSource = db.prepare(`
    INSERT OR IGNORE INTO plugin_sources (plugin_id, source_type, external_id, external_url, last_synced_at)
    VALUES (@plugin_id, @source_type, @external_id, @external_url, @now)
  `);
  const upsertVersion = db.prepare(`
    INSERT OR IGNORE INTO plugin_versions (
      plugin_id, version, semver_num, is_prerelease, published_at,
      runtime, harness_compat, package_verified, install_snippets_json, config_schema_json, dependencies_json
    ) VALUES (
      @plugin_id, @version, @semver_num, @is_prerelease, @published_at,
      'node', @harness_compat, @package_verified, @install_snippets_json, '[]', '[]'
    )
  `);
  const upsertInsight = db.prepare(`
    INSERT OR IGNORE INTO plugin_insights (
      plugin_id, context_hash, prompt_version, enrichment_source,
      category, tags_json, tldr_zh, tldr_en, tldr_ja,
      use_cases_json, capabilities_json, security_level, permissions_json,
      security_note_zh, security_note_en, updated_at
    ) VALUES (
      @plugin_id, @context_hash, 'rule-v1', 'cloud-agent',
      @category, @tags_json, @tldr_zh, @tldr_en, NULL,
      '[]', '[]', 'low', '[]', '', '', @now
    )
  `);

  let inserted = 0;
  const touchedSlugs = [];
  const tx = db.transaction((items) => {
    for (const item of items) {
      const slug =
        item.owner && item.repo
          ? (item.subpath ? `${item.owner}/${item.repo}/${item.subpath}` : `${item.owner}/${item.repo}`)
          : `npm/${item.npmName}`;
      touchedSlugs.push(slug);
      if (existingSlugs.has(slug.toLowerCase())) continue;

      const id =
        item.owner && item.repo
          ? `gh:${item.owner.toLowerCase()}/${item.repo.toLowerCase()}${item.subpath ? `#${item.subpath}` : ''}`
          : `npm:${item.npmName.toLowerCase()}`;
      const displayName = item.npmName ?? item.displayName ?? slug;
      const searchKey = [displayName, slug, item.owner, item.repo, item.npmName, ...(item.keywords ?? [])]
        .filter(Boolean)
        .map((s) => String(s).toLowerCase())
        .join(' ')
        .slice(0, 512);

      const res = upsertPlugin.run({
        id,
        slug,
        display_name: displayName,
        search_key: searchKey,
        owner: item.owner ?? null,
        repo: item.repo ?? null,
        subpath: item.subpath ?? '',
        repo_url: item.repoUrl ?? null,
        description: item.description ?? null,
        license: item.license ?? null,
        stars: item.stars ?? 0,
        forks: item.forks ?? 0,
        latest_version: item.version ?? null,
        latest_published_at: item.publishedAt ?? now,
        next_check_at: now + 3600,
        now,
      });

      if (res.changes > 0) {
        existingSlugs.add(slug.toLowerCase());
        inserted++;
        if (item.npmName) {
          upsertSource.run({
            plugin_id: id,
            source_type: 'npm',
            external_id: item.npmName,
            external_url: `https://www.npmjs.com/package/${item.npmName}`,
            now,
          });
        }
        if (item.owner && item.repo) {
          const ghExt = item.subpath ? `${item.owner}/${item.repo}#${item.subpath}` : `${item.owner}/${item.repo}`;
          upsertSource.run({
            plugin_id: id,
            source_type: 'github',
            external_id: ghExt,
            external_url: item.repoUrl ?? `https://github.com/${item.owner}/${item.repo}`,
            now,
          });
        }
        const { num, pre } = parseSemverNum(item.version);
        upsertVersion.run({
          plugin_id: id,
          version: item.version ?? '0.0.0',
          semver_num: num,
          is_prerelease: pre,
          published_at: item.publishedAt ?? now,
          harness_compat: item.harnessCompat ?? null,
          package_verified: item.npmName ? 1 : 0,
          install_snippets_json: JSON.stringify({ cli: item.cliCmd }),
        });
        const cls = classifyDshCategory({
          name: displayName,
          slug,
          description: item.description,
          keywords: item.keywords,
        });
        upsertInsight.run({
          plugin_id: id,
          context_hash: `rule:${id}`,
          category: cls.category,
          tags_json: JSON.stringify(item.keywords ?? []),
          tldr_zh: String(item.description ?? displayName).slice(0, 240),
          tldr_en: String(item.description ?? displayName).slice(0, 240),
          now,
        });
        console.log(`  + [NEW ${item.kind.toUpperCase()}] [${cls.category}] ${displayName}@${item.version} (${slug}) — ${(item.description ?? '').slice(0, 72)}`);
      }
    }
  });

  tx(verifiedNew);
  const newTotal = db.prepare(`SELECT COUNT(*) AS cnt FROM plugins WHERE status = 'active'`).get().cnt;
  db.close();

  console.log(`[discover] Done! Newly ingested wild DSH plugins: ${inserted} (DB total: ${newTotal.toLocaleString()})`);

  if (JSON_OUT) {
    writeFileSync(
      resolve(JSON_OUT),
      JSON.stringify(
        {
          ok: true,
          inserted,
          slugs: touchedSlugs,
          totalActive: newTotal,
        },
        null,
        2,
      ),
    );
  }

  if (AUTO_ENRICH && inserted > 0) {
    console.log(`[discover] --enrich enabled: chaining editorial AI overview generation for ${inserted} new plugins...`);
    const child = spawnSync(
      process.execPath,
      [resolve('scripts/enrich-pending.mjs'), '--db', sqlitePath, '--limit', String(inserted), '--concurrency', '6'],
      { stdio: 'inherit', env: process.env },
    );
    if (child.status !== 0) {
      throw new Error(`Chained enrich-pending exited with code ${child.status}`);
    }
  }
}

main().catch((err) => {
  console.error('[discover] FAILED:', err);
  process.exit(1);
});
