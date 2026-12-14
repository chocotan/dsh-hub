import type { BackupManifest, BackupValidationResult, CatalogItem, InstalledPlugin } from '../../shared/types.js';
import { type UrlPolicyOptions } from '../security/url-policy.js';
/**
 * Validates a backup manifest before restore, comparing against currently installed plugins
 * and the loaded catalog so users get an exact preview before applying changes.
 */
export declare function validateBackupManifest(params: {
    raw: unknown;
    installed: readonly InstalledPlugin[];
    catalog: readonly CatalogItem[];
}): BackupValidationResult;
export declare function syncBackupWebDav(params: {
    action: 'push' | 'pull';
    url: string;
    username?: string;
    password?: string;
    backup?: BackupManifest;
    policy: UrlPolicyOptions;
}): Promise<{
    ok: true;
    backup?: BackupManifest;
} | {
    ok: false;
    status: number;
    error: string;
}>;
export declare function syncBackupGist(params: {
    action: 'push' | 'pull';
    token: string;
    gistId?: string;
    backup?: BackupManifest;
}): Promise<{
    ok: true;
    gistId?: string;
    backup?: BackupManifest;
} | {
    ok: false;
    status: number;
    error: string;
}>;
//# sourceMappingURL=backup-sync.d.ts.map