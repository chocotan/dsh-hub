import type { CatalogItem, PermissionAudit, PluginDetail } from '../../shared/types.js';
/**
 * Deterministic static permission & supply-chain scanner over package.json metadata + README text.
 * Surfaces file I/O, network, command execution, and postinstall build-script signals before install.
 */
export declare function scanPluginPermissions(params: {
    item: CatalogItem;
    pkgJson?: Record<string, unknown> | null;
    readmeText?: string | null;
}): PermissionAudit;
/**
 * Enriches a lightweight catalog item into a full `PluginDetail` directly from GitHub raw READMEs
 * and npm packument metadata (used when connected to our static `https://deepseek.guide` catalog).
 */
export declare function hydrateStaticPluginDetail(item: CatalogItem): Promise<PluginDetail>;
//# sourceMappingURL=detail-loader.d.ts.map