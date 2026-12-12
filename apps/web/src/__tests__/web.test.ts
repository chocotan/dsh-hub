import type { SyncQueueMessage } from '@dsh/core';
import { ingestPluginSnapshot } from '@dsh/db';
import { createInMemoryD1 } from '@dsh/db/testing';
import { describe, expect, it } from 'vitest';
import {
  handleBadgeSvg,
  handleDshMarketIndexJson,
  handlePluginJsonApi,
  handleRobotsTxt,
  handleRssFeedXml,
  handleSearchApi,
  handleSitemapXml,
  handleSubmitApi,
  handleWebInternalApi,
} from '../lib/api-handlers.js';
import { CACHE_HEADERS } from '../lib/cache.js';
import { buildHreflangLinks, splitPluginSlugAndVersion } from '../lib/i18n.js';
import { buildSoftwareSourceCodeJsonLd } from '../lib/seo.js';
import { getPluginDetailBySlug } from '@dsh/db';

function createMemoryKv(): Pick<KVNamespace, 'get' | 'put'> {
  const store = new Map<string, string>();
  return {
    get: (async (key: string) => store.get(key) ?? null) as KVNamespace['get'],
    put: (async (key: string, value: string) => {
      store.set(key, String(value));
    }) as KVNamespace['put'],
  };
}

