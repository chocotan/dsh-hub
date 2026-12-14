#!/usr/bin/env node
/**
 * Two-Tier Classification & Editorial AI Overview Generator (`v3-editorial`).
 *
 * Modes:
 *   Default:            Processes `ai_status = 'pending'` plugins (new discoveries).
 *   --missing-overview: Backfills Top active plugins missing a valid `v3-editorial` overview
 *                       ordered by `stars DESC, weekly_downloads DESC`.
 *   --slugs a,b,c:      Regenerates specific plugin slugs on demand.
 *   --rules-only:       Deterministic 23-category Tier-1 rule classifier only ($0, 0ms).
 *   --concurrency <N>:  Parallel DeepSeek worker count (default 8).
 *   --limit <N>:        Max plugins to process in this run (default 50).
 *
 * Automatically loads `.env` from workspace root if present (without overriding existing env vars).
 */
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  classifyDshCategory,
  DSH_PRIMARY_CATEGORIES,
  isDshPrimaryCategory,
} from '../packages/core/src/classifier.ts';
import {
  buildEditorialOverviewInstructions,
  buildEditorialUserContext,
  MIN_OVERVIEW_ZH_CHARS,
  OVERVIEW_PROMPT_VERSION,
  validateOverviewQuality,
} from '../packages/core/src/overview-template.ts';
import { translateMarkdownReadme } from '../packages/core/src/translator.ts';
import { resolveSqlitePath } from './lib/db-path.mjs';

function loadDotEnv() {
  const envPath = resolve('.env');
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = val;
    }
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

function argStr(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  return '';
}

const RULES_ONLY = process.argv.includes('--rules-only');
const MISSING_OVERVIEW = process.argv.includes('--missing-overview');
const MISSING_TRANSLATION = process.argv.includes('--missing-translation');
const TRANSLATE_README = process.argv.includes('--translate-readme');
const TRANSLATE_ONLY = process.argv.includes('--translate-only');
const SLUGS_ARG = argStr('--slugs');
const TARGET_SLUGS = SLUGS_ARG
  ? SLUGS_ARG.split(',').map((s) => s.trim()).filter(Boolean)
  : [];
const LIMIT = argNum('--limit', 50);
const RPM = argNum('--rpm', 0);
const CONCURRENCY = RPM > 0 && RPM <= 2 ? 1 : argNum('--concurrency', 8);

const DEEPSEEK_API_KEY = (process.env.DEEPSEEK_API_KEY ?? '').trim();
const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com/v1').replace(/\/+$/, '');
const DEEPSEEK_MODEL = (process.env.DEEPSEEK_MODEL ?? 'deepseek-chat').trim();
const DEEPSEEK_MAX_TOKENS = Math.min(
  8192,
  Math.max(1024, Number.parseInt(process.env.DEEPSEEK_MAX_TOKENS ?? '', 10) || 4096),
);

let lastAiWindowMs = 0;
async function paceAiRequest() {
  if (RPM <= 0) return;
  const minIntervalMs = Math.ceil(60_000 / RPM);
  const now = Date.now();
  const waitMs = lastAiWindowMs > 0 ? Math.max(0, lastAiWindowMs + minIntervalMs - now) : 0;
  if (waitMs > 0) {
    console.log(`  [rate-limit] RPM=${RPM} pacing: waiting ${(waitMs / 1000).toFixed(1)}s...`);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  lastAiWindowMs = Date.now();
}

function encodeNpmName(pkg) {
  const lower = pkg.trim().toLowerCase();
  return lower.startsWith('@')
    ? `@${encodeURIComponent(lower.slice(1))}`
    : encodeURIComponent(lower);
}

function detectReadmeLang(md) {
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

function sha256Hex(str) {
  return createHash('sha256').update(str).digest('hex');
}

async function fetchTextSafe(url, timeoutMs = 6000) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'dsh-plugin-store-enricher/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim() || text.trimStart().startsWith('<!DOCTYPE html')) return null;
    return text;
  } catch {
    return null;
  }
}

async function fetchFirstAvailable(urls, timeoutMs = 5000) {
  for (const url of urls) {
    const t = await fetchTextSafe(url, timeoutMs);
    if (t && t.trim().length > 20) return t;
  }
  return null;
}

async function fetchLiveArtifacts(row) {
  let readme = row.cached_readme || '';
  const fetchedReadmes = {};
  let packageJsonSnippet = '';

  const sub = row.subpath ? `${row.subpath.replace(/^\/+|\/+$/g, '')}/` : '';

  if (row.owner && row.repo) {
    const base = `https://raw.githubusercontent.com/${encodeURIComponent(row.owner)}/${encodeURIComponent(row.repo)}/HEAD`;
    const pkgUrl = `${base}/${sub}package.json`;
    const primaryUrls = sub
      ? [`${base}/${sub}README.md`, `${base}/${sub}readme.md`, `${base}/README.md`]
      : [`${base}/README.md`, `${base}/readme.md`];
    const zhUrls = sub
      ? [`${base}/${sub}README.zh-CN.md`, `${base}/${sub}README.zh.md`, `${base}/README.zh-CN.md`]
      : [`${base}/README.zh-CN.md`, `${base}/README.zh.md`, `${base}/README_zh.md`];
    const enUrls = sub
      ? [`${base}/${sub}README.en.md`, `${base}/${sub}README_EN.md`, `${base}/README.en.md`]
      : [`${base}/README.en.md`, `${base}/README_EN.md`, `${base}/README-en.md`];

    const [pkgText, primaryMd, zhMd, enMd] = await Promise.all([
      fetchTextSafe(pkgUrl, 5000),
      // Always prefer GitHub README over cached/npm stubs when both exist
      fetchFirstAvailable(primaryUrls, 5000),
      fetchFirstAvailable(zhUrls, 5000),
      fetchFirstAvailable(enUrls, 5000),
    ]);

    if (pkgText) packageJsonSnippet = pkgText.slice(0, 2500);
    if (primaryMd) {
      const clipped = primaryMd.slice(0, 120_000);
      fetchedReadmes[detectReadmeLang(clipped)] = clipped;
      readme = clipped;
    }
    if (zhMd && !fetchedReadmes['zh-CN']) {
      fetchedReadmes['zh-CN'] = zhMd.slice(0, 120_000);
    }
    if (enMd && !fetchedReadmes.en) {
      fetchedReadmes.en = enMd.slice(0, 120_000);
    }
    if (!readme) {
      readme = fetchedReadmes['zh-CN'] || fetchedReadmes.en || Object.values(fetchedReadmes)[0] || '';
    }
  }

  // Fallback to npm packument for README and/or package.json metadata
  if ((!readme || !packageJsonSnippet) && row.npm_name) {
    try {
      const res = await fetch(`https://registry.npmjs.org/${encodeNpmName(row.npm_name)}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'dsh-plugin-store-enricher/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const pack = await res.json();
        if (!readme && typeof pack.readme === 'string' && pack.readme.trim().length > 20) {
          readme = pack.readme.slice(0, 120_000);
          fetchedReadmes[detectReadmeLang(readme)] = readme;
        }
        if (!packageJsonSnippet && pack['dist-tags']?.latest && pack.versions?.[pack['dist-tags'].latest]) {
          const latestMeta = pack.versions[pack['dist-tags'].latest];
          const slim = {
            name: latestMeta.name,
            version: latestMeta.version,
            description: latestMeta.description,
            keywords: latestMeta.keywords,
            engines: latestMeta.engines,
            dsh: latestMeta.dsh,
            peerDependencies: latestMeta.peerDependencies,
            dependencies: latestMeta.dependencies,
          };
          packageJsonSnippet = JSON.stringify(slim, null, 2).slice(0, 2500);
        }
      }
    } catch {
      // non-fatal
    }
  }

  return { readme, fetchedReadmes, packageJsonSnippet };
}

function extractJsonObject(rawText) {
  let text = String(rawText ?? '').trim();
  if (!text) throw new Error('Empty model content');

  // Strip optional markdown code fences
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error(`Invalid JSON payload from model: ${text.slice(0, 160)}`);
  }
}

async function callDeepSeekEditorial(row, artifacts, ruleHint, retryFeedback = null) {
  const systemPrompt = [
    buildEditorialOverviewInstructions(DSH_PRIMARY_CATEGORIES),
    '',
    'Output STRICT valid JSON only (no surrounding prose) matching this exact shape:',
    '{',
    '  "category": "<one of the 23 canonical DSH categories>",',
    '  "tags": ["<up to 6 concise lowercase tags>"],',
    '  "tldr_zh": "<1 plain-spoken, readable Chinese introduction sentence, 25-65 chars, no jargon dump>",',
    '  "tldr_en": "<1 plain-spoken, readable English introduction sentence, 10-24 words>",',
    '  "tldr_ja": "<1 concise Japanese sentence>",',
    '  "overview_zh": "<full 4-section readable Chinese Markdown plugin introduction, 500-850 chars>",',
    '  "overview_en": "<full 4-section readable English Markdown plugin introduction, 280-480 words>"',
    '}',
  ].join('\n');

  const installCmd = row.npm_name
    ? `dsh plugin --profile web add ${row.npm_name}`
    : row.owner && row.repo
      ? row.subpath
        ? `dsh plugin --profile web add "github:${row.owner}/${row.repo}#path:/${row.subpath}"`
        : `dsh plugin --profile web add github:${row.owner}/${row.repo}`
      : null;

  const userPrompt = buildEditorialUserContext({
    name: row.display_name,
    slug: row.slug,
    npmName: row.npm_name,
    repoUrl: row.repo_url,
    description: row.description,
    harnessCompat: row.harness_compat,
    installCmd,
    ruleCategoryHint: ruleHint,
    readme: artifacts.readme,
    packageJsonSnippet: artifacts.packageJsonSnippet,
  });

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  if (retryFeedback) {
    messages.push({
      role: 'user',
      content: `Your previous draft failed editorial quality checks: ${retryFeedback.join('; ')}. Please regenerate the complete JSON with ALL 4 required ### sections and clear, plain-spoken plugin introduction in both overview_zh (500-850 Chinese chars) and overview_en (280-480 English words).`,
    });
  }

  const res = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      temperature: 0.3,
      max_tokens: DEEPSEEK_MAX_TOKENS,
      thinking: { type: 'disabled' },
      messages,
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 240)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty choices[0].message.content');
  return extractJsonObject(content);
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

async function main() {
  const sqlitePath = resolveSqlitePath();
  const db = new Database(sqlitePath);

  const selectCols = `
    SELECT p.id, p.slug, p.display_name, p.owner, p.repo, p.subpath, p.repo_url,
           p.description, p.stars, p.weekly_downloads,
           i.category AS current_category, i.tags_json, i.overview_zh, i.prompt_version,
           (SELECT s.external_id FROM plugin_sources s WHERE s.plugin_id = p.id AND s.source_type = 'npm' LIMIT 1) AS npm_name,
           (SELECT v.harness_compat FROM plugin_versions v WHERE v.plugin_id = p.id ORDER BY v.semver_num DESC LIMIT 1) AS harness_compat,
           (SELECT r.content_md FROM plugin_readmes r WHERE r.plugin_id = p.id ORDER BY (r.lang = 'zh-CN') DESC LIMIT 1) AS cached_readme
    FROM plugins p
    LEFT JOIN plugin_insights i ON i.plugin_id = p.id
  `;

  let rows;
  if (TARGET_SLUGS.length > 0) {
    const placeholders = TARGET_SLUGS.map(() => '?').join(', ');
    rows = db
      .prepare(`${selectCols} WHERE p.status = 'active' AND p.slug IN (${placeholders}) ORDER BY p.stars DESC`)
      .all(...TARGET_SLUGS);
  } else if (MISSING_TRANSLATION) {
    rows = db
      .prepare(
        `${selectCols}
         WHERE p.status = 'active'
           AND (
             NOT EXISTS (SELECT 1 FROM plugin_readmes r WHERE r.plugin_id = p.id AND r.lang = 'zh-CN' AND LENGTH(TRIM(r.content_md)) > 30)
             OR NOT EXISTS (SELECT 1 FROM plugin_readmes r WHERE r.plugin_id = p.id AND r.lang = 'en' AND LENGTH(TRIM(r.content_md)) > 30)
           )
         ORDER BY
           (CASE WHEN EXISTS (SELECT 1 FROM plugin_readmes r WHERE r.plugin_id = p.id AND LENGTH(TRIM(r.content_md)) > 30) THEN 0 ELSE 1 END) ASC,
           p.stars DESC, p.weekly_downloads DESC, p.updated_at DESC
         LIMIT ?`,
      )
      .all(LIMIT);
  } else if (MISSING_OVERVIEW) {
    rows = db
      .prepare(
        `${selectCols}
         WHERE p.status = 'active'
           AND (i.overview_zh IS NULL OR LENGTH(TRIM(i.overview_zh)) < ? OR i.prompt_version IS NULL OR i.prompt_version != ?)
         ORDER BY p.stars DESC, p.weekly_downloads DESC, p.updated_at DESC
         LIMIT ?`,
      )
      .all(MIN_OVERVIEW_ZH_CHARS, OVERVIEW_PROMPT_VERSION, LIMIT);
  } else {
    rows = db
      .prepare(
        `${selectCols}
         WHERE p.status = 'active' AND p.ai_status = 'pending'
         ORDER BY p.stars DESC, p.created_at DESC
         LIMIT ?`,
      )
      .all(LIMIT);
  }

  const useAi = !RULES_ONLY && Boolean(DEEPSEEK_API_KEY);
  const modeLabel = TARGET_SLUGS.length > 0
    ? `targeted-slugs (${TARGET_SLUGS.length})`
    : MISSING_TRANSLATION
      ? 'missing-translation backfill'
      : MISSING_OVERVIEW
        ? 'missing-overview backfill'
        : 'pending queue';

  console.log(
    `[enrich] Found ${rows.length} plugins [mode=${modeLabel}, limit=${LIMIT}, concurrency=${CONCURRENCY}, engine=${useAi ? `DeepSeek (${DEEPSEEK_MODEL} @ ${DEEPSEEK_BASE_URL})` : 'Tier-1 Rule Classification Only'}]`,
  );

  const now = Math.floor(Date.now() / 1000);
  const updateRuleInsight = db.prepare(`
    INSERT INTO plugin_insights (
      plugin_id, context_hash, prompt_version, enrichment_source,
      category, tags_json, tldr_zh, tldr_en, tldr_ja,
      use_cases_json, capabilities_json, security_level, permissions_json,
      security_note_zh, security_note_en, updated_at
    ) VALUES (
      @plugin_id, @context_hash, 'rule-v1', 'cloud-agent',
      @category, @tags_json, @tldr_zh, @tldr_en, NULL,
      '[]', '[]', 'low', '[]', '', '', @now
    )
    ON CONFLICT(plugin_id) DO UPDATE SET
      category = excluded.category,
      updated_at = excluded.updated_at
  `);

  const saveAiInsight = db.prepare(`
    INSERT INTO plugin_insights (
      plugin_id, context_hash, prompt_version, enrichment_source,
      category, tags_json, tldr_zh, tldr_en, tldr_ja,
      overview_zh, overview_en,
      use_cases_json, capabilities_json, security_level, permissions_json,
      security_note_zh, security_note_en, updated_at
    ) VALUES (
      @plugin_id, @context_hash, @prompt_version, 'cloud-agent',
      @category, @tags_json, @tldr_zh, @tldr_en, @tldr_ja,
      @overview_zh, @overview_en,
      '[]', '[]', 'low', '[]', '', '', @now
    )
    ON CONFLICT(plugin_id) DO UPDATE SET
      category = excluded.category,
      tags_json = excluded.tags_json,
      tldr_zh = excluded.tldr_zh,
      tldr_en = excluded.tldr_en,
      tldr_ja = excluded.tldr_ja,
      overview_zh = excluded.overview_zh,
      overview_en = excluded.overview_en,
      prompt_version = excluded.prompt_version,
      context_hash = excluded.context_hash,
      updated_at = excluded.updated_at
  `);

  const saveReadme = db.prepare(`
    INSERT INTO plugin_readmes (
      plugin_id, lang, content_md, is_translated, source_sha256, updated_at
    ) VALUES (
      @plugin_id, @lang, @content_md, @is_translated, @source_sha256, @now
    )
    ON CONFLICT(plugin_id, lang) DO UPDATE SET
      content_md = CASE WHEN plugin_readmes.is_translated = 0 AND excluded.is_translated = 1 THEN plugin_readmes.content_md ELSE excluded.content_md END,
      is_translated = CASE WHEN plugin_readmes.is_translated = 0 THEN 0 ELSE excluded.is_translated END,
      source_sha256 = CASE WHEN plugin_readmes.is_translated = 0 AND excluded.is_translated = 1 THEN plugin_readmes.source_sha256 ELSE excluded.source_sha256 END,
      updated_at = excluded.updated_at
  `);
  const listReadmes = db.prepare(`SELECT lang, content_md, is_translated, source_sha256 FROM plugin_readmes WHERE plugin_id = ?`);

  const markReady = db.prepare(`UPDATE plugins SET ai_status = 'ready', updated_at = ? WHERE id = ?`);

  const categoryHistogram = new Map();
  let ruleUpdated = 0;
  let aiEnriched = 0;
  let aiRetried = 0;
  let aiFailed = 0;

  await runPool(rows, useAi ? CONCURRENCY : 1, async (row, idx) => {
    let tags = [];
    try {
      tags = row.tags_json ? JSON.parse(row.tags_json) : [];
    } catch {
      tags = [];
    }

    const ruleRes = classifyDshCategory({
      name: row.display_name,
      slug: row.slug,
      description: row.description,
      keywords: tags,
      readmeSnippet: row.cached_readme ?? null,
    });

    if (useAi) {
      try {
        const artifacts = await fetchLiveArtifacts(row);
        for (const [rLang, rMd] of Object.entries(artifacts.fetchedReadmes)) {
          if (rMd) {
            saveReadme.run({
              plugin_id: row.id,
              lang: rLang,
              content_md: rMd,
              is_translated: 0,
              source_sha256: sha256Hex(rMd),
              now,
            });
          }
        }

        if (TRANSLATE_README || TRANSLATE_ONLY || MISSING_TRANSLATION) {
          const existingR = listReadmes.all(row.id);
          const hasZh = existingR.some((r) => r.lang === 'zh-CN' && r.content_md?.trim());
          const hasEn = existingR.some((r) => r.lang === 'en' && r.content_md?.trim());
          const nativeSrc = existingR.find((r) => r.is_translated === 0 && r.content_md?.trim()) ?? existingR[0];
          if (nativeSrc && (!hasZh || !hasEn)) {
            const targetLang = !hasZh ? 'zh-CN' : 'en';
            try {
              await paceAiRequest();
              const translated = await translateMarkdownReadme(nativeSrc.content_md, targetLang, {
                apiKey: DEEPSEEK_API_KEY,
                baseUrl: DEEPSEEK_BASE_URL,
                model: DEEPSEEK_MODEL,
                maxSourceChars: 18_000,
                maxChunkChars: 9_000,
                maxTokens: DEEPSEEK_MAX_TOKENS,
              });
              saveReadme.run({
                plugin_id: row.id,
                lang: targetLang,
                content_md: translated,
                is_translated: 1,
                source_sha256: nativeSrc.source_sha256 || sha256Hex(nativeSrc.content_md),
                now,
              });
            } catch (txErr) {
              console.warn(`  [tx-readme skip] ${row.slug} (${targetLang}): ${txErr instanceof Error ? txErr.message : txErr}`);
            }
          }
          if (TRANSLATE_ONLY || MISSING_TRANSLATION) {
            aiEnriched++;
            console.log(`  [${String(idx + 1).padStart(2)}/${rows.length}] [TX-ONLY] ${row.slug}`);
            return;
          }
        }

        await paceAiRequest();
        let ai = await callDeepSeekEditorial(row, artifacts, ruleRes.category, null);
        let qZh = validateOverviewQuality(ai.overview_zh, 'zh');
        let qEn = validateOverviewQuality(ai.overview_en, 'en');

        if (!qZh.ok || !qEn.ok) {
          aiRetried++;
          const reasons = [...qZh.reasons, ...qEn.reasons];
          const retryAi = await callDeepSeekEditorial(row, artifacts, ruleRes.category, reasons);
          const rqZh = validateOverviewQuality(retryAi.overview_zh, 'zh');
          const rqEn = validateOverviewQuality(retryAi.overview_en, 'en');
          if (rqZh.lengthMetric >= qZh.lengthMetric) {
            ai = retryAi;
            qZh = rqZh;
            qEn = rqEn;
          }
        }

        const finalCat = isDshPrimaryCategory(ai.category)
          ? ai.category
          : isDshPrimaryCategory(row.current_category)
            ? row.current_category
            : ruleRes.category;

        const cleanTags = Array.isArray(ai.tags)
          ? ai.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 6)
          : tags;

        const fallbackTldr = String(row.description ?? row.display_name ?? row.slug).slice(0, 240);
        const tldrZh = String(ai.tldr_zh ?? '').trim().slice(0, 240) || fallbackTldr;
        const tldrEn = String(ai.tldr_en ?? '').trim().slice(0, 240) || fallbackTldr;
        const tldrJa = String(ai.tldr_ja ?? '').trim().slice(0, 240) || null;
        const overviewZh = String(ai.overview_zh ?? '').trim().slice(0, 10_000) || null;
        const overviewEn = String(ai.overview_en ?? '').trim().slice(0, 10_000) || null;

        saveAiInsight.run({
          plugin_id: row.id,
          context_hash: `ai:${OVERVIEW_PROMPT_VERSION}:${row.id}:${now}`,
          prompt_version: OVERVIEW_PROMPT_VERSION,
          category: finalCat,
          tags_json: JSON.stringify(cleanTags),
          tldr_zh: tldrZh,
          tldr_en: tldrEn,
          tldr_ja: tldrJa,
          overview_zh: overviewZh,
          overview_en: overviewEn,
          now,
        });
        markReady.run(now, row.id);
        aiEnriched++;
        categoryHistogram.set(finalCat, (categoryHistogram.get(finalCat) ?? 0) + 1);
        const badge = qZh.ok && qEn.ok ? 'PASS' : 'WARN';
        console.log(
          `  [${String(idx + 1).padStart(2)}/${rows.length}] [${badge}] ${row.slug.padEnd(38)} -> ${finalCat.padEnd(9)} | zh=${qZh.lengthMetric}字(${qZh.sectionCount}节) en=${qEn.lengthMetric}w(${qEn.sectionCount}s)`,
        );
        return;
      } catch (err) {
        aiFailed++;
        console.warn(
          `  [${String(idx + 1).padStart(2)}/${rows.length}] [FAIL] ${row.slug}: ${err instanceof Error ? err.message : err}`,
        );
        if (MISSING_OVERVIEW || TARGET_SLUGS.length > 0) return;
      }
    }

    updateRuleInsight.run({
      plugin_id: row.id,
      context_hash: `rule:${row.id}`,
      category: ruleRes.category,
      tags_json: JSON.stringify(tags),
      tldr_zh: (row.description ?? row.display_name ?? '').slice(0, 240),
      tldr_en: (row.description ?? row.display_name ?? '').slice(0, 240),
      now,
    });
    ruleUpdated++;
    categoryHistogram.set(ruleRes.category, (categoryHistogram.get(ruleRes.category) ?? 0) + 1);
    console.log(
      `  [RULE] ${row.display_name.padEnd(42)} -> ${ruleRes.category.padEnd(10)} (${ruleRes.confidence}, match=${ruleRes.matchedRule ?? 'fallback'})`,
    );
  });

  db.close();
  console.log('\n[enrich] Category distribution:');
  for (const [cat, count] of [...categoryHistogram.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  - ${cat}: ${count}`);
  }
  console.log(
    `[enrich] Done! aiEnriched=${aiEnriched} (retried=${aiRetried}, failed=${aiFailed}), ruleUpdated=${ruleUpdated}`,
  );
  if (!RULES_ONLY && !DEEPSEEK_API_KEY) {
    console.log('[enrich] Tip: Configure DEEPSEEK_API_KEY in .env and run `pnpm enrich:backfill`.');
  }
}

main().catch((err) => {
  console.error('[enrich] FAILED:', err);
  process.exit(1);
});
