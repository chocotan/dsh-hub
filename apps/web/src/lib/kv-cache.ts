import type { Category } from '@dsh/core';
import type { CategoryCount, HomepageData, HomepageFilterOptions, PluginDetail, SearchResult } from '@dsh/db';
import { getCategoryCounts, getHomepageData, getPluginDetailBySlug, listPluginsByCategory } from '@dsh/db';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 350;
const memStore = new Map<string, CacheEntry<unknown>>();

function memGet<T>(key: string, now = Date.now()): T | undefined {
  const hit = memStore.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt <= now) {
    memStore.delete(key);
    return undefined;
  }
  // Refresh LRU recency
  memStore.delete(key);
  memStore.set(key, hit);
  return hit.value as T;
}

function memSet<T>(key: string, value: T, ttlSec: number, now = Date.now()): void {
  if (memStore.has(key)) {
    memStore.delete(key);
  } else if (memStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memStore.keys().next().value;
    if (oldestKey !== undefined) memStore.delete(oldestKey);
  }
  memStore.set(key, { value, expiresAt: now + ttlSec * 1000 });
}

export interface CacheResult<T> {
  value: T;
  hit: boolean;
}

/**
 * Pure in-isolate bounded LRU + TTL cache (zero Cloudflare KV reads/writes).
 * Eliminates repeated D1 queries within warm Worker isolates while keeping
 * KV quota strictly reserved for low-frequency rate-limiting.
 */
export async function kvCachedJson<T>(
  _kv: KVNamespace | undefined,
  key: string,
  ttlSec: number,
  loader: () => Promise<T>,
): Promise<CacheResult<T>> {
  const cached = memGet<T>(key);
  if (cached !== undefined) {
    return { value: cached, hit: true };
  }

  const value = await loader();
  if (value !== null && value !== undefined) {
    memSet(key, value, ttlSec);
  }
  return { value, hit: false };
}

/**
 * Pure in-isolate text/XML/JSON Response cache (zero Cloudflare KV reads/writes).
 */
export async function kvCachedResponse(
  _kv: KVNamespace | undefined,
  key: string,
  ttlSec: number,
  headers: Record<string, string>,
  loader: () => Promise<string>,
): Promise<Response> {
  const cached = memGet<string>(key);
  if (cached !== undefined) {
    return new Response(cached, {
      status: 200,
      headers: { ...headers, 'X-DSH-Cache': 'MEM-HIT' },
    });
  }

  const body = await loader();
  if (body.length > 0) {
    memSet(key, body, ttlSec);
  }

  return new Response(body, {
    status: 200,
    headers: { ...headers, 'X-DSH-Cache': 'MISS' },
  });
}

export async function getCachedCategoryCounts(
  d1: D1Database,
  _kv?: KVNamespace,
): Promise<CategoryCount[]> {
  const { value } = await kvCachedJson(undefined, 'mem:cat-stats', 900, () => getCategoryCounts(d1));
  return value;
}

export async function getCachedHomepageData(
  d1: D1Database,
  _kv: KVNamespace | undefined,
  opts: HomepageFilterOptions,
): Promise<CacheResult<HomepageData>> {
  const tab = opts.tab ?? 'popular';
  const npm = opts.npmOnly ? '1' : '0';
  const rec = opts.recent7d ? '1' : '0';
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(100, Math.max(1, opts.limit ?? 50));
  const key = `mem:home:${tab}:${npm}:${rec}:${page}:${limit}`;

  return kvCachedJson(undefined, key, 300, async () => {
    const cachedCategories = await getCachedCategoryCounts(d1);
    return getHomepageData(d1, { ...opts, cachedCategories });
  });
}

export async function getCachedCategoryPlugins(
  d1: D1Database,
  _kv: KVNamespace | undefined,
  category: Category,
  page: number,
  limit: number,
  sort: 'stars' | 'downloads' | 'recent',
): Promise<CacheResult<SearchResult>> {
  const key = `mem:cat:${category}:${sort}:${page}:${limit}`;
  return kvCachedJson(undefined, key, 300, () => listPluginsByCategory(d1, category, page, limit, sort));
}

export function detailCacheKey(slug: string, version?: string): string {
  return `mem:detail:${slug.toLowerCase()}:${version ?? 'latest'}`;
}

export async function getCachedPluginDetail(
  d1: D1Database,
  _kv: KVNamespace | undefined,
  slug: string,
  version?: string,
): Promise<CacheResult<PluginDetail | null>> {
  const key = detailCacheKey(slug, version);
  const cached = memGet<PluginDetail>(key);
  if (cached !== undefined) {
    return { value: cached, hit: true };
  }
  const detail = await getPluginDetailBySlug(d1, slug, version);
  if (detail) {
    memSet(key, detail, 300);
  }
  return { value: detail, hit: false };
}

export async function putCachedPluginDetail(
  _kv: KVNamespace | undefined,
  slug: string,
  detail: PluginDetail,
  version?: string,
): Promise<void> {
  memSet(detailCacheKey(slug, version), detail, 300);
}

export async function invalidatePluginDetailCache(
  _kv: KVNamespace | undefined,
  slug: string,
): Promise<void> {
  memStore.delete(detailCacheKey(slug));
}
