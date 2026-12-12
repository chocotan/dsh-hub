export interface ProfileContextLike {
    readonly name?: string;
    readonly dir?: string;
    readonly home?: string;
}
export interface DesktopProfilesLike {
    readonly current?: {
        readonly name?: string;
        readonly dir?: string;
    };
}
export interface ResolvedProfile {
    name: string;
    dir: string;
    dshHome: string;
}
export declare function isValidProfileName(profile: string): boolean;
export declare function resolveDshHome(profileContext?: ProfileContextLike): string;
/**
 * Resolves the active DSH profile directory & DSH_HOME deterministically:
 * 1. Host `profileContext` service (launcher-owned name + dir + home)
 * 2. Host `desktopProfiles.current`
 * 3. CLI `--profile <name>` argument
 * 4. Explicit Cordis `config.profile`
 * 5. Fallback `'web'`
 */
export declare function resolveActiveProfile(params: {
    profileContext?: ProfileContextLike;
    desktopProfiles?: DesktopProfilesLike;
    configProfile?: string;
    argv?: readonly string[];
}): ResolvedProfile;
//# sourceMappingURL=profile-resolver.d.ts.map