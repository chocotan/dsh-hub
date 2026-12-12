import type { DownloadRegion } from '../../shared/types.js';
import type { ResolvedProfile } from '../profile/profile-resolver.js';
import type { InstallerCallbacks, InstallerOutcome, InstallerStrategy } from './strategy.js';
/**
 * Strategy B: Spawns `dsh plugin --profile <name> add|remove <target>` when
 * native `ctx.pluginManager` is unavailable (e.g. DSH 0.1.x hosts).
 */
export declare class DshCliInstallerStrategy implements InstallerStrategy {
    #private;
    readonly mode: 'cli';
    constructor(getProfile: () => ResolvedProfile);
    private runCli;
    install(spec: string, opts: {
        requestId: string;
        region: DownloadRegion;
    }, callbacks: InstallerCallbacks): Promise<InstallerOutcome>;
    upgrade(packageName: string, targetVersion: string, opts: {
        requestId: string;
        region: DownloadRegion;
    }, callbacks: InstallerCallbacks): Promise<InstallerOutcome>;
    uninstall(packageName: string, _opts: {
        requestId: string;
    }, callbacks: InstallerCallbacks): Promise<InstallerOutcome>;
    cancel(): Promise<void>;
}
//# sourceMappingURL=dsh-cli.d.ts.map