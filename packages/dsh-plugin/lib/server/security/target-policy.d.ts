import type { CatalogItem, InstalledPlugin } from '../../shared/types.js';
export declare const SELF_PACKAGE_NAME = "dsh-store-plugin";
export declare function isValidNpmPackageName(name: string): boolean;
export declare function isProtectedBundle(name: string): boolean;
/**
 * Validates and normalizes a `/dsh-store/plugin/<slug>` path suffix.
 * Rejects path traversal (`.`, `..`), percent-encoding tricks, query/fragment chars,
 * and overly deep paths.
 */
export declare function validatePluginSlugPath(rawSuffix: string): {
    ok: true;
    slug: string;
    encodedPath: string;
} | {
    ok: false;
    error: string;
};
export type TargetValidation = {
    ok: true;
    packageName: string;
    installSpec: string;
    version: string | null;
} | {
    ok: false;
    status: number;
    error: string;
};
/**
 * Validates an install request strictly against the server's loaded catalog.
 * Only catalog-verified npm packages are eligible for one-click install;
 * GitHub-only plugins require manual CLI execution due to pnpm allowBuilds trust.
 */
export declare function resolveInstallTarget(requestedId: string, catalog: readonly CatalogItem[]): TargetValidation;
/**
 * Validates an upgrade request against both the active profile's installed manifest
 * and the loaded catalog (pins exact catalog version rather than blind @latest).
 */
export declare function resolveUpgradeTarget(packageName: string, installed: readonly InstalledPlugin[], catalog: readonly CatalogItem[], allowSelf?: boolean): TargetValidation;
export declare function validateUninstallTarget(packageName: string, installed: readonly InstalledPlugin[], allowSelf?: boolean): {
    ok: true;
    packageName: string;
} | {
    ok: false;
    status: number;
    error: string;
};
//# sourceMappingURL=target-policy.d.ts.map