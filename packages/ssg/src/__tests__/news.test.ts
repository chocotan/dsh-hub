import Database from 'better-sqlite3';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-ignore JS utility module tested directly
import { clusterAndScoreCandidates, isAiRelevant, normalizeNewsUrl, slugifyNewsTitle } from '../../../../scripts/lib/news-ranker.mjs';
// @ts-ignore JS utility module tested directly
import { extractImagesFromHtml } from '../../../../scripts/lib/news-sources.mjs';
import { buildStaticSite } from '../index.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('AI News ranker & clustering engine', () => {
  it('normalizes tracking query params and filters non-AI noise', () => {
    expect(normalizeNewsUrl('https://www.Example.com/post/?utm_source=x&fbclid=123&id=42#top')).toBe(
      'https://example.com/post?id=42',
    );
    expect(isAiRelevant({ aiOnly: false, title: 'OpenAI launches GPT-5.2 with faster reasoning', summary: '' })).toBe(true);
    expect(isAiRelevant({ aiOnly: false, title: 'Best coffee makers on sale this weekend', summary: '' })).toBe(false);
    expect(slugifyNewsTitle('OpenAI Releases GPT-5.2 & Video API!', 1)).toBe('openai-releases-gpt-5-2-video-api');
  });

  it('clusters cross-source coverage and boosts heat_score for multi-source hotspots', () => {
    const now = Math.floor(Date.now() / 1000);
    const ranked = clusterAndScoreCandidates(
      [
        {
          sourceId: 'openai',
          sourceName: 'OpenAI News',
          authority: 35,
          aiOnly: true,
          defaultCategory: 'llm',
          title: 'OpenAI releases Sora 2 video generation model',
          url: 'https://openai.com/news/sora-2',
          summary: 'Official release notes.',
          publishedAt: now - 3600,
          communityScore: 0,
        },
        {
          sourceId: 'techcrunch-ai',
          sourceName: 'TechCrunch AI',
          authority: 22,
          aiOnly: true,
          defaultCategory: 'ai-company',
          title: 'OpenAI releases Sora 2 video generation model for creators',
          url: 'https://techcrunch.com/2026/12/12/openai-sora-2?utm_source=rss',
          summary: 'Coverage of Sora 2.',
          publishedAt: now - 1800,
          communityScore: 0,
        },
        {
          sourceId: 'hn',
          sourceName: 'Hacker News',
          authority: 16,
          aiOnly: false,
          defaultCategory: 'industry',
          title: 'DeepSeek open-sources new small reasoning weights',
          url: 'https://github.com/deepseek-ai/demo',
          summary: 'HN 180 points',
          publishedAt: now - 7200,
          communityScore: 18,
        },
      ],
      new Set(),
      { nowSec: now },
    );

    expect(ranked).toHaveLength(2);
    expect(ranked[0].sourceName).toBe('OpenAI News');
    expect(ranked[0].crossSourceCount).toBe(2);
    expect(ranked[0].relatedSources).toHaveLength(1);
    expect(ranked[0].inferredCategory).toBe('av-multimodal');
    expect(ranked[0].heatScore).toBeGreaterThan(ranked[1].heatScore);
  });
  it('extracts og:image and content figures while filtering favicons and tracking pixels', () => {
    const html = `
      <html><head>
        <meta property="og:image" content="/assets/hero-benchmark.png" />
      </head><body>
        <article>
          <img src="/icons/favicon.ico" width="16" height="16" />
          <figure>
            <img src="https://cdn.example.com/chart-1.png" alt="Throughput chart" width="800" height="450" />
            <figcaption>Figure 1: Throughput comparison</figcaption>
          </figure>
        </article>
      </body></html>
    `;
    const res = extractImagesFromHtml(html, 'https://blog.example.com/posts/v4');
    expect(res.coverCandidates).toEqual(['https://blog.example.com/assets/hero-benchmark.png']);
    expect(res.inlineCandidates).toHaveLength(1);
    expect(res.inlineCandidates[0].url).toBe('https://cdn.example.com/chart-1.png');
    expect(res.inlineCandidates[0].caption).toBe('Figure 1: Throughput comparison');
  });
});

