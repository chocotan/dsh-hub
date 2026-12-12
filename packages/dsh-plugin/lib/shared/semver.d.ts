/**
 * Minimal zero-dependency SemVer comparator for plugin update detection.
 */
interface ParsedSemver {
    major: number;
    minor: number;
    patch: number;
    prerelease: string[];
}
export declare function parseSemver(raw: string | null | undefined): ParsedSemver | null;
export declare function compareSemver(aRaw: string, bRaw: string): number;
export declare function isNewerVersion(installed: string | null | undefined, latest: string | null | undefined): boolean;
export {};
//# sourceMappingURL=semver.d.ts.map