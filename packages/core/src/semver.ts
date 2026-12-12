const MAJOR_MAX = 999_999;
const MINOR_MAX = 99_999;
const PATCH_MAX = 99_999;

const MAJOR_WEIGHT = 1_000_000_000_000;
const MINOR_WEIGHT = 10_000_000;
const PATCH_WEIGHT = 100;

export interface ParsedVersion {
  normalized: string;
  semverNum: number;
  isPrerelease: boolean;
}

const SEMVER_RE =
  /^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/;

/**
 * Strips leading v/V prefix and whitespace.
 */
export function normalizeVersion(raw: string): string {
  const trimmed = raw.trim();
  const stripped = trimmed.replace(/^[vV](?=\d)/, '');
  return stripped || '0.0.0';
}

export function isPrereleaseVersion(version: string): boolean {
  const normalized = normalizeVersion(version);
  if (/^0\.0\.0-sha\./i.test(normalized)) return true;
  const match = SEMVER_RE.exec(normalized);
  if (!match) return true;
  return Boolean(match[4]);
}

/**
 * Encodes SemVer & CalVer versions into a 64-bit SQLite-safe integer weight per SPEC.md §3.2.
 * Guaranteed: stable > prerelease of same major.minor.patch; CalVer (e.g. 2026.4.15) never overflows.
 */
export function parseVersion(raw: string): ParsedVersion {
  const normalized = normalizeVersion(raw);
  if (/^0\.0\.0-sha\./i.test(normalized)) {
    return { normalized, semverNum: 0, isPrerelease: true };
  }

  const match = SEMVER_RE.exec(normalized);
  if (!match) {
    return { normalized, semverNum: 0, isPrerelease: true };
  }

  const major = Math.min(Number.parseInt(match[1] ?? '0', 10), MAJOR_MAX);
  const minor = Math.min(Number.parseInt(match[2] ?? '0', 10), MINOR_MAX);
  const patch = Math.min(Number.parseInt(match[3] ?? '0', 10), PATCH_MAX);
  const isPrerelease = Boolean(match[4]);

  const semverNum =
    major * MAJOR_WEIGHT +
    minor * MINOR_WEIGHT +
    patch * PATCH_WEIGHT +
    (isPrerelease ? 0 : 1);

  return { normalized, semverNum, isPrerelease };
}

export function encodeSemverNum(raw: string): number {
  return parseVersion(raw).semverNum;
}

export interface VersionSortable {
  version: string;
  semverNum: number;
  isPrerelease: boolean;
  publishedAt: number;
}

export function compareVersionsDesc(a: VersionSortable, b: VersionSortable): number {
  if (a.semverNum !== b.semverNum) return b.semverNum - a.semverNum;
  if (a.publishedAt !== b.publishedAt) return b.publishedAt - a.publishedAt;
  return b.version.localeCompare(a.version);
}

/**
 * Picks latest stable version; falls back to latest prerelease if no stable version exists.
 */
export function pickLatestVersion<T extends VersionSortable>(versions: readonly T[]): T | null {
  if (versions.length === 0) return null;
  const stable = versions.filter((v) => !v.isPrerelease).sort(compareVersionsDesc);
  if (stable.length > 0) return stable[0] ?? null;
  const sorted = [...versions].sort(compareVersionsDesc);
  return sorted[0] ?? null;
}
