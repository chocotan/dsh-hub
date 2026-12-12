import type { APIRoute } from 'astro';
import { handleDshMarketIndexJson } from '../lib/api-handlers.js';
import { CACHE_HEADERS } from '../lib/cache.js';
import { getWebEnv } from '../lib/env.js';
import { kvCachedResponse } from '../lib/kv-cache.js';

export const GET: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  const origin = env.SITE_ORIGIN ?? new URL(request.url).origin;
  return kvCachedResponse(
    env.CACHE_KV,
    'cache:v1:index-json',
    1800,
    {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.LISTING,
      'Access-Control-Allow-Origin': '*',
    },
    async () => (await handleDshMarketIndexJson(env.DB, origin)).text(),
  );
};
