import type { APIRoute } from 'astro';
import { handleRssFeedXml } from '../../lib/api-handlers.js';
import { CACHE_HEADERS } from '../../lib/cache.js';
import { getWebEnv } from '../../lib/env.js';
import { isSupportedLocaleParam } from '../../lib/i18n.js';
import { kvCachedResponse } from '../../lib/kv-cache.js';

export const GET: APIRoute = async ({ params, request }) => {
  const lang = params.lang;
  if (!isSupportedLocaleParam(lang)) {
    return new Response('Not Found', { status: 404 });
  }
  const env = await getWebEnv();
  const origin = env.SITE_ORIGIN ?? new URL(request.url).origin;
  return kvCachedResponse(
    env.CACHE_KV,
    `cache:v1:feed:${lang}`,
    1800,
    {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.SITEMAP,
    },
    async () => (await handleRssFeedXml(env.DB, origin, lang)).text(),
  );
};
