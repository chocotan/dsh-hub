export type UiLang = 'en' | 'zh' | 'ja';
export type DownloadRegion = 'global' | 'china';
export type CatalogSort = 'popular' | 'downloads' | 'new' | 'name';
export interface CatalogItem {
    id: string;
    slug: string;
    displayName: string;
    owner: string | null;
    repo: string | null;
    npmName: string | null;
    repoUrl: string | null;
    latestVersion: string | null;
    latestPublishedAt: number | null;
    stars: number;
    weeklyDownloads: number;
    category: string;
    tags: string[];
    tldrZh: string | null;
    tldrEn: string | null;
    tldrJa: string | null;
    description: string | null;
    harnessCompat: string | null;
    cliCommand: string;
    hasOverview: boolean;
    sourceId: string;
    installedVersion?: string | null;
    installedSpec?: string | null;
    updateAvailable?: boolean;
    favorited?: boolean;
}
export interface CategorySummary {
    category: string;
    count: number;
}
export interface CatalogResponse {
    items: CatalogItem[];
    total: number;
    page: number;
    limit: number;
    categories: CategorySummary[];
    registryUrl: string;
    stale: boolean;
    warning?: string;
}
export interface PluginVersionInfo {
    version: string;
    isPrerelease: boolean;
    publishedAt: number | null;
    runtime: string;
    harnessCompat: string | null;
    packageVerified: boolean;
}
export interface PluginCapabilityInfo {
    toolName: string;
    descZh: string;
    descEn: string;
}
export interface PluginConfigItem {
    key: string;
    required: boolean;
    defaultValue: string | null;
    description: string;
}
export interface PermissionAudit {
    riskLevel: 'low' | 'medium' | 'high';
    readsFiles: boolean;
    networkAccess: boolean;
    runsCommands: boolean;
    hasBuildScripts: boolean;
    notes: string[];
}
export interface AiMatchResult {
    item: CatalogItem;
    reason: string;
}
export interface AiSearchResponse {
    mode: 'host-llm' | 'local-fallback';
    modelUsed: string | null;
    notice?: string;
    items: AiMatchResult[];
}
export interface BackupValidationResult {
    valid: boolean;
    errors: string[];
    favoritesCount: number;
    pluginsTotal: number;
    alreadyInstalled: string[];
    missingInstallable: Array<{
        name: string;
        installId: string;
        displayName: string;
    }>;
    missingUnavailable: string[];
}
export interface PluginDetail {
    slug: string;
    displayName: string;
    owner: string | null;
    repo: string | null;
    npmName: string | null;
    repoUrl: string | null;
    homepageUrl: string | null;
    license: string | null;
    stars: number;
    weeklyDownloads: number;
    latestVersion: string | null;
    latestPublishedAt: number | null;
    harnessCompat: string | null;
    category: string;
    tags: string[];
    tldrZh: string | null;
    tldrEn: string | null;
    tldrJa: string | null;
    overviewZh: string | null;
    overviewEn: string | null;
    overviewJa: string | null;
    capabilities: PluginCapabilityInfo[];
    configSchema: PluginConfigItem[];
    versions: PluginVersionInfo[];
    readmes: {
        en: string | null;
        'zh-CN': string | null;
        ja: string | null;
    };
    npmInstallCmd: string | null;
    githubInstallCmd: string | null;
    permissions?: PermissionAudit;
    installedVersion?: string | null;
    updateAvailable?: boolean;
    favorited?: boolean;
}
export interface InstalledPlugin {
    name: string;
    spec: string;
    installedVersion: string | null;
    sourceKind: 'npm' | 'github' | 'link' | 'other';
    removable: boolean;
    isSelf: boolean;
    catalogSlug: string | null;
    displayName: string;
    latestVersion: string | null;
    updateAvailable: boolean;
    tldrZh: string | null;
    tldrEn: string | null;
    tldrJa: string | null;
}
export type TaskKind = 'install' | 'upgrade' | 'uninstall' | 'upgrade-all';
export type TaskStatus = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export interface TaskState {
    id: string | null;
    kind: TaskKind | null;
    target: string | null;
    status: TaskStatus;
    phase: string;
    startedAt: number | null;
    finishedAt: number | null;
    exitCode: number | null;
    application: 'applied' | 'restart-required' | null;
    restartReason: string | null;
    error: string | null;
    logs: string[];
}
export interface ExtraCatalogConfig {
    id: string;
    label: string;
    url: string;
    enabled: boolean;
}
export interface StoreConfig {
    registryUrl: string;
    region: DownloadRegion;
    extraCatalogs: ExtraCatalogConfig[];
}
export interface UserState {
    favorites: string[];
}
export interface SelfUpdateStatus {
    currentVersion: string;
    latestVersion: string | null;
    updateAvailable: boolean;
    source: 'registry' | 'npm' | 'github' | 'none';
    installSpec: string;
    releaseUrl: string;
    notesZh: string | null;
    notesEn: string | null;
    checkedAt: number;
    error?: string | null;
}
export interface StoreHealth {
    pluginName: string;
    pluginVersion: string;
    profileName: string;
    profileDir: string;
    installerMode: 'native-plugin-manager' | 'cli';
    registryUrl: string;
    region: DownloadRegion;
    installedCount: number;
    updatableCount: number;
    restartAvailable?: boolean;
    restartBlockedReason?: string | null;
    aiAvailable?: boolean;
    aiModelLabel?: string | null;
}
export interface BackupManifest {
    format: 1;
    exportedAt: string;
    profileName: string;
    plugins: Array<{
        name: string;
        version: string | null;
        spec: string;
    }>;
    favorites: string[];
}
//# sourceMappingURL=types.d.ts.map