import type { APIRoute } from 'astro';
import { DSH_PRIMARY_CATEGORIES } from '@dsh/core';
import { listCatalogPlugins } from '@dsh/db';
import { CACHE_HEADERS } from '../lib/cache.js';
import { getWebEnv } from '../lib/env.js';
import { getCachedCategoryCounts, kvCachedResponse } from '../lib/kv-cache.js';

/**
 * AI-crawler & LLM-friendly site guide (`/llms.txt`) for Generative Engine Optimization (GEO).
 */
export const GET: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  const origin = (env.SITE_ORIGIN ?? new URL(request.url).origin).replace(/\/+$/, '');

  return kvCachedResponse(
    env.CACHE_KV,
    'cache:v1:llms-txt',
    1800,
    {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.SITEMAP,
    },
    async () => {
      const cachedCategories = await getCachedCategoryCounts(env.DB, env.CACHE_KV);
      const total = cachedCategories.reduce((s, c) => s + c.count, 0);
      const top = await listCatalogPlugins(env.DB, {
        sort: 'popular',
        limit: 25,
        page: 1,
        cachedCategories,
      });

      return [
        '# DSH Plugin Store & Registry (DeepSeek Harness)',
        '',
        `> Open plugin directory and AI-authored technical encyclopedia indexing ${total.toLocaleString()} verified DeepSeek Harness (dsh.bundle) plugins from npm and GitHub.`,
        '',
        '## Key Endpoints',
        `- English Storefront: ${origin}/`,
        `- Chinese Storefront (中文): ${origin}/zh/`,
        `- Japanese Storefront (日本語): ${origin}/ja/`,
        `- DSH 0.2.1+ Format-1 Index Source: ${origin}/index.json`,
        `- Catalog JSON API: ${origin}/api/catalog`,
        `- RSS Feed (EN / ZH): ${origin}/feed.xml , ${origin}/zh/feed.xml`,
        `- XML Sitemap: ${origin}/sitemap.xml`,
        '',
        '## Install Syntax',
        '- From npm (prebuilt, recommended): `dsh plugin --profile web add <npm-package>`',
        '- From GitHub repository: `dsh plugin --profile web add github:<owner>/<repo>`',
        '- From GitHub monorepo subpath: `dsh plugin --profile web add "github:<owner>/<repo>#path:/<subpath>"`',
        '',
        '## Canonical Categories (23)',
        ...DSH_PRIMARY_CATEGORIES.map((c) => `- ${c}: ${origin}/categories/${c} (${origin}/zh/categories/${c})`),
        '',
        '## Top Indexed Plugins',
        ...top.items.map(
          (p) =>
            `- [${p.display_name}](${origin}/plugins/${p.slug}) (★ ${p.stars}, ${p.npm_package_name ? `npm: ${p.npm_package_name}` : 'GitHub'}): ${p.tldr_en ?? p.description ?? ''}`,
        ),
        '',
      ].join('\n');
    },
  );
};
