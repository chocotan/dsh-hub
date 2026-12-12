import type { CatalogItem, InstalledPlugin } from '../../shared/types.js';
export interface NativeBundleSummary {
    name?: string;
    packageName?: string;
    version?: string | null;
    spec?: string;
    removable?: boolean;
    system?: boolean;
    builtin?: boolean;
}
export interface PluginManagerInventoryLike {
    listBundles?: () => Promise<readonly NativeBundleSummary[]> | readonly NativeBundleSummary[];
}
/**
 * Reads installed community plugins in the active DSH profile,
 * merging native `pluginManager.listBundles()` metadata (when available)
 * with `<profileDir>/package.json`, and enriches update status from catalog.
 */
export declare function readInstalledPlugins(params: {
    profileDir: string;
    catalog: readonly CatalogItem[];
    pluginManager?: PluginManagerInventoryLike;
}): Promise<InstalledPlugin[]>;
//# sourceMappingURL=inventory.d.ts.map