describe('@dsh/ssg standalone AI news articles + Daily AI Digest rendering', () => {
  it('emits standalone news articles, daily digest issue, hub, RSS, and sitemap links cleanly', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dsh-news-ssg-'));
    tempDirs.push(dir);
    const dbPath = join(dir, 'news.sqlite');
    const outDir = join(dir, 'dist');

    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE plugins (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, search_key TEXT NOT NULL, owner TEXT, repo TEXT, subpath TEXT DEFAULT '', repo_url TEXT, description TEXT, license TEXT, default_branch TEXT DEFAULT 'main', stars INTEGER DEFAULT 0, forks INTEGER DEFAULT 0, weekly_downloads INTEGER DEFAULT 0, latest_version TEXT, latest_published_at INTEGER, priority INTEGER DEFAULT 0, next_check_at INTEGER DEFAULT 0, sync_locked_until INTEGER DEFAULT 0, ai_status TEXT DEFAULT 'ready', status TEXT DEFAULT 'active', created_at INTEGER DEFAULT 0, updated_at INTEGER DEFAULT 0);
      CREATE TABLE plugin_sources (plugin_id TEXT NOT NULL, source_type TEXT NOT NULL, external_id TEXT NOT NULL, external_url TEXT NOT NULL, last_synced_at INTEGER DEFAULT 0, PRIMARY KEY (plugin_id, source_type));
      CREATE TABLE plugin_insights (plugin_id TEXT PRIMARY KEY, context_hash TEXT NOT NULL, prompt_version TEXT NOT NULL, enrichment_source TEXT DEFAULT 'cloud-agent', category TEXT NOT NULL, tags_json TEXT NOT NULL, tldr_zh TEXT NOT NULL, tldr_en TEXT NOT NULL, tldr_ja TEXT, use_cases_json TEXT NOT NULL, capabilities_json TEXT NOT NULL, security_level TEXT NOT NULL, permissions_json TEXT NOT NULL, security_note_zh TEXT NOT NULL, security_note_en TEXT NOT NULL, inferred_runtime TEXT, inferred_install_json TEXT, updated_at INTEGER NOT NULL, overview_zh TEXT, overview_en TEXT, overview_ja TEXT);
      CREATE TABLE plugin_readmes (plugin_id TEXT NOT NULL, lang TEXT NOT NULL, source_sha256 TEXT NOT NULL, content_md TEXT NOT NULL, is_translated INTEGER DEFAULT 0, updated_at INTEGER NOT NULL, PRIMARY KEY (plugin_id, lang));
      CREATE TABLE plugin_versions (plugin_id TEXT NOT NULL, version TEXT NOT NULL, semver_num INTEGER NOT NULL, is_prerelease INTEGER DEFAULT 0, published_at INTEGER, runtime TEXT DEFAULT 'node', harness_compat TEXT, package_verified INTEGER DEFAULT 0, install_snippets_json TEXT, config_schema_json TEXT, dependencies_json TEXT, release_notes TEXT, PRIMARY KEY (plugin_id, version));
    `);
    db.exec(readFileSync(resolve('packages/db/migrations/0006_ai_news.sql'), 'utf8'));

    const now = 1797072000;
    db.prepare(
      `INSERT INTO ai_news_articles VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      '2026-12-12:deepseek-v4-launch',
      '2026-12-12',
      'deepseek-v4-launch',
      1,
      'llm',
      'DeepSeek 发布新一代开源大模型 V4',
      'DeepSeek Releases Open-Weight V4 Model',
      '深度解析 DeepSeek V4 核心架构升级与开源生态影响。',
      'Deep dive into DeepSeek V4 architecture and open weights.',
      '推理吞吐提升且保持完全开源权重。',
      'Higher inference throughput with fully open weights.',
      '### 核心发布\n\nDeepSeek 正式发布 V4。<script>alert(1)</script>\n\n### 行业影响\n\n降低开发者推理门槛。',
      '### Core Release\n\nDeepSeek unveiled V4 today.',
      '["DeepSeek","LLM","Open Source"]',
      'DeepSeek GitHub',
      'https://github.com/deepseek-ai/DeepSeek-V4',
      '[{"name":"TechCrunch AI","url":"https://techcrunch.com/deepseek-v4"}]',
      95,
      now,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO ai_news_digests VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      '2026-12-12',
      1,
      'AI 日报 #1（2026-12-12）：DeepSeek V4 领衔今日 AI 热点',
      'AI Daily Digest #1 (2026-12-12): DeepSeek V4 Leads Today',
      '本期 AI 日报精选全球最新大模型与多模态动态。',
      'Issue #1 curates today’s biggest LLM and multimodal updates.',
      '["开源推理模型持续加速","音视频生成进入实时阶段","AI Agent 工具链走向标准化"]',
      '["Open reasoning models accelerate","Real-time video generation arrives","Agent tooling standardizes"]',
      '["2026-12-12:deepseek-v4-launch"]',
      1,
      'deepseek-v4.1-flash-1017',
      now,
      now,
    );
    db.close();

    await buildStaticSite({
      siteUrl: 'https://deepseek.guide',
      origin: 'https://deepseek.guide',
      basePath: '',
      githubRepo: 'chocotan/dsh-hub',
      customDomain: 'deepseek.guide',
      pvuvSiteId: '',
      pvuvScriptUrl: '',
      pvuvIngestUrl: '',
      outDir,
      dbPath,
      publicAssetsDir: join(dir, '__none__'),
    });

    // Standalone article page (Chinese default at root /news/...)
    const articleZh = readFileSync(join(outDir, 'news/2026-12-12/deepseek-v4-launch/index.html'), 'utf8');
    expect(articleZh).toContain('DeepSeek 发布新一代开源大模型 V4');
    expect(articleZh).toContain('收录于 AI 日报 #1');
    expect(articleZh).toContain('"@type":"NewsArticle"');
    expect(articleZh).toContain('https://github.com/deepseek-ai/DeepSeek-V4');
    expect(articleZh).not.toContain('<script>alert(1)</script>');

    // Standalone Daily Digest issue page links to standalone article
    const digestZh = readFileSync(join(outDir, 'news/daily/2026-12-12/index.html'), 'utf8');
    expect(digestZh).toContain('AI 日报 #1（2026-12-12）');
    expect(digestZh).toContain('/news/2026-12-12/deepseek-v4-launch/');
    expect(digestZh).toContain('开源推理模型持续加速');

    // News hub, archive, RSS, latest JSON, homepage teaser, and sitemap
    expect(existsSync(join(outDir, 'news/index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'news/daily/index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'en/news/index.html'))).toBe(true);
    const homeZh = readFileSync(join(outDir, 'index.html'), 'utf8');
    expect(homeZh).toContain('AI 日报 · 第 1 期');
    const newsRss = readFileSync(join(outDir, 'news/feed.xml'), 'utf8');
    expect(newsRss).toContain('https://deepseek.guide/news/2026-12-12/deepseek-v4-launch/');
    const newsRssEn = readFileSync(join(outDir, 'en/news/feed.xml'), 'utf8');
    expect(newsRssEn).toContain('Daily AI News &amp; Digest');
    expect(newsRssEn).not.toMatch(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/);
    expect(newsRss).not.toMatch(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/);
    const sitemap = readFileSync(join(outDir, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('https://deepseek.guide/news/2026-12-12/deepseek-v4-launch/');
    expect(sitemap).toContain('https://deepseek.guide/news/daily/2026-12-12/');
    const newsSitemap = readFileSync(join(outDir, 'news-sitemap.xml'), 'utf8');
    expect(newsSitemap).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    expect(newsSitemap).toContain('<news:language>zh-cn</news:language>');
    expect(newsSitemap).toContain('<news:language>en</news:language>');
    expect(newsSitemap).toContain('DeepSeek 发布新一代开源大模型 V4');
    expect(newsSitemap).not.toMatch(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/);
    const robots = readFileSync(join(outDir, 'robots.txt'), 'utf8');
    expect(robots).toContain('Sitemap: https://deepseek.guide/news-sitemap.xml');
  });
});
