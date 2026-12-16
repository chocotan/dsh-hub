import Database from 'better-sqlite3';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isIndexablePlugin } from '@dsh/core';
import { createSiteUrlHelper } from '../config.js';
import { buildStaticSite } from '../index.js';
import { renderClientFallbackMarkdown } from '../client-markdown.js';
import { APP_CLIENT_SCRIPT } from '../client-scripts.js';

const tempDirs: string[] = [];

function createFixtureSqlite(): string {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-ssg-test-'));
  tempDirs.push(dir);
  const dbPath = join(dir, 'fixture.sqlite');
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE plugins (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      search_key TEXT NOT NULL,
      owner TEXT,
      repo TEXT,
      subpath TEXT DEFAULT '',
      repo_url TEXT,
      description TEXT,
      license TEXT,
      default_branch TEXT DEFAULT 'main',
      stars INTEGER DEFAULT 0,
      forks INTEGER DEFAULT 0,
      weekly_downloads INTEGER DEFAULT 0,
      latest_version TEXT,
      latest_published_at INTEGER,
      priority INTEGER DEFAULT 0,
      next_check_at INTEGER DEFAULT 0,
      sync_locked_until INTEGER DEFAULT 0,
      ai_status TEXT DEFAULT 'ready',
      status TEXT DEFAULT 'active',
      created_at INTEGER DEFAULT 0,
      updated_at INTEGER DEFAULT 0
    );
    CREATE TABLE plugin_sources (
      plugin_id TEXT NOT NULL,
      source_type TEXT NOT NULL,
      external_id TEXT NOT NULL,
      external_url TEXT NOT NULL,
      last_synced_at INTEGER DEFAULT 0,
      PRIMARY KEY (plugin_id, source_type)
    );
    CREATE TABLE plugin_insights (
      plugin_id TEXT PRIMARY KEY,
      context_hash TEXT NOT NULL,
      prompt_version TEXT NOT NULL,
      enrichment_source TEXT DEFAULT 'cloud-agent',
      category TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      tldr_zh TEXT NOT NULL,
      tldr_en TEXT NOT NULL,
      tldr_ja TEXT,
      use_cases_json TEXT NOT NULL,
      capabilities_json TEXT NOT NULL,
      security_level TEXT NOT NULL,
      permissions_json TEXT NOT NULL,
      security_note_zh TEXT NOT NULL,
      security_note_en TEXT NOT NULL,
      inferred_runtime TEXT,
      inferred_install_json TEXT,
      updated_at INTEGER NOT NULL,
      overview_zh TEXT,
      overview_en TEXT,
      overview_ja TEXT
    );
    CREATE TABLE plugin_readmes (
      plugin_id TEXT NOT NULL,
      lang TEXT NOT NULL,
      source_sha256 TEXT NOT NULL,
      content_md TEXT NOT NULL,
      is_translated INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (plugin_id, lang)
    );
    CREATE TABLE plugin_versions (
      plugin_id TEXT NOT NULL,
      version TEXT NOT NULL,
      semver_num INTEGER NOT NULL,
      is_prerelease INTEGER DEFAULT 0,
      published_at INTEGER,
      runtime TEXT DEFAULT 'node',
      harness_compat TEXT,
      package_verified INTEGER DEFAULT 0,
      install_snippets_json TEXT,
      config_schema_json TEXT,
      dependencies_json TEXT,
      release_notes TEXT,
      PRIMARY KEY (plugin_id, version)
    );
  `);

  const now = 1797000000;
  // 1. High-signal plugin with v3-editorial overview & bilingual READMEs
  db.prepare(
    `INSERT INTO plugins (id, slug, display_name, search_key, owner, repo, repo_url, description, license, stars, weekly_downloads, latest_version, latest_published_at, ai_status, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', 'active', ?, ?)`,
  ).run(
    'gh:acme/dsh-hero',
    'acme/dsh-hero',
    'dsh-hero',
    'dsh-hero acme/dsh-hero',
    'acme',
    'dsh-hero',
    'https://github.com/acme/dsh-hero',
    'Hero DSH extension <script>alert(1)</script>',
    'MIT',
    120,
    8400,
    '1.4.2',
    now,
    now,
    now,
  );
  db.prepare(`INSERT INTO plugin_sources VALUES (?, 'npm', ?, ?, ?)`).run(
    'gh:acme/dsh-hero',
    'dsh-hero',
    'https://www.npmjs.com/package/dsh-hero',
    now,
  );
  db.prepare(`INSERT INTO plugin_sources VALUES (?, 'github', ?, ?, ?)`).run(
    'gh:acme/dsh-hero',
    'acme/dsh-hero',
    'https://github.com/acme/dsh-hero',
    now,
  );
  db.prepare(
    `INSERT INTO plugin_insights (plugin_id, context_hash, prompt_version, category, tags_json, tldr_zh, tldr_en, use_cases_json, capabilities_json, security_level, permissions_json, security_note_zh, security_note_en, updated_at, overview_zh, overview_en)
     VALUES (?, 'h1', 'v3-editorial', 'memory', '["memory","context"]', '中文简介', 'English TLDR', '[]', '[]', 'low', '[]', '', '', ?, ?, ?)`,
  ).run(
    'gh:acme/dsh-hero',
    now,
    '### 核心定位\n这是一款深度记忆插件。\n\n### 解决什么痛点\n解决长上下文遗忘问题。',
    '### Overview\nA deep memory plugin for DSH.\n\n### Why It Matters\nSolves context amnesia.',
  );
  db.prepare(`INSERT INTO plugin_readmes VALUES (?, 'en', 'sha-en', ?, 0, ?)`).run(
    'gh:acme/dsh-hero',
    '# dsh-hero\n\nInstall via npm.\n\n<script>evil()</script>',
    now,
  );
  db.prepare(`INSERT INTO plugin_readmes VALUES (?, 'zh-CN', 'sha-zh', ?, 1, ?)`).run(
    'gh:acme/dsh-hero',
    '# dsh-hero 中文文档\n\n通过 npm 安装。',
    now,
  );
  db.prepare(
    `INSERT INTO plugin_versions (plugin_id, version, semver_num, is_prerelease, published_at, runtime, harness_compat, package_verified, install_snippets_json, config_schema_json)
     VALUES (?, '1.4.2', 10004000201, 0, ?, 'node', '>=0.2.1', 1, '{}', '[]')`,
  ).run('gh:acme/dsh-hero', now);

  // 2. Low-signal 0-star plugin without README or editorial overview (should get noindex, follow + fallback)
  db.prepare(
    `INSERT INTO plugins (id, slug, display_name, search_key, owner, repo, repo_url, description, stars, weekly_downloads, latest_version, latest_published_at, ai_status, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', 'active', ?, ?)`,
  ).run(
    'gh:bob/tiny-tool',
    'bob/tiny-tool',
    'tiny-tool',
    'tiny-tool bob/tiny-tool',
    'bob',
    'tiny-tool',
    'https://github.com/bob/tiny-tool',
    'A tiny long-tail tool',
    2,
    40,
    '0.1.0',
    now,
    now,
    now,
  );
  db.prepare(
    `INSERT INTO plugin_insights (plugin_id, context_hash, prompt_version, category, tags_json, tldr_zh, tldr_en, use_cases_json, capabilities_json, security_level, permissions_json, security_note_zh, security_note_en, updated_at)
     VALUES (?, 'h2', 'rule-v1', 'tools', '["cli"]', '小工具', 'Tiny tool', '[]', '[]', 'low', '[]', '', '', ?)`,
  ).run('gh:bob/tiny-tool', now);

  db.close();
  return dbPath;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('@dsh/ssg static site generator', () => {
  it('enforces SEO indexability & baked-content thresholds accurately', () => {
    expect(isIndexablePlugin({ stars: 15, weeklyDownloads: 0, hasEditorialOverview: false, hasBakedReadme: true })).toBe(true);
    expect(isIndexablePlugin({ stars: 15, weeklyDownloads: 0, hasEditorialOverview: false, hasBakedReadme: false })).toBe(false);
    expect(isIndexablePlugin({ stars: 0, weeklyDownloads: 5000, hasEditorialOverview: false, hasBakedReadme: true })).toBe(true);
    expect(isIndexablePlugin({ stars: 0, weeklyDownloads: 0, hasEditorialOverview: true, hasBakedReadme: false })).toBe(true);
    expect(isIndexablePlugin({ stars: 14, weeklyDownloads: 4999, hasEditorialOverview: false, hasBakedReadme: true })).toBe(false);
  });

  it('handles GitHub Project Pages subpath BASE_PATH cleanly (Chinese default at root)', () => {
    const urls = createSiteUrlHelper('https://alice.github.io/dsh-plugin-store');
    expect(urls.origin).toBe('https://alice.github.io');
    expect(urls.basePath).toBe('/dsh-plugin-store');
    expect(urls.withBase('/index.json')).toBe('/dsh-plugin-store/index.json');
    expect(urls.localizedPath('zh', '/')).toBe('/dsh-plugin-store/');
    expect(urls.localizedPath('en', '/')).toBe('/dsh-plugin-store/en/');
    expect(urls.localizedPath('zh', '/plugins/acme/dsh-hero/')).toBe('/dsh-plugin-store/plugins/acme/dsh-hero/');
    expect(urls.localizedPath('en', '/plugins/acme/dsh-hero/')).toBe('/dsh-plugin-store/en/plugins/acme/dsh-hero/');
    expect(urls.absoluteLocalizedUrl('zh', '/')).toBe('https://alice.github.io/dsh-plugin-store/');
  });

  it('builds complete static site with SEO gate, safe HTML, compact catalog JSON, and DSH index.json', async () => {
    const dbPath = createFixtureSqlite();
    const outDir = join(mkdtempSync(join(tmpdir(), 'dsh-ssg-out-')), 'dist');
    tempDirs.push(join(outDir, '..'));

    const summary = await buildStaticSite({
      siteUrl: 'https://alice.github.io/dsh-plugin-store',
      origin: 'https://alice.github.io',
      basePath: '/dsh-plugin-store',
      githubRepo: 'alice/dsh-plugin-store',
      customDomain: '',
      pvuvSiteId: 'site-123',
      pvuvScriptUrl: 'https://pvuv.example/f.js',
      pvuvIngestUrl: 'https://ingest.example/e',
      outDir,
      dbPath,
      publicAssetsDir: join(outDir, '__nonexistent__'),
    });

    expect(summary.totalPlugins).toBe(2);
    expect(summary.indexablePlugins).toBe(1);
    expect(summary.editorialOverviews).toBe(1);
    expect(existsSync(join(outDir, '.nojekyll'))).toBe(true);
    expect(existsSync(join(outDir, '404.html'))).toBe(true);
    expect(existsSync(join(outDir, 'index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'en/index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'zh/index.html'))).toBe(true);

    // High-signal plugin detail page (Chinese at root /plugins/...): indexable, XSS sanitized, overview + bilingual README
    const heroZh = readFileSync(join(outDir, 'plugins/acme/dsh-hero/index.html'), 'utf8');
    expect(heroZh).toContain('index, follow');
    expect(heroZh).toContain('这是一款深度记忆插件');
    expect(heroZh).toContain('dsh-hero 中文文档');
    expect(heroZh).toContain('dsh plugin --profile web add dsh-hero');
    expect(heroZh).toContain('dsh plugin --profile web add github:acme/dsh-hero');
    expect(heroZh).not.toContain('<script>evil()</script>');
    expect(heroZh).not.toContain('<script>alert(1)</script>');
    expect(heroZh).toContain('data-site="site-123"');
    expect(heroZh).toContain('/dsh-plugin-store/assets/app.');
    // Long-tail SEO keywords, localized plugin headings & Schema.org alternateName
    expect(heroZh).toContain('dsh-hero github');
    expect(heroZh).toContain('dsh-hero npm');
    expect(heroZh).toContain('dsh-hero 介绍');
    expect(heroZh).toContain('dsh-hero 安装');
    expect(heroZh).toContain('acme/dsh-hero');
    expect(heroZh).toContain('安装 dsh-hero');
    expect(heroZh).toContain('dsh-hero 简介与核心功能');
    expect(heroZh).not.toContain('使用指南');
    const heroEn = readFileSync(join(outDir, 'en/plugins/acme/dsh-hero/index.html'), 'utf8');
    expect(heroEn).toContain('dsh-hero github');
    expect(heroEn).toContain('dsh-hero npm');
    expect(heroEn).toContain('dsh-hero overview');
    expect(heroEn).toContain('Install dsh-hero');

    // Low-signal long-tail plugin: noindex, follow + progressive GitHub README fallback + GitHub Issue translate link
    const tinyZh = readFileSync(join(outDir, 'plugins/bob/tiny-tool/index.html'), 'utf8');
    expect(tinyZh).toContain('<meta name="robots" content="noindex, follow" />');
    expect(tinyZh).toContain('data-readme-fallback');
    expect(tinyZh).toContain('https://github.com/alice/dsh-plugin-store/issues/new?');
    expect(tinyZh).toContain('translate-request');

    // Sitemap quality gate: includes high-signal hero (root Chinese + /en/) and /guide/ chapters, excludes 2-star tiny-tool
    const sitemap = readFileSync(join(outDir, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('https://alice.github.io/dsh-plugin-store/plugins/acme/dsh-hero/');
    expect(sitemap).toContain('https://alice.github.io/dsh-plugin-store/en/plugins/acme/dsh-hero/');
    expect(sitemap).toContain('https://alice.github.io/dsh-plugin-store/guide/');
    expect(sitemap).toContain('https://alice.github.io/dsh-plugin-store/guide/install-store/');
    expect(sitemap).not.toContain('bob/tiny-tool');

    // Homepage defaults to 3-column store cards + lazy table view + keyword-rich H1 + clean FAQ + Organization JSON-LD
    const homeZh = readFileSync(join(outDir, 'index.html'), 'utf8');
    const homeEn = readFileSync(join(outDir, 'en/index.html'), 'utf8');
    expect(homeZh).toContain('pcard-grid');
    expect(homeZh).toContain('data-view-mode="cards"');
    expect(homeZh).toContain('data-view-mode="table"');
    expect(homeZh).toContain('data-lazy-table="1"');
    expect(homeZh).toContain('dsh-store-plugin-latest.tgz');
    expect(homeZh).toContain('pcard-tag');
    expect(homeZh).toContain('DeepSeek 插件市场');
    expect(homeZh).toContain('"@type":"Organization"');
    expect(homeZh).toContain('<code>dsh plugin --profile web add &lt;npm包名&gt;</code>');
    expect(homeZh).not.toContain('&amp;lt;npm包名&amp;gt;');
    expect(homeZh).toContain('mobile-nav-strip');
    expect(homeEn).toContain('DeepSeek Plugin Store');

    // Detail page strictly keeps a single <h1> (README # demoted to <h2>), plus avatar, tags, deep-link & modal
    expect((heroZh.match(/<h1\b/gi) ?? []).length).toBe(1);
    expect(heroZh).toContain('avatars.githubusercontent.com/acme');
    expect(heroZh).toContain('detail-tags-strip');
    expect(heroZh).toContain('data-dsh-deeplink-btn');
    expect(heroZh).toContain('#dsh-plugin-install=');
    expect(heroZh).toContain('id="dsh-install-modal"');
    expect(heroZh).toContain('dsh-store-plugin-latest.tgz');

    // Guide hub & chapters rendered in both ZH and EN
    const guideZh = readFileSync(join(outDir, 'guide/index.html'), 'utf8');
    const guideStoreZh = readFileSync(join(outDir, 'guide/install-store/index.html'), 'utf8');
    const guideEn = readFileSync(join(outDir, 'en/guide/index.html'), 'utf8');
    expect(guideZh).toContain('DeepSeek Harness 实战指南');
    expect(guideStoreZh).toContain('dsh-store-plugin-latest.tgz');
    expect(guideEn).toContain('DeepSeek Harness Practical Guide');

    // Dedicated Themes Store page emitted in ZH & EN + FAQPage + sitemap + /data/themes.*.json
    const themesZh = readFileSync(join(outDir, 'themes/index.html'), 'utf8');
    const themesEn = readFileSync(join(outDir, 'en/themes/index.html'), 'utf8');
    expect(themesZh).toContain('DeepSeek 主题推荐与 DSH 皮肤商店');
    expect(themesZh).toContain('data-theme-filter="dark"');
    expect(themesZh).toContain('"@type":"FAQPage"');
    expect(themesEn).toContain('DeepSeek Themes &amp; DSH Skins Store');
    expect(existsSync(join(outDir, 'data/themes.zh.json'))).toBe(true);
    expect(existsSync(join(outDir, 'data/themes.en.json'))).toBe(true);
    expect(existsSync(join(outDir, 'data/catalog-top.zh.json'))).toBe(true);
    expect(existsSync(join(outDir, 'about/index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'privacy/index.html'))).toBe(true);
    expect(existsSync(join(outDir, 'terms/index.html'))).toBe(true);
    expect(sitemap).toContain('https://alice.github.io/dsh-plugin-store/themes/');
    expect(sitemap).toContain('https://alice.github.io/dsh-plugin-store/en/themes/');
    expect(sitemap).not.toContain('/categories/theme/');

    // Compact catalog JSON contains both plugins for instant client search
    const catalogZh = JSON.parse(readFileSync(join(outDir, 'data/catalog.zh.json'), 'utf8')) as Array<{
      s: string;
      ov?: number;
    }>;
    expect(catalogZh).toHaveLength(2);
    expect(catalogZh[0]?.s).toBe('acme/dsh-hero');
    expect(catalogZh[0]?.ov).toBe(1);

    // DSH 0.2.1+ Format-1 index.json
    const indexJson = JSON.parse(readFileSync(join(outDir, 'index.json'), 'utf8')) as {
      format: number;
      plugins: Array<{ name: string }>;
    };
    expect(indexJson.format).toBe(1);
    expect(indexJson.plugins).toHaveLength(1);
    expect(indexJson.plugins[0]?.name).toBe('dsh-hero');
  });

  it('renders client-side fallback GFM READMEs cleanly (tables, badges, relative URLs, blockquotes, XSS safe)', () => {
    const sampleMd = [
      '# dsh-consult-advisor · Advisor Mode',
      '',
      '[![npm](https://img.shields.io/npm/v/dsh-consult-advisor)](https://www.npmjs.com/package/dsh-consult-advisor)',
      '',
      '> **Zero execution rights** — see [`src/outbound.js`](src/outbound.js) and [Jump](#config-ref).',
      '',
      '![overview](assets/preview.png)',
      '',
      '| Field | Default | Notes |',
      '|---|:---:|---|',
      '| `redactBeforeSend` | `true` | Masks **secrets** & `a|b` |',
      '',
      '## Config Ref',
      '',
      '- [x] Ready for `dsh`',
      '- [ ] Pending',
      '',
      '<script>alert(1)</script> [evil](javascript:alert(2))',
    ].join('\n');

    const html = renderClientFallbackMarkdown(sampleMd, {
      owner: 'raj601822-debug',
      repo: 'dsh-consult-advisor',
      branch: 'main',
    });

    // Badges & relative image resolved to raw.githubusercontent.com
    expect(html).toContain('<a href="https://www.npmjs.com/package/dsh-consult-advisor" target="_blank" rel="noopener noreferrer"><img src="https://img.shields.io/npm/v/dsh-consult-advisor" alt="npm" loading="lazy"></a>');
    expect(html).toContain('<img src="https://raw.githubusercontent.com/raj601822-debug/dsh-consult-advisor/main/assets/preview.png" alt="overview" loading="lazy">');
    // Relative repo link resolved to github.com/blob & preserves inline code inside link label
    expect(html).toContain('<a href="https://github.com/raj601822-debug/dsh-consult-advisor/blob/main/src/outbound.js" target="_blank" rel="noopener noreferrer"><code>src/outbound.js</code></a>');
    // Anchor jump preserved without target="_blank" & heading id generated
    expect(html).toContain('<a href="#config-ref">Jump</a>');
    expect(html).toContain('<h2 id="config-ref">Config Ref</h2>');
    // GFM table wrapped in .prose-table-wrap, respects inline code pipe `a|b`
    expect(html).toContain('<div class="prose-table-wrap"><table><thead><tr><th>Field</th>');
    expect(html).toContain('style="text-align:center;"');
    expect(html).toContain('<code>a|b</code>');
    expect(html).toContain('<strong>secrets</strong>');
    // Blockquote & task list
    expect(html).toContain('<blockquote><p><strong>Zero execution rights</strong>');
    expect(html).toContain('<ul><li>☑ Ready for <code>dsh</code></li><li>☐ Pending</li></ul>');
    // Strict XSS neutralization
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:alert');

    // Guard: emitted browser runtime JS must always parse cleanly with properly escaped regexes
    expect(() => new Function(APP_CLIENT_SCRIPT)).not.toThrow();
    expect(APP_CLIENT_SCRIPT).toContain('/^\\d{2,5}$/');
    expect(APP_CLIENT_SCRIPT).toContain('检测到您的浏览器语言为中文');
  });
});
