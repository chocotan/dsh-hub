import { parseDshStoreCatalog, parseDshStoreDetail, parseFormat1OrAwesomeCatalog, parseStaticCompactCatalog, safeFetchJson, } from './adapter.js';
const CATALOG_TTL_MS = 5 * 60 * 1000;
const DETAIL_TTL_MS = 5 * 60 * 1000;
export class RegistryService {
    #getConfig;
    #getUrlPolicy;
    #fetchFn;
    #catalogCache = null;
    #detailCache = new Map();
    constructor(deps) {
        this.#getConfig = deps.getConfig;
        this.#getUrlPolicy = deps.getUrlPolicy;
        this.#fetchFn = deps.fetchFn ?? globalThis.fetch;
    }
    invalidate() {
        this.#catalogCache = null;
        this.#detailCache.clear();
    }
    cacheKey(config) {
        const extras = config.extraCatalogs
            .filter((c) => c.enabled)
            .map((c) => `${c.id}:${c.url}`)
            .join('|');
        return `${config.registryUrl}||${extras}`;
    }
    async loadAllItems(refresh = false) {
        const config = this.#getConfig();
        const key = this.cacheKey(config);
        const now = Date.now();
        if (!refresh && this.#catalogCache && this.#catalogCache.key === key && now - this.#catalogCache.fetchedAt < CATALOG_TTL_MS) {
            return { items: this.#catalogCache.items, stale: false };
        }
        const policy = this.#getUrlPolicy();
        const warnings = [];
        const mergedByKey = new Map();
        // 1. Primary registry: try rich `/api/catalog?limit=100` first, fallback to `/index.json`
        const primaryItems = await this.fetchCatalogSource(config.registryUrl, 'primary', policy);
        if (primaryItems.ok) {
            for (const item of primaryItems.items) {
                const dedup = (item.npmName ?? item.slug).toLowerCase();
                mergedByKey.set(dedup, item);
            }
        }
        else {
            warnings.push(`Primary registry (${config.registryUrl}): ${primaryItems.error}`);
        }
        // 2. User-configured extra catalogs (format-1 index.json or plugins.json)
        for (const extra of config.extraCatalogs.filter((c) => c.enabled)) {
            const res = await this.fetchCatalogSource(extra.url, extra.id, policy);
            if (res.ok) {
                for (const item of res.items) {
                    const dedup = (item.npmName ?? item.slug).toLowerCase();
                    if (!mergedByKey.has(dedup)) {
                        mergedByKey.set(dedup, item);
                    }
                }
            }
            else {
                warnings.push(`Catalog ${extra.label}: ${res.error}`);
            }
        }
        const merged = Array.from(mergedByKey.values());
        if (merged.length > 0) {
            this.#catalogCache = { key, items: merged, fetchedAt: now };
            return {
                items: merged,
                stale: false,
                ...(warnings.length > 0 ? { warning: warnings.join('; ') } : {}),
            };
        }
        // Stale-while-error resilience
        if (this.#catalogCache && this.#catalogCache.key === key) {
            return {
                items: this.#catalogCache.items,
                stale: true,
                warning: warnings.join('; ') || 'Using cached catalog due to upstream error',
            };
        }
        return {
            items: [],
            stale: false,
            warning: warnings.join('; ') || 'Failed to load plugin catalog',
        };
    }
    async fetchCatalogSource(baseOrFileUrl, sourceId, policy) {
        const clean = baseOrFileUrl.replace(/\/+$/, '');
        const isDirectJson = clean.endsWith('.json');
        if (isDirectJson) {
            const res = await safeFetchJson(clean, policy, this.#fetchFn);
            if (!res.ok)
                return { ok: false, error: res.error };
            const parsed = parseStaticCompactCatalog(res.data, sourceId) ??
                parseDshStoreCatalog(res.data, sourceId) ??
                parseFormat1OrAwesomeCatalog(res.data, sourceId);
            if (!parsed)
                return { ok: false, error: 'Unsupported catalog JSON format' };
            return { ok: true, items: parsed };
        }
        // 1. Static deepseek.guide full compact catalog (`/data/catalog.zh.json` — 15,000+ plugins)
        const staticRes = await safeFetchJson(`${clean}/data/catalog.zh.json`, policy, this.#fetchFn);
        if (staticRes.ok) {
            const parsed = parseStaticCompactCatalog(staticRes.data, sourceId);
            if (parsed)
                return { ok: true, items: parsed };
        }
        // 2. Rich dsh-plugin-store `/api/catalog` endpoint (for dynamic API servers)
        const richUrl = `${clean}/api/catalog?limit=100`;
        const richRes = await safeFetchJson(richUrl, policy, this.#fetchFn);
        if (richRes.ok) {
            const parsed = parseDshStoreCatalog(richRes.data, sourceId);
            if (parsed)
                return { ok: true, items: parsed };
        }
        // 3. Standard DSH format-1 `/index.json` fallback
        const indexRes = await safeFetchJson(`${clean}/index.json`, policy, this.#fetchFn);
        if (indexRes.ok) {
            const parsed = parseFormat1OrAwesomeCatalog(indexRes.data, sourceId);
            if (parsed)
                return { ok: true, items: parsed };
        }
        return {
            ok: false,
            error: richRes.ok ? 'Unsupported catalog payload' : richRes.error,
        };
    }
    async queryCatalog(query) {
        const loaded = await this.loadAllItems(query.refresh === true);
        const all = loaded.items;
        // Category counts across full loaded catalog
        const catCounts = new Map();
        for (const item of all) {
            const cat = item.category || 'other';
            catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
        }
        const categories = Array.from(catCounts.entries())
            .map(([category, count]) => ({ category, count }))
            .sort((a, b) => b.count - a.count);
        const q = (query.q ?? '').trim().toLowerCase();
        let filtered = all.filter((item) => {
            if (query.category && item.category !== query.category)
                return false;
            if (query.npmOnly && !item.npmName)
                return false;
            if (query.favoritesOnly && query.favoriteSet) {
                const key = (item.npmName ?? item.slug).toLowerCase();
                if (!query.favoriteSet.has(key) && !query.favoriteSet.has(item.slug.toLowerCase())) {
                    return false;
                }
            }
            if (q) {
                const hay = [
                    item.displayName,
                    item.slug,
                    item.npmName ?? '',
                    item.tldrZh ?? '',
                    item.tldrEn ?? '',
                    item.description ?? '',
                    ...item.tags,
                ]
                    .join(' ')
                    .toLowerCase();
                return hay.includes(q);
            }
            return true;
        });
        const sort = query.sort ?? 'popular';
        filtered = [...filtered].sort((a, b) => {
            if (sort === 'downloads') {
                return b.weeklyDownloads - a.weeklyDownloads || b.stars - a.stars;
            }
            if (sort === 'new') {
                return (b.latestPublishedAt ?? 0) - (a.latestPublishedAt ?? 0) || b.stars - a.stars;
            }
            if (sort === 'name') {
                return a.displayName.localeCompare(b.displayName);
            }
            return b.stars - a.stars || b.weeklyDownloads - a.weeklyDownloads;
        });
        const page = Math.max(1, query.page ?? 1);
        const limit = Math.min(100, Math.max(1, query.limit ?? 50));
        const offset = (page - 1) * limit;
        return {
            items: filtered.slice(offset, offset + limit),
            total: filtered.length,
            page,
            limit,
            categories,
            stale: loaded.stale,
            ...(loaded.warning ? { warning: loaded.warning } : {}),
        };
    }
    async fetchPluginDetail(slug, encodedPath) {
        const config = this.#getConfig();
        const cacheKey = `${config.registryUrl}::${slug.toLowerCase()}`;
        const now = Date.now();
        const cached = this.#detailCache.get(cacheKey);
        if (cached && now - cached.fetchedAt < DETAIL_TTL_MS) {
            return { ok: true, detail: cached.detail };
        }
        const base = config.registryUrl.replace(/\/+$/, '');
        if (!base.endsWith('.json')) {
            const detailUrl = `${base}/api/plugins/${encodedPath}`;
            const res = await safeFetchJson(detailUrl, this.#getUrlPolicy(), this.#fetchFn);
            if (res.ok) {
                const parsed = parseDshStoreDetail(res.data);
                if (parsed) {
                    this.#detailCache.set(cacheKey, { detail: parsed, fetchedAt: now });
                    return { ok: true, detail: parsed };
                }
            }
            else if (res.status !== 404) {
                // Fall through to catalog synthesis if available
            }
        }
        // Fallback: synthesize lightweight detail from loaded catalog item
        const loaded = await this.loadAllItems(false);
        const lower = slug.toLowerCase();
        const item = loaded.items.find((i) => i.slug.toLowerCase() === lower || i.npmName?.toLowerCase() === lower);
        if (!item) {
            return { ok: false, status: 404, error: `Plugin not found: ${slug}` };
        }
        const fallback = {
            slug: item.slug,
            displayName: item.displayName,
            owner: item.owner,
            repo: item.repo,
            npmName: item.npmName,
            repoUrl: item.repoUrl,
            homepageUrl: null,
            license: null,
            stars: item.stars,
            weeklyDownloads: item.weeklyDownloads,
            latestVersion: item.latestVersion,
            latestPublishedAt: item.latestPublishedAt,
            harnessCompat: item.harnessCompat,
            category: item.category,
            tags: item.tags,
            tldrZh: item.tldrZh,
            tldrEn: item.tldrEn,
            tldrJa: item.tldrJa,
            overviewZh: null,
            overviewEn: null,
            overviewJa: null,
            capabilities: [],
            configSchema: [],
            versions: item.latestVersion
                ? [
                    {
                        version: item.latestVersion,
                        isPrerelease: item.latestVersion.includes('-'),
                        publishedAt: item.latestPublishedAt,
                        runtime: 'node',
                        harnessCompat: item.harnessCompat,
                        packageVerified: Boolean(item.npmName),
                    },
                ]
                : [],
            readmes: { en: null, 'zh-CN': null, ja: null },
            npmInstallCmd: item.npmName ? `dsh plugin --profile web add ${item.npmName}` : null,
            githubInstallCmd: item.owner && item.repo ? `dsh plugin --profile web add github:${item.owner}/${item.repo}` : null,
        };
        return { ok: true, detail: fallback };
    }
}
//# sourceMappingURL=service.js.map