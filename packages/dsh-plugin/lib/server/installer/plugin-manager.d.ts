import type { DownloadRegion } from '../../shared/types.js';
import type { InstallerCallbacks, InstallerOutcome, InstallerStrategy } from './strategy.js';
export interface NativeManagementError {
    code?: string;
    diagnostic?: string;
    message?: string;
    incompatible?: Array<{
        name?: string;
        version?: string;
        required?: string;
    }>;
}
export interface NativeInstallResult {
    application?: 'applied' | 'restart-required' | 'failed' | 'cancelled' | string;
    restartReason?: string | null;
    changed?: boolean;
    bundle?: string;
    version?: string;
    failedAt?: string;
    error?: NativeManagementError;
    packageResult?: {
        exitCode?: number | null;
        timedOut?: boolean;
        output?: string;
        kind?: string;
    };
    pendingBuilds?: Array<string | {
        name?: string;
    }>;
}
export interface NativePluginManagerLike {
    installBundle?: (spec: string, options?: {
        requestId?: string;
        registry?: string;
        approvedBuilds?: string[];
    }) => Promise<NativeInstallResult | void>;
    updateBundle?: (name: string, version?: string, options?: {
        requestId?: string;
        registry?: string;
    }) => Promise<NativeInstallResult | void>;
    removeBundle?: (name: string) => Promise<NativeInstallResult | void>;
    cancelInstall?: (requestId: string) => Promise<void> | void;
}
export interface HostEventBusLike {
    on?: (event: string, listener: (...args: unknown[]) => void) => () => void;
}
/**
 * Strategy A: Delegates plugin install/upgrade/uninstall directly to DeepSeek Harness's
 * native `ctx.pluginManager` service (DSH 0.2.2+).
 *
 * Advantages:
 * - Keeps DSH's in-memory bundle state & `plugin-manager/changed` events synchronized.
 * - Surfaces exact `application: 'applied' | 'restart-required'` + `restartReason`.
 * - Streams real `plugin-manager/install-log` events to the store UI.
 */
export declare class NativePluginManagerStrategy implements InstallerStrategy {
    #private;
    readonly mode: 'native-plugin-manager';
    constructor(getManager: () => NativePluginManagerLike | undefined, events?: HostEventBusLike);
    private subscribeLogs;
    install(spec: string, opts: {
        requestId: string;
        region: DownloadRegion;
    }, callbacks: InstallerCallbacks): Promise<InstallerOutcome>;
    upgrade(packageName: string, targetVersion: string, opts: {
        requestId: string;
        region: DownloadRegion;
    }, callbacks: InstallerCallbacks): Promise<InstallerOutcome>;
    uninstall(packageName: string, opts: {
        requestId: string;
    }, callbacks: InstallerCallbacks): Promise<InstallerOutcome>;
    cancel(requestId: string): Promise<void>;
}
//# sourceMappingURL=plugin-manager.d.ts.map