import type { DownloadRegion, TaskState } from '../../shared/types.js';
import type { InstallerStrategy } from './strategy.js';
export declare class TaskCoordinator {
    #private;
    constructor(getStrategy: () => InstallerStrategy);
    getMode(): 'native-plugin-manager' | 'cli';
    isBusy(): boolean;
    getSnapshot(): TaskState;
    private pushLog;
    private beginTask;
    startInstall(spec: string, region: DownloadRegion): TaskState | null;
    startUpgrade(packageName: string, targetVersion: string, region: DownloadRegion): TaskState | null;
    startUpgradeAll(targets: ReadonlyArray<{
        packageName: string;
        targetVersion: string;
    }>, region: DownloadRegion): TaskState | null;
    startUninstall(packageName: string): TaskState | null;
    cancelActive(): Promise<boolean>;
}
//# sourceMappingURL=coordinator.d.ts.map