import type { APIRoute } from 'astro';
import { handleSitemapXml } from '../lib/api-handlers.js';
import { CACHE_HEADERS } from '../lib/cache.js';
import { getWebEnv } from '../lib/env.js';
import { kvCachedResponse } from '../lib/kv-cache.js';

export const GET: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  const origin = env.SITE_ORIGIN ?? new URL(request.url).origin;
  const pageParam = new URL(request.url).searchParams.get('page') ?? 'index';
  return kvCachedResponse(
    env.CACHE_KV,
    `cache:v1:sitemap:${pageParam}`,
    1800,
    {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.SITEMAP,
    },
    async () => (await handleSitemapXml(request, env.DB, origin)).text(),
  );
};
