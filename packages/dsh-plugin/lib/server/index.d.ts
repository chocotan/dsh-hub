import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
export declare const name = "dsh-store";
export interface Config {
    profile?: string;
    registryUrl?: string;
    allowInsecurePrivateRegistry?: boolean;
    allowRestart?: boolean;
    findPluginCommand?: boolean;
}
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    profile: z<string, string, "plain">;
    registryUrl: z<string, string, "plain">;
    allowInsecurePrivateRegistry: z<boolean, boolean, "plain">;
    allowRestart: z<boolean, boolean, "plain">;
    findPluginCommand: z<boolean, boolean, "plain">;
}>>, Schemastery.ObjectT<NoInfer<{
    profile: z<string, string, "plain">;
    registryUrl: z<string, string, "plain">;
    allowInsecurePrivateRegistry: z<boolean, boolean, "plain">;
    allowRestart: z<boolean, boolean, "plain">;
    findPluginCommand: z<boolean, boolean, "plain">;
}>>, "plain">;
/**
 * DeepSeek Harness Cordis plugin entry for `dsh-store-plugin`.
 *
 * Key lifecycle guarantees (verified against @deepseek-ai/dsh@0.2.2-rc.5):
 * - Subscribes to `connection` via `ctx.inject(['connection'])` (fail-closed until mounted).
 * - Registers every HTTP route via `webCtx.effect(() => webCtx.webServer.register(...))`
 *   so HMR / webServer reprovisioning cleanly disposes routes with zero duplicates.
 * - Prefers native `ctx.pluginManager` (Strategy A) and falls back to `dsh plugin` CLI (Strategy B).
 */
export declare function apply(ctx: Context, config?: Config): void;
export { buildStoreRoutes } from './routes/router.js';
export { createHostAuthGate } from './security/auth-gate.js';
export { verifySameOriginPost } from './security/origin-guard.js';
export { validateRegistryUrl } from './security/url-policy.js';
export { isProtectedBundle, isValidNpmPackageName, resolveInstallTarget, resolveUpgradeTarget, validatePluginSlugPath, validateUninstallTarget, } from './security/target-policy.js';
export { StoreStateManager } from './profile/state-store.js';
export { readInstalledPlugins } from './profile/inventory.js';
export { RegistryService } from './registry/service.js';
export { TaskCoordinator } from './installer/coordinator.js';
//# sourceMappingURL=index.d.ts.map