describe('Milestones 4 & 5: Web APIs, Turnstile submit, SVG badges, Cache headers & SEO', () => {
  it('handles /api/search, /api/plugins/*, /badge/*.svg, /sitemap.xml, and /robots.txt', async () => {
    const { d1 } = createInMemoryD1();
    const now = 1770000000;

    await ingestPluginSnapshot(
      d1,
      {
        plugin: {
          id: 'gh/acme/code-search',
          slug: 'acme/code-search',
          display_name: 'code-search',
          owner: 'acme',
          repo: 'code-search',
          subpath: '',
          repo_url: 'https://github.com/acme/code-search',
          license: 'Apache-2.0',
          default_branch: 'main',
          stars: 850,
          forks: 42,
          weekly_downloads: 12000,
          last_commit_sha: 'abc999',
          status: 'active',
        },
        versions: [
          {
            version: 'v2.4.1',
            commit_sha: 'abc999',
            published_at: now,
            runtime: 'node',
            package_verified: true,
            install_snippets: { npx: 'npx -y @acme/code-search@2.4.1' },
          },
        ],
        insights: {
          context_hash: 'hash-web-123456',
          audited_commit_sha: 'abc999',
          prompt_version: 'local-v1',
          category: 'search',
          tags: ['ripgrep', 'code'],
          tldr_zh: '高速代码检索插件',
          tldr_en: 'Fast code search plugin',
          overview_zh: '这是原创生成的中文深度项目介绍。\n\n支持通过 Cordis 接入 DSH。',
          overview_en: 'Original AI-authored project overview.\n\nIntegrates with DSH via Cordis.',
          use_cases: [{ title_zh: '代码搜索', title_en: 'Code search', desc_zh: '正则检索', desc_en: 'Regex search' }],
          capabilities: [{ tool_name: 'search_code', desc_zh: '搜索代码', desc_en: 'Search code' }],
          security_level: 'low',
          permissions: ['fs_read'],
          security_note_zh: '只读访问',
          security_note_en: 'Read-only access',
        },
        force: false,
      },
      now,
    );

    // Search API
    const searchRes = await handleSearchApi(
      new Request('https://plugins.deepseek-harness.dev/api/search?q=code-search'),
      d1,
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.headers.get('cache-control')).toBe(CACHE_HEADERS.API_READ);
    const searchJson = (await searchRes.json()) as { total: number; items: Array<{ slug: string }> };
    expect(searchJson.total).toBe(1);
    expect(searchJson.items[0]?.slug).toBe('acme/code-search');

    // Public JSON plugin API (for CLI)
    const pluginRes = await handlePluginJsonApi('acme/code-search', d1);
    expect(pluginRes.status).toBe(200);
    const pluginJson = (await pluginRes.json()) as { latest_version: { version: string } };
    expect(pluginJson.latest_version.version).toBe('2.4.1');

    // SVG Badge
    const badgeRes = await handleBadgeSvg('acme/code-search.svg', d1);
    expect(badgeRes.status).toBe(200);
    expect(badgeRes.headers.get('content-type')).toContain('image/svg+xml');
    expect(badgeRes.headers.get('cache-control')).toBe(CACHE_HEADERS.BADGE);
    const svgText = await badgeRes.text();
    expect(svgText).toContain('2.4.1');
    expect(svgText).toContain('<svg');

    // Sitemap & Robots & JSON-LD & hreflang
    const sitemapRes = await handleSitemapXml(
      new Request('https://plugins.deepseek-harness.dev/sitemap.xml'),
      d1,
      'https://plugins.deepseek-harness.dev',
    );
    expect(sitemapRes.status).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('https://plugins.deepseek-harness.dev/plugins/acme/code-search');
    expect(sitemapXml).toContain('hreflang="zh-CN"');
    expect(sitemapXml).toContain('hreflang="ja"');

    const robotsRes = handleRobotsTxt('https://plugins.deepseek-harness.dev');
    expect(await robotsRes.text()).toContain('Sitemap: https://plugins.deepseek-harness.dev/sitemap.xml');

    // DSH 0.2.1+ format-1 market index (/index.json)
    const idxRes = await handleDshMarketIndexJson(d1, 'https://plugins.deepseek-harness.dev');
    expect(idxRes.status).toBe(200);
    const idxJson = (await idxRes.json()) as { format: number; plugins: unknown[] };
    expect(idxJson.format).toBe(1);

    // RSS 2.0 feed (/feed.xml)
    const rssRes = await handleRssFeedXml(d1, 'https://plugins.deepseek-harness.dev', 'zh');
    expect(rssRes.status).toBe(200);
    expect(rssRes.headers.get('content-type')).toContain('application/rss+xml');
    const rssXml = await rssRes.text();
    expect(rssXml).toContain('<rss version="2.0">');
    expect(rssXml).toContain('code-search');

    // Overview persisted & hydrated
    const detailWithOverview = await getPluginDetailBySlug(d1, 'acme/code-search');
    expect(detailWithOverview?.insights?.overviewZh).toContain('原创生成');

    const detail = await getPluginDetailBySlug(d1, 'acme/code-search');
    expect(detail).not.toBeNull();
    const jsonLd = buildSoftwareSourceCodeJsonLd(
      detail!,
      'https://plugins.deepseek-harness.dev/plugins/acme/code-search',
    );
    expect(jsonLd['@type']).toBe('SoftwareSourceCode');
    expect(jsonLd.version).toBe('2.4.1');

    const hreflangs = buildHreflangLinks('https://plugins.deepseek-harness.dev', '/plugins/acme/code-search');
    expect(hreflangs.map((h) => h.hreflang)).toEqual(['en', 'zh-CN', 'ja', 'x-default']);

    expect(splitPluginSlugAndVersion('acme/code-search/v/2.4.1')).toEqual({
      slug: 'acme/code-search',
      version: '2.4.1',
    });
  });

  it('verifies Turnstile, deduplicates submissions, and enqueues priority=100 on POST /api/submit', async () => {
    const { d1 } = createInMemoryD1();
    const kv = createMemoryKv();
    const queued: SyncQueueMessage[] = [];

    const mockFetch: typeof fetch = async () =>
      Response.json({ success: true });

    const req1 = new Request('https://plugins.deepseek-harness.dev/api/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cf-connecting-ip': '203.0.113.5',
      },
      body: JSON.stringify({
        target: 'https://github.com/acme/new-mcp-plugin',
        turnstile_token: 'valid-token',
      }),
    });

    const res1 = await handleSubmitApi(req1, {
      d1,
      kv,
      syncQueue: {
        async send(m) {
          queued.push(m);
        },
      },
      turnstileSecretKey: 'secret',
      fetchFn: mockFetch,
    });
    expect(res1.status).toBe(202);
    expect(queued).toHaveLength(1);
    expect(queued[0]?.priority).toBe(100);

    // Duplicate within 10-min cooldown returns 200 already_queued without re-enqueuing
    const req2 = new Request('https://plugins.deepseek-harness.dev/api/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cf-connecting-ip': '203.0.113.5',
      },
      body: JSON.stringify({
        target: 'https://github.com/acme/new-mcp-plugin',
        turnstile_token: 'valid-token',
      }),
    });
    const res2 = await handleSubmitApi(req2, {
      d1,
      kv,
      syncQueue: {
        async send(m) {
          queued.push(m);
        },
      },
      turnstileSecretKey: 'secret',
      fetchFn: mockFetch,
    });
    expect(res2.status).toBe(200);
    expect(queued).toHaveLength(1);

    // Failed Turnstile returns 403
    const badRes = await handleSubmitApi(
      new Request('https://plugins.deepseek-harness.dev/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'https://github.com/acme/other', turnstile_token: 'bad' }),
      }),
      {
        d1,
        kv,
        turnstileSecretKey: 'secret',
        fetchFn: async () => Response.json({ success: false }),
      },
    );
    expect(badRes.status).toBe(403);

    // Internal admin reenrich requires Bearer token
    const unauthAdmin = await handleWebInternalApi(
      new Request('https://plugins.deepseek-harness.dev/api/internal/admin/reenrich', {
        method: 'POST',
        body: JSON.stringify({ plugin_id: 'gh/acme/new-mcp-plugin' }),
      }),
      { d1, adminToken: 'secret-admin' },
    );
    expect(unauthAdmin.status).toBe(401);
  });
});
