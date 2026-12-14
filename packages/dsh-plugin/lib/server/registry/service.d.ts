import type { CatalogItem, CatalogSort, CategorySummary, PluginDetail, StoreConfig } from '../../shared/types.js';
import type { UrlPolicyOptions } from '../security/url-policy.js';
import { type FetchLike } from './adapter.js';
export interface CatalogQuery {
    q?: string;
    category?: string;
    npmOnly?: boolean;
    favoritesOnly?: boolean;
    favoriteSet?: ReadonlySet<string>;
    sort?: CatalogSort;
    page?: number;
    limit?: number;
    refresh?: boolean;
}
export declare class RegistryService {
    #private;
    constructor(deps: {
        getConfig: () => StoreConfig;
        getUrlPolicy: () => UrlPolicyOptions;
        fetchFn?: FetchLike;
    });
    invalidate(): void;
    private cacheKey;
    loadAllItems(refresh?: boolean): Promise<{
        items: CatalogItem[];
        stale: boolean;
        warning?: string;
    }>;
    private fetchCatalogSource;
    queryCatalog(query: CatalogQuery): Promise<{
        items: CatalogItem[];
        total: number;
        page: number;
        limit: number;
        categories: CategorySummary[];
        stale: boolean;
        warning?: string;
    }>;
    fetchPluginDetail(slug: string, encodedPath: string): Promise<{
        ok: true;
        detail: PluginDetail;
    } | {
        ok: false;
        status: number;
        error: string;
    }>;
    inspectPermissions(slug: string): Promise<{
        ok: true;
        detail: PluginDetail;
    } | {
        ok: false;
        status: number;
        error: string;
    }>;
}
//# sourceMappingURL=service.d.ts.map