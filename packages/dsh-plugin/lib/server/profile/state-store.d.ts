import type { StoreConfig, UserState } from '../../shared/types.js';
export declare const DEFAULT_REGISTRY_URL = "https://plugins.deepseek-harness.dev";
export declare const MAX_FAVORITES = 200;
export declare const MAX_EXTRA_CATALOGS = 10;
export interface StateStoreOptions {
    dshHome: string;
    cordisRegistryUrl?: string;
    envRegistryUrl?: string;
    defaultRegistryUrl?: string;
}
/**
 * Persists plugin settings & user favorites under `<DSH_HOME>/dsh-store/`.
 *
 * Registry URL precedence:
 * 1. User-saved `<DSH_HOME>/dsh-store/config.json` (when explicitly configured via UI)
 * 2. Cordis `config.registryUrl`
 * 3. `process.env.DSH_STORE_REGISTRY_URL`
 * 4. Default production store URL
 */
export declare class StoreStateManager {
    #private;
    constructor(options: StateStoreOptions);
    getConfig(): StoreConfig;
    saveConfig(patch: Partial<StoreConfig>): StoreConfig;
    getUserState(): UserState;
    toggleFavorite(key: string, enabled?: boolean): UserState;
    setFavorites(keys: readonly string[]): UserState;
}
//# sourceMappingURL=state-store.d.ts.map