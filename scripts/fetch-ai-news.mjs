#!/usr/bin/env node
/**
 * Daily AI News Collector, Standalone Deep Article Rewriter (10-20 articles/day)
 * & Standalone Daily AI Digest Synthesizer.
 *
 * Pipeline:
 *   1. Collect candidates from 16 verified HTTP-200 official RSS/Atom + HN + HF Daily Papers feeds.
 *   2. Normalize URLs, deduplicate against last 7 days in SQLite, cluster cross-source events, rank Top 36.
 *   3. DeepSeek Call #1 (Chief Editor Selection): pick 10-20 non-overlapping hotspots balanced across
 *      4 categories (`llm`, `av-multimodal`, `ai-company`, `industry`) with clean English slugs.
 *   4. Fetch full readable article excerpts from original URLs concurrently.
 *   5. Per-Article Deep Rewrite (saved immediately to `ai_news_articles` — resumable & truncation-free):
 *      each article produces an 800-1400 Chinese char Markdown deep article + 350-600 word English article
 *      + excerpt + one-sentence takeaway, with URLs strictly backfilled from candidate whitelist.
 *   6. Final DeepSeek Call (Daily AI Digest Issue): synthesize Issue #N (`ai_news_digests`) summarizing
 *      today's top title, editorial intro, 3 macro trends, and linking to all 10-20 standalone articles.
 *
 * Usage:
 *   node scripts/fetch-ai-news.mjs [--db data/catalog.sqlite] [--date YYYY-MM-DD]
 *                                  [--target-count 12] [--rpm 0] [--concurrency 4] [--force] [--dry-run]
 */
import Database from 'better-sqlite3';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ensureAiNewsTables, ensureSqliteSchema, getArgValue, resolveSqlitePath } from './lib/db-path.mjs';
import {
  AI_NEWS_CATEGORIES,
  clusterAndScoreCandidates,
  normalizeNewsUrl,
  slugifyNewsTitle,
} from './lib/news-ranker.mjs';
import { collectAllNewsCandidates, fetchArticleContentAndMedia, fetchArticleExcerpt } from './lib/news-sources.mjs';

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

function getBeijingDateIso() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  return now.toISOString().slice(0, 10);
}

function argNum(flag, fallback) {
  const v = Number.parseInt(getArgValue(flag), 10);
  return Number.isFinite(v) && v >= 0 ? v : fallback;
}

const DIGEST_DATE = getArgValue('--date') || getBeijingDateIso();
const TARGET_COUNT = Math.min(20, Math.max(10, argNum('--target-count', 12)));
const RPM = argNum('--rpm', 0);
const CONCURRENCY = RPM > 0 && RPM <= 2 ? 1 : Math.max(1, argNum('--concurrency', 4));
const FORCE = process.argv.includes('--force');
const REPAIR_SHORT = process.argv.includes('--repair-short');
const BACKFILL_IMAGES = process.argv.includes('--backfill-images');
const DRY_RUN = process.argv.includes('--dry-run');

const DEEPSEEK_API_KEY = (process.env.DEEPSEEK_API_KEY ?? '').trim();
const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com/v1').replace(/\/+$/, '');
const DEEPSEEK_MODEL = (process.env.DEEPSEEK_MODEL ?? 'deepseek-chat').trim();
const DEEPSEEK_MAX_TOKENS = Math.min(
  8192,
  Math.max(4096, Number.parseInt(process.env.DEEPSEEK_MAX_TOKENS ?? '', 10) || 6144),
);

let lastAiCallMs = 0;
async function paceAi() {
  if (RPM <= 0) return;
  const intervalMs = Math.ceil(60_000 / RPM);
  const now = Date.now();
  const waitMs = lastAiCallMs > 0 ? Math.max(0, lastAiCallMs + intervalMs - now) : 0;
  if (waitMs > 0) {
    console.log(`  [news rate-limit] RPM=${RPM}, sleeping ${(waitMs / 1000).toFixed(1)}s...`);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  lastAiCallMs = Date.now();
}

function extractJsonObject(raw) {
  const trimmed = String(raw ?? '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const body = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(body.slice(start, end + 1));
    }
    throw new Error(`Invalid JSON from LLM: ${body.slice(0, 180)}`);
  }
}

async function callDeepSeekJson(systemPrompt, userPrompt, maxTokens = DEEPSEEK_MAX_TOKENS) {
  if (!DEEPSEEK_API_KEY) throw new Error('DEEPSEEK_API_KEY is not configured');
  await paceAi();
  const res = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      temperature: 0.35,
      max_tokens: maxTokens,
      thinking: { type: 'disabled' },
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`DeepSeek HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty DeepSeek completion content');
  return extractJsonObject(content);
}

async function selectHotspotsWithAi(candidates, targetCount) {
  const listText = candidates
    .map(
      (c, i) =>
        `[${i + 1}] (score=${c.heatScore}, sources=${c.crossSourceCount}, cat_hint=${c.inferredCategory}, src=${c.sourceName}) ${c.title}\n    ${c.summary.slice(0, 240).replace(/\n/g, ' ')}`,
    )
    .join('\n');

  const systemPrompt = `You are the Chief Editor of a top Chinese & English AI technology publication (deepseek.guide).
Select the best ${targetCount} distinct, high-impact AI news stories from the candidate list for today's standalone news articles.

Strict rules:
1. Return EXACTLY ${targetCount} items (or all available if fewer than ${targetCount}).
2. Deduplicate semantically across English & Chinese sources — NEVER pick two candidates about the same underlying event.
3. Balance across the 4 categories as closely as available candidates allow:
   - "llm": LLM releases, open weights, reasoning/coding models, benchmarks (target 35%)
   - "av-multimodal": Video/audio/voice/image/music/multimodal/world models (target 20%)
   - "ai-company": Funding, acquisitions, leadership, enterprise deals, policy/lawsuits (target 25%)
   - "industry": AI agents, chips/compute, developer tooling, open-source ecosystem & industry trends (target 20%)
4. Prefer real model launches, research breakthroughs, major funding, and concrete industry shifts over fluff/opinion pieces.
5. Every selected item MUST reference an exact numeric "candidate_id" from [1..${candidates.length}].
6. Provide a concise URL-safe lowercase kebab-case English "slug" (3-7 words, e.g. "openai-launches-gpt-5-turbo").

Output valid JSON only:
{
  "selected": [
    { "candidate_id": 1, "category": "llm", "slug": "kebab-case-slug", "reason": "short editorial reason" }
  ]
}`;

  const parsed = await callDeepSeekJson(systemPrompt, `Today's date: ${DIGEST_DATE}\n\nCandidates:\n${listText}`, DEEPSEEK_MAX_TOKENS);
  const rawSel = Array.isArray(parsed.selected) ? parsed.selected : [];
  const usedIds = new Set();
  const usedSlugs = new Set();
  const picked = [];

  for (const item of rawSel) {
    const cid = Number.parseInt(String(item.candidate_id), 10);
    if (!Number.isFinite(cid) || cid < 1 || cid > candidates.length || usedIds.has(cid)) continue;
    usedIds.add(cid);
    const cat = AI_NEWS_CATEGORIES.includes(item.category) ? item.category : candidates[cid - 1].inferredCategory;
    let slug = slugifyNewsTitle(item.slug || candidates[cid - 1].title, picked.length + 1);
    if (usedSlugs.has(slug)) slug = `${slug}-${picked.length + 1}`;
    usedSlugs.add(slug);
    picked.push({
      candidate: candidates[cid - 1],
      category: cat,
      slug,
    });
    if (picked.length >= targetCount) break;
  }

  // Fill remainder deterministically if model returned fewer than targetCount
  for (let i = 0; i < candidates.length && picked.length < targetCount; i++) {
    if (usedIds.has(i + 1)) continue;
    usedIds.add(i + 1);
    let slug = slugifyNewsTitle(candidates[i].title, picked.length + 1);
    if (usedSlugs.has(slug)) slug = `${slug}-${picked.length + 1}`;
    usedSlugs.add(slug);
    picked.push({
      candidate: candidates[i],
      category: candidates[i].inferredCategory,
      slug,
    });
  }

  return picked;
}

async function rewriteStandaloneArticle(entry, articleExcerpt) {
  const c = entry.candidate;
  const systemPrompt = `You are a senior AI technology journalist writing original, deeply rewritten bilingual news articles for deepseek.guide.
Rewrite the provided news source material into a standalone, authoritative, publication-grade article in BOTH Chinese and English.

Strict journalism rules:
1. GROUNDED FACTS ONLY: Base every claim, benchmark score, version number, pricing, and quote strictly on the provided source material. NEVER invent numbers, release dates, or URLs.
2. ORIGINAL EDITORIAL SYNTHESIS: Do NOT translate sentence-by-sentence or copy boilerplate. Synthesize with crisp structure, sharp technical/business context, and clear takeaways for AI builders & engineers.
3. Chinese article ("content_zh_md"): 750-1300 Chinese characters in natural, publication-grade tech journalism Markdown (like LatePost / The Information / Ars Technica). Use 2-3 concrete, story-specific ### subheadings that name the actual fact, number, or tension in THIS story (e.g. "十倍降本背后的推理账本", "三周 146 个漏洞是怎么跑出来的"). STRICTLY FORBIDDEN generic/templated headings: NEVER write "事件背景", "核心发布", "关键技术", "技术机制", "核心亮点", "对开发者与行业的影响", "行业影响", "核心速览", or "总结". If a transition flows naturally without a heading, just use crisp paragraphs.
4. English article ("content_en_md"): 320-550 words in crisp journalism prose with 2-3 story-specific ### subheadings (NEVER generic "Overview", "Background", "Key Highlights", "Technical Details", "Impact on Developers", or "Conclusion").
5. Also produce punchy editorial titles ("title_zh", "title_en"), 120-180 char list excerpts ("excerpt_zh", "excerpt_en"), one-sentence high-signal takeaways ("takeaway_zh", "takeaway_en"), and 3-5 clean entity tags ("tags").

Return strict JSON:
{
  "title_zh": "...",
  "title_en": "...",
  "excerpt_zh": "...",
  "excerpt_en": "...",
  "takeaway_zh": "...",
  "takeaway_en": "...",
  "content_zh_md": "### ...\\n\\n...",
  "content_en_md": "### ...\\n\\n...",
  "tags": ["DeepSeek", "LLM", "Open Source"]
}`;

  const userPrompt = `Date: ${DIGEST_DATE}
Category: ${entry.category}
Primary Source: ${c.sourceName}
Headline: ${c.title}
Cross-Source Coverage (${c.crossSourceCount} sources):
${c.summary}

Extracted Article Text:
${articleExcerpt || '(Full HTML unavailable — rely strictly on the verified cross-source summary above without fabricating extra details.)'}`;

  const parsed = await callDeepSeekJson(systemPrompt, userPrompt, DEEPSEEK_MAX_TOKENS);
  return {
    titleZh: String(parsed.title_zh ?? '').trim() || c.title,
    titleEn: String(parsed.title_en ?? '').trim() || c.title,
    excerptZh: String(parsed.excerpt_zh ?? '').trim().slice(0, 260) || c.summary.slice(0, 180),
    excerptEn: String(parsed.excerpt_en ?? '').trim().slice(0, 300) || c.summary.slice(0, 200),
    takeawayZh: String(parsed.takeaway_zh ?? '').trim().slice(0, 220) || c.title,
    takeawayEn: String(parsed.takeaway_en ?? '').trim().slice(0, 240) || c.title,
    contentZhMd: String(parsed.content_zh_md ?? '').trim() || `### 核心速览\n\n${c.summary}`,
    contentEnMd: String(parsed.content_en_md ?? '').trim() || `### Overview\n\n${c.summary}`,
    tags: Array.isArray(parsed.tags)
      ? parsed.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
      : [entry.category],
  };
}

async function synthesizeDailyDigest(issueNumber, articles) {
  const briefList = articles
    .map(
      (a) =>
        `#${a.rank} [${a.category}] ${a.titleZh} / ${a.titleEn}\n   看点: ${a.takeawayZh}`,
    )
    .join('\n');

  const systemPrompt = `You are the Chief Editor compiling Issue #${issueNumber} of the Daily AI Digest ("AI 日报") on deepseek.guide for ${DIGEST_DATE}, summarizing today's ${articles.length} standalone AI news articles.

Produce:
1. "title_zh": Compelling Chinese issue headline naming the top 2-3 biggest themes (e.g. "AI 日报 #${issueNumber}：……")
2. "title_en": Compelling English issue headline (e.g. "AI Daily Digest #${issueNumber}: ...")
3. "intro_zh": 160-260 Chinese char editorial synthesis connecting today's top developments.
4. "intro_en": 80-140 word English editorial synthesis.
5. "trends_zh": Array of EXACTLY 3 crisp Chinese macro trend bullets summarizing today's signal.
6. "trends_en": Array of EXACTLY 3 crisp English macro trend bullets.

Return strict JSON only:
{
  "title_zh": "...",
  "title_en": "...",
  "intro_zh": "...",
  "intro_en": "...",
  "trends_zh": ["...", "...", "..."],
  "trends_en": ["...", "...", "..."]
}`;

  const parsed = await callDeepSeekJson(systemPrompt, `Today's ${articles.length} standalone articles:\n${briefList}`, DEEPSEEK_MAX_TOKENS);
  return {
    titleZh: String(parsed.title_zh ?? '').trim() || `AI 日报 #${issueNumber}（${DIGEST_DATE}）：今日 ${articles.length} 篇 AI 热点深度解读`,
    titleEn: String(parsed.title_en ?? '').trim() || `AI Daily Digest #${issueNumber} (${DIGEST_DATE}): Top ${articles.length} AI Stories`,
    introZh: String(parsed.intro_zh ?? '').trim() || `本期 AI 日报精选 ${DIGEST_DATE} 全球 AI 领域的 ${articles.length} 篇重磅新闻，覆盖大模型、音视频多模态与行业动态。`,
    introEn: String(parsed.intro_en ?? '').trim() || `Issue #${issueNumber} curates today's ${articles.length} most important developments across LLMs, multimodal AI, companies, and open-source tooling.`,
    trendsZh: Array.isArray(parsed.trends_zh) && parsed.trends_zh.length > 0 ? parsed.trends_zh.slice(0, 3).map(String) : articles.slice(0, 3).map((a) => a.takeawayZh),
    trendsEn: Array.isArray(parsed.trends_en) && parsed.trends_en.length > 0 ? parsed.trends_en.slice(0, 3).map(String) : articles.slice(0, 3).map((a) => a.takeawayEn),
  };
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
  const sqlitePath = resolveSqlitePath({ allowCreate: true });
  const db = new Database(sqlitePath);
  ensureSqliteSchema(db);
  ensureAiNewsTables(db);

  const existingDigest = db.prepare(`SELECT issue_number, article_count FROM ai_news_digests WHERE digest_date = ?`).get(DIGEST_DATE);
  if (BACKFILL_IMAGES) {
    const rows = FORCE
      ? db.prepare(`SELECT id, rank, slug, source_name, source_url, related_sources_json FROM ai_news_articles ORDER BY digest_date DESC, rank ASC`).all()
      : db.prepare(`SELECT id, rank, slug, source_name, source_url, related_sources_json FROM ai_news_articles WHERE cover_image_url IS NULL OR cover_image_url = '' ORDER BY digest_date DESC, rank ASC`).all();
    console.log(`[news] --backfill-images extracting original article media for ${rows.length} articles...`);

    // Build RSS feed image lookup map from live feeds to assist sites with strict HTML blocks
    const feedImgByUrl = new Map();
    try {
      const { candidates } = await collectAllNewsCandidates({ windowHours: 96 });
      for (const c of candidates) {
        if (c.feedImageUrl) feedImgByUrl.set(normalizeNewsUrl(c.url), c.feedImageUrl);
      }
    } catch {}

    const updateMedia = db.prepare(`
      UPDATE ai_news_articles
      SET cover_image_url = @cover_image_url, images_json = @images_json, updated_at = @now
      WHERE id = @id
    `);
    const now = Math.floor(Date.now() / 1000);
    let coverHits = 0;
    let inlineHits = 0;
    await runPool(rows, 5, async (r) => {
      let relatedUrls = [];
      try {
        relatedUrls = JSON.parse(r.related_sources_json || '[]').map((s) => s.url).filter(Boolean);
      } catch {}
      const feedImg = feedImgByUrl.get(normalizeNewsUrl(r.source_url)) ?? null;
      const media = await fetchArticleContentAndMedia(r.source_url, {
        skipText: true,
        feedImageUrl: feedImg,
        relatedUrls,
      });
      if (media.coverImageUrl) coverHits++;
      if (media.images.length > 0) inlineHits += media.images.length;
      updateMedia.run({
        id: r.id,
        cover_image_url: media.coverImageUrl,
        images_json: JSON.stringify(media.images),
        now,
      });
      console.log(
        `  [#${String(r.rank).padStart(2)}] ${r.slug} | cover=${media.coverImageUrl ? 'YES' : 'none'} | inline=${media.images.length}${media.coverImageUrl ? ` | ${media.coverImageUrl.slice(0, 72)}` : ''}`,
      );
    });
    console.log(`[news] Backfill complete: ${coverHits}/${rows.length} cover images, ${inlineHits} inline figures extracted.`);
    db.close();
    return;
  }
  if (REPAIR_SHORT) {
    const shortRows = db
      .prepare(`SELECT * FROM ai_news_articles WHERE digest_date = ? AND (length(content_zh_md) < 700 OR title_zh = title_en) ORDER BY rank ASC`)
      .all(DIGEST_DATE);
    console.log(`[news] --repair-short found ${shortRows.length} articles to re-rewrite for ${DIGEST_DATE}...`);
    const updateShort = db.prepare(`
      UPDATE ai_news_articles
      SET title_zh=@title_zh, title_en=@title_en, excerpt_zh=@excerpt_zh, excerpt_en=@excerpt_en,
          takeaway_zh=@takeaway_zh, takeaway_en=@takeaway_en, content_zh_md=@content_zh_md,
          content_en_md=@content_en_md, tags_json=@tags_json, updated_at=@now
      WHERE id=@id
    `);
    const now = Math.floor(Date.now() / 1000);
    await runPool(shortRows, Math.min(CONCURRENCY, 3), async (r) => {
      const excerpt = await fetchArticleExcerpt(r.source_url, 3800);
      const entry = {
        category: r.category,
        slug: r.slug,
        candidate: {
          sourceName: r.source_name,
          title: r.title_en || r.title_zh,
          url: r.source_url,
          crossSourceCount: 1,
          summary: r.content_zh_md,
        },
      };
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const rw = await rewriteStandaloneArticle(entry, excerpt);
          updateShort.run({
            id: r.id,
            title_zh: rw.titleZh,
            title_en: rw.titleEn,
            excerpt_zh: rw.excerptZh,
            excerpt_en: rw.excerptEn,
            takeaway_zh: rw.takeawayZh,
            takeaway_en: rw.takeawayEn,
            content_zh_md: rw.contentZhMd,
            content_en_md: rw.contentEnMd,
            tags_json: JSON.stringify(rw.tags),
            now,
          });
          console.log(`  [repaired #${r.rank}] ${r.slug} | zh=${rw.contentZhMd.length}字 | ${rw.titleZh.slice(0, 42)}`);
          break;
        } catch (err) {
          console.warn(`  [repair retry ${attempt}] ${r.slug}: ${err instanceof Error ? err.message : err}`);
        }
      }
    });
    db.close();
    return;
  }
  if (existingDigest && !FORCE) {
    console.log(`[news] Digest for ${DIGEST_DATE} already exists (Issue #${existingDigest.issue_number}, ${existingDigest.article_count} articles). Pass --force to regenerate.`);
    db.close();
    return;
  }

  // Load last 7 days of published URLs for cross-day deduplication (excluding today if --force)
  const seenRows = db
    .prepare(`SELECT source_url FROM ai_news_articles WHERE digest_date != ? ORDER BY created_at DESC LIMIT 250`)
    .all(DIGEST_DATE);
  const seenUrls = new Set(seenRows.map((r) => normalizeNewsUrl(r.source_url)));

  console.log(`[news] Collecting candidates for ${DIGEST_DATE} (target=${TARGET_COUNT}, concurrency=${CONCURRENCY}, rpm=${RPM})...`);
  const { candidates: rawCandidates, report } = await collectAllNewsCandidates({ windowHours: 48 });
  const okSources = report.filter((r) => r.ok).length;
  console.log(`[news] Collected ${rawCandidates.length} raw items from ${okSources}/${report.length} sources.`);
  for (const r of report) {
    if (!r.ok) console.warn(`  [source skip] ${r.source}: ${r.error}`);
  }

  let ranked = clusterAndScoreCandidates(rawCandidates, seenUrls, { topN: 36 });
  if (ranked.length < 10) {
    // Broaden window to 96h if weekend/quiet day had fewer than 10 fresh items
    console.log(`[news] Only ${ranked.length} items in 48h window; broadening to 96h...`);
    const broader = await collectAllNewsCandidates({ windowHours: 96 });
    ranked = clusterAndScoreCandidates(broader.candidates, seenUrls, { topN: 36 });
  }
  console.log(`[news] Clustered & ranked ${ranked.length} unique candidate events.`);

  if (ranked.length === 0) {
    console.warn('[news] No news candidates available. Exiting cleanly.');
    db.close();
    return;
  }

  const desiredCount = Math.min(TARGET_COUNT, ranked.length);
  const useAi = Boolean(DEEPSEEK_API_KEY);
  let selected;
  if (useAi) {
    console.log(`[news] Calling DeepSeek (${DEEPSEEK_MODEL}) for Chief Editor selection (Top ${desiredCount})...`);
    selected = await selectHotspotsWithAi(ranked, desiredCount);
  } else {
    console.log('[news] DEEPSEEK_API_KEY unset — falling back to deterministic heat ranking.');
    selected = ranked.slice(0, desiredCount).map((c, idx) => ({
      candidate: c,
      category: c.inferredCategory,
      slug: slugifyNewsTitle(c.title, idx + 1),
    }));
  }

  if (DRY_RUN) {
    console.log('\n[news] --dry-run selected hotspots:');
    selected.forEach((s, idx) => {
      console.log(`  ${String(idx + 1).padStart(2)}. [${s.category.padEnd(13)}] (heat=${s.candidate.heatScore}) ${s.slug} -> ${s.candidate.title}`);
    });
    db.close();
    return;
  }

  // Fetch readable full article excerpts & verified original images concurrently for all selected hotspots
  console.log(`[news] Fetching readable article text & original images for ${selected.length} selected hotspots...`);
  const mediaList = new Array(selected.length).fill(null);
  await runPool(selected, 6, async (entry, idx) => {
    mediaList[idx] = await fetchArticleContentAndMedia(entry.candidate.url, {
      maxChars: 3800,
      feedImageUrl: entry.candidate.feedImageUrl ?? null,
      relatedUrls: (entry.candidate.relatedSources ?? []).map((s) => s.url).filter(Boolean),
    });
  });
  const excerpts = mediaList.map((m) => m?.excerpt ?? '');
  const withExcerpt = excerpts.filter((e) => e.length >= 200).length;
  const withCover = mediaList.filter((m) => Boolean(m?.coverImageUrl)).length;
  console.log(`[news] Extracted full text for ${withExcerpt}/${selected.length}, cover images for ${withCover}/${selected.length} hotspots.`);

  if (FORCE) {
    db.prepare(`DELETE FROM ai_news_articles WHERE digest_date = ?`).run(DIGEST_DATE);
  }

  const upsertArticle = db.prepare(`
    INSERT INTO ai_news_articles (
      id, digest_date, slug, rank, category,
      title_zh, title_en, excerpt_zh, excerpt_en, takeaway_zh, takeaway_en,
      content_zh_md, content_en_md, tags_json,
      source_name, source_url, related_sources_json,
      cover_image_url, images_json,
      heat_score, published_at, created_at, updated_at
    ) VALUES (
      @id, @digest_date, @slug, @rank, @category,
      @title_zh, @title_en, @excerpt_zh, @excerpt_en, @takeaway_zh, @takeaway_en,
      @content_zh_md, @content_en_md, @tags_json,
      @source_name, @source_url, @related_sources_json,
      @cover_image_url, @images_json,
      @heat_score, @published_at, @now, @now
    )
    ON CONFLICT(id) DO UPDATE SET
      rank = excluded.rank,
      category = excluded.category,
      title_zh = excluded.title_zh,
      title_en = excluded.title_en,
      excerpt_zh = excluded.excerpt_zh,
      excerpt_en = excluded.excerpt_en,
      takeaway_zh = excluded.takeaway_zh,
      takeaway_en = excluded.takeaway_en,
      content_zh_md = excluded.content_zh_md,
      content_en_md = excluded.content_en_md,
      tags_json = excluded.tags_json,
      related_sources_json = excluded.related_sources_json,
      cover_image_url = COALESCE(excluded.cover_image_url, ai_news_articles.cover_image_url),
      images_json = CASE WHEN excluded.images_json != '[]' THEN excluded.images_json ELSE ai_news_articles.images_json END,
      heat_score = excluded.heat_score,
      updated_at = excluded.updated_at
  `);

  const now = Math.floor(Date.now() / 1000);
  const completedArticles = new Array(selected.length);

  await runPool(selected, useAi ? CONCURRENCY : 1, async (entry, idx) => {
    const rank = idx + 1;
    const id = `${DIGEST_DATE}:${entry.slug}`;
    let rewritten = null;

    if (useAi) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          rewritten = await rewriteStandaloneArticle(entry, excerpts[idx]);
          break;
        } catch (err) {
          console.warn(`  [rewrite retry ${attempt}] #${rank} ${entry.slug}: ${err instanceof Error ? err.message : err}`);
        }
      }
    }

    if (!rewritten) {
      rewritten = {
        titleZh: entry.candidate.title,
        titleEn: entry.candidate.title,
        excerptZh: entry.candidate.summary.slice(0, 180),
        excerptEn: entry.candidate.summary.slice(0, 200),
        takeawayZh: entry.candidate.title,
        takeawayEn: entry.candidate.title,
        contentZhMd: `### 核心速览\n\n${entry.candidate.summary}`,
        contentEnMd: `### Overview\n\n${entry.candidate.summary}`,
        tags: [entry.category],
      };
    }

    upsertArticle.run({
      id,
      digest_date: DIGEST_DATE,
      slug: entry.slug,
      rank,
      category: entry.category,
      title_zh: rewritten.titleZh,
      title_en: rewritten.titleEn,
      excerpt_zh: rewritten.excerptZh,
      excerpt_en: rewritten.excerptEn,
      takeaway_zh: rewritten.takeawayZh,
      takeaway_en: rewritten.takeawayEn,
      content_zh_md: rewritten.contentZhMd,
      content_en_md: rewritten.contentEnMd,
      tags_json: JSON.stringify(rewritten.tags),
      source_name: entry.candidate.sourceName,
      source_url: entry.candidate.url,
      related_sources_json: JSON.stringify(entry.candidate.relatedSources),
      cover_image_url: mediaList[idx]?.coverImageUrl ?? null,
      images_json: JSON.stringify(mediaList[idx]?.images ?? []),
      heat_score: entry.candidate.heatScore,
      published_at: entry.candidate.publishedAt,
      now,
    });

    completedArticles[idx] = { id, rank, slug: entry.slug, category: entry.category, ...rewritten };
    console.log(
      `  [${String(rank).padStart(2)}/${selected.length}] [${entry.category.padEnd(13)}] ${entry.slug} | zh=${rewritten.contentZhMd.length}字 | ${rewritten.titleZh.slice(0, 38)}`,
    );
  });

  const finalArticles = completedArticles.filter(Boolean);
  const prevIssueRow = db.prepare(`SELECT issue_number FROM ai_news_digests WHERE digest_date = ?`).get(DIGEST_DATE);
  const maxIssueRow = db.prepare(`SELECT COALESCE(MAX(issue_number), 0) AS max_num FROM ai_news_digests`).get();
  const issueNumber = prevIssueRow?.issue_number ?? (Number(maxIssueRow?.max_num ?? 0) + 1);

  let digestMeta;
  if (useAi) {
    console.log(`[news] Synthesizing standalone Daily AI Digest Issue #${issueNumber} (${DIGEST_DATE})...`);
    digestMeta = await synthesizeDailyDigest(issueNumber, finalArticles);
  } else {
    digestMeta = {
      titleZh: `AI 日报 #${issueNumber}（${DIGEST_DATE}）：今日 ${finalArticles.length} 篇 AI 热点深度解读`,
      titleEn: `AI Daily Digest #${issueNumber} (${DIGEST_DATE}): Top ${finalArticles.length} AI Stories`,
      introZh: `本期汇总 ${DIGEST_DATE} 全球 AI 领域最值得关注的 ${finalArticles.length} 篇独立热点文章。`,
      introEn: `Issue #${issueNumber} summarizes today's ${finalArticles.length} standalone AI news stories.`,
      trendsZh: finalArticles.slice(0, 3).map((a) => a.takeawayZh),
      trendsEn: finalArticles.slice(0, 3).map((a) => a.takeawayEn),
    };
  }

  db.prepare(`
    INSERT INTO ai_news_digests (
      digest_date, issue_number, title_zh, title_en, intro_zh, intro_en,
      trends_zh_json, trends_en_json, article_ids_json, article_count,
      model_used, created_at, updated_at
    ) VALUES (
      @digest_date, @issue_number, @title_zh, @title_en, @intro_zh, @intro_en,
      @trends_zh_json, @trends_en_json, @article_ids_json, @article_count,
      @model_used, @now, @now
    )
    ON CONFLICT(digest_date) DO UPDATE SET
      title_zh = excluded.title_zh,
      title_en = excluded.title_en,
      intro_zh = excluded.intro_zh,
      intro_en = excluded.intro_en,
      trends_zh_json = excluded.trends_zh_json,
      trends_en_json = excluded.trends_en_json,
      article_ids_json = excluded.article_ids_json,
      article_count = excluded.article_count,
      model_used = excluded.model_used,
      updated_at = excluded.updated_at
  `).run({
    digest_date: DIGEST_DATE,
    issue_number: issueNumber,
    title_zh: digestMeta.titleZh,
    title_en: digestMeta.titleEn,
    intro_zh: digestMeta.introZh,
    intro_en: digestMeta.introEn,
    trends_zh_json: JSON.stringify(digestMeta.trendsZh),
    trends_en_json: JSON.stringify(digestMeta.trendsEn),
    article_ids_json: JSON.stringify(finalArticles.map((a) => a.id)),
    article_count: finalArticles.length,
    model_used: useAi ? DEEPSEEK_MODEL : 'rule-fallback',
    now,
  });

  db.close();
  console.log(`\n[news] Done! Published Issue #${issueNumber} (${DIGEST_DATE}) with ${finalArticles.length} standalone rewritten articles.`);
  console.log(`[news] Headline: ${digestMeta.titleZh}`);
}

main().catch((err) => {
  console.error('[news] FAILED:', err);
  process.exit(1);
});
