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
 * Normalizes a GitHub dependency spec (e.g. `github:owner/repo#sha`, `https://github.com/owner/repo.git#path:/sub`)
 * into a lowercase match key (`owner/repo` or `owner/repo/subpath`) so GitHub-only plugins
 * match their catalog entries accurately after installation.
 */
export declare function extractGithubSpecKey(spec: string): {
    repoKey: string;
    fullKey: string;
} | null;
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