import { CATEGORIES, type Category } from '@dsh/core';
import type { APIRoute } from 'astro';
import { handleCatalogApi } from '../../lib/api-handlers.js';
import { CACHE_HEADERS } from '../../lib/cache.js';
import { getWebEnv } from '../../lib/env.js';
import { kvCachedResponse } from '../../lib/kv-cache.js';

export const GET: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') ?? '').trim();
  const rawCat = url.searchParams.get('category') || '';
  if (q || (rawCat && !(CATEGORIES as readonly string[]).includes(rawCat as Category))) {
    return handleCatalogApi(request, env.DB);
  }
  const cat = rawCat || 'all';
  const sort = url.searchParams.get('sort') || 'popular';
  const npm = url.searchParams.get('npm') || '0';
  const page = url.searchParams.get('page') || '1';
  const limit = url.searchParams.get('limit') || '50';
  return kvCachedResponse(
    env.CACHE_KV,
    `cache:v1:catalog:${cat}:${sort}:${npm}:${page}:${limit}`,
    300,
    {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.API_READ,
      'Access-Control-Allow-Origin': '*',
    },
    async () => (await handleCatalogApi(request, env.DB)).text(),
  );
};
