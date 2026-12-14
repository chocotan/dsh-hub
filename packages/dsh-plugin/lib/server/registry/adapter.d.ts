import type { CatalogItem, PluginDetail } from '../../shared/types.js';
import { type UrlPolicyOptions } from '../security/url-policy.js';
export type FetchLike = typeof globalThis.fetch;
/**
 * Bounded, SSRF-safe JSON fetcher:
 * - Enforces 10s timeout
 * - Caps response body at 2 MiB
 * - Follows at most 3 redirects manually, re-validating every hop against UrlPolicy
 */
export declare function safeFetchJson(url: string, policy: UrlPolicyOptions, fetchFn?: FetchLike): Promise<{
    ok: true;
    data: unknown;
} | {
    ok: false;
    status: number;
    error: string;
}>;
/**
 * Parses compact static catalog arrays emitted at `/data/catalog.zh.json` & `/data/catalog.en.json`
 * on deepseek.guide (15,000+ plugins with stars, weekly downloads, category, tags & descriptions).
 */
export declare function parseStaticCompactCatalog(data: unknown, sourceId: string): CatalogItem[] | null;
/**
 * Parses items from our `dsh-plugin-store` `/api/catalog` response.
 */
export declare function parseDshStoreCatalog(data: unknown, sourceId: string): CatalogItem[] | null;
/**
 * Parses either a DSH 0.2.1+ format-1 `/index.json` catalog OR an
 * `awesome-dsh-plugin` `plugins.json` catalog.
 */
export declare function parseFormat1OrAwesomeCatalog(data: unknown, sourceId: string): CatalogItem[] | null;
/**
 * Maps `GET /api/plugins/:slug` (Drizzle camelCase with snake_case fallback)
 * to our unified `PluginDetail` DTO.
 */
export declare function parseDshStoreDetail(data: unknown): PluginDetail | null;
//# sourceMappingURL=adapter.d.ts.map