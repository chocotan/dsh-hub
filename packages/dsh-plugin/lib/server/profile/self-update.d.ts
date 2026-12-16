import type { SelfUpdateStatus } from '../../shared/types.js';
export declare const OFFICIAL_STORE_TGZ_URL = "https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz";
export declare const OFFICIAL_STORE_RELEASE_URL = "https://github.com/chocotan/dsh-hub/releases/tag/dsh-plugin-latest";
/**
 * Checks whether a newer version of `dsh-store-plugin` is available.
 * Zero GitHub API rate limit: checks static `/data/plugin-latest.json` first,
 * then falls back to npm (`dsh-store-plugin/latest`) and raw GitHub `package.json`.
 */
export declare function checkSelfUpdate(params: {
    currentVersion: string;
    registryUrl?: string;
    force?: boolean;
    fetchFn?: typeof fetch;
}): Promise<SelfUpdateStatus>;
export declare function resetSelfUpdateCache(): void;
//# sourceMappingURL=self-update.d.ts.map