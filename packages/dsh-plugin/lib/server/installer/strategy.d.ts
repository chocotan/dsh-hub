import type { DownloadRegion } from '../../shared/types.js';
export interface InstallerCallbacks {
    onPhase(phase: string): void;
    onLog(line: string): void;
}
export interface InstallerOutcome {
    ok: boolean;
    exitCode: number;
    cancelled?: boolean;
    application: 'applied' | 'restart-required' | null;
    restartReason: string | null;
    error?: string;
}
export interface InstallerStrategy {
    readonly mode: 'native-plugin-manager' | 'cli';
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
//# sourceMappingURL=strategy.d.ts.map