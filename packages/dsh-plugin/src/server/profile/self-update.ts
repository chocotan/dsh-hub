import { isNewerVersion, parseSemver } from '../../shared/semver.js';
import type { SelfUpdateStatus } from '../../shared/types.js';

export const OFFICIAL_STORE_TGZ_URL =
  'https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz';
export const OFFICIAL_STORE_RELEASE_URL =
  'https://github.com/chocotan/dsh-hub/releases/tag/dsh-plugin-latest';
const OFFICIAL_GITHUB_PKG_URL =
  'https://raw.githubusercontent.com/chocotan/dsh-hub/main/packages/dsh-plugin/package.json';
const OFFICIAL_NPM_LATEST_URL = 'https://registry.npmjs.org/dsh-store-plugin/latest';

const CACHE_TTL_MS = 30 * 60 * 1000;

interface CachedCheck {
  fetchedAt: number;
  status: SelfUpdateStatus;
}

let cached: CachedCheck | null = null;

async function fetchJsonSafe(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs = 6_000,
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetchFn(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'dsh-store-plugin-updater/1.0',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function validOfficialSpec(rawTgz: unknown, npmVer: string | null): string {
  if (
    typeof rawTgz === 'string' &&
    rawTgz.startsWith('https://github.com/chocotan/dsh-hub/releases/download/') &&
    rawTgz.endsWith('.tgz')
  ) {
    return rawTgz;
  }
  if (npmVer && parseSemver(npmVer)) {
    return `dsh-store-plugin@${npmVer}`;
  }
  return OFFICIAL_STORE_TGZ_URL;
}

/**
 * Checks whether a newer version of `dsh-store-plugin` is available.
 * Zero GitHub API rate limit: checks static `/data/plugin-latest.json` first,
 * then falls back to npm (`dsh-store-plugin/latest`) and raw GitHub `package.json`.
 */
export async function checkSelfUpdate(params: {
  currentVersion: string;
  registryUrl?: string;
  force?: boolean;
  fetchFn?: typeof fetch;
}): Promise<SelfUpdateStatus> {
  const { currentVersion, registryUrl, force = false, fetchFn = fetch } = params;
  const now = Date.now();
  if (!force && cached && now - cached.fetchedAt < CACHE_TTL_MS && cached.status.currentVersion === currentVersion) {
    return cached.status;
  }

  const baseReg = (registryUrl || 'https://deepseek.guide').replace(/\/+$/, '');

  // 1. Static manifest on registry (deepseek.guide/data/plugin-latest.json)
  const regManifest = await fetchJsonSafe(`${baseReg}/data/plugin-latest.json`, fetchFn);
  const regVer = typeof regManifest?.version === 'string' ? regManifest.version.trim() : null;
  if (regVer && parseSemver(regVer)) {
    const status: SelfUpdateStatus = {
      currentVersion,
      latestVersion: regVer,
      updateAvailable: isNewerVersion(currentVersion, regVer),
      source: 'registry',
      installSpec: validOfficialSpec(regManifest?.tgzUrl, null),
      releaseUrl: OFFICIAL_STORE_RELEASE_URL,
      notesZh: typeof regManifest?.notesZh === 'string' ? regManifest.notesZh : null,
      notesEn: typeof regManifest?.notesEn === 'string' ? regManifest.notesEn : null,
      checkedAt: Math.floor(now / 1000),
      error: null,
    };
    cached = { fetchedAt: now, status };
    return status;
  }

  // 2. Fallback: npm registry (if published)
  const npmManifest = await fetchJsonSafe(OFFICIAL_NPM_LATEST_URL, fetchFn);
  const npmVer = typeof npmManifest?.version === 'string' ? npmManifest.version.trim() : null;
  if (npmVer && parseSemver(npmVer)) {
    const status: SelfUpdateStatus = {
      currentVersion,
      latestVersion: npmVer,
      updateAvailable: isNewerVersion(currentVersion, npmVer),
      source: 'npm',
      installSpec: `dsh-store-plugin@${npmVer}`,
      releaseUrl: 'https://www.npmjs.com/package/dsh-store-plugin',
      notesZh: null,
      notesEn: null,
      checkedAt: Math.floor(now / 1000),
      error: null,
    };
    cached = { fetchedAt: now, status };
    return status;
  }

  // 3. Fallback: raw GitHub packages/dsh-plugin/package.json
  const ghPkg = await fetchJsonSafe(OFFICIAL_GITHUB_PKG_URL, fetchFn);
  const ghVer = typeof ghPkg?.version === 'string' ? ghPkg.version.trim() : null;
  if (ghVer && parseSemver(ghVer)) {
    const status: SelfUpdateStatus = {
      currentVersion,
      latestVersion: ghVer,
      updateAvailable: isNewerVersion(currentVersion, ghVer),
      source: 'github',
      installSpec: OFFICIAL_STORE_TGZ_URL,
      releaseUrl: OFFICIAL_STORE_RELEASE_URL,
      notesZh: null,
      notesEn: null,
      checkedAt: Math.floor(now / 1000),
      error: null,
    };
    cached = { fetchedAt: now, status };
    return status;
  }

  return {
    currentVersion,
    latestVersion: null,
    updateAvailable: false,
    source: 'none',
    installSpec: OFFICIAL_STORE_TGZ_URL,
    releaseUrl: OFFICIAL_STORE_RELEASE_URL,
    notesZh: null,
    notesEn: null,
    checkedAt: Math.floor(now / 1000),
    error: 'Unable to reach update server',
  };
}

export function resetSelfUpdateCache(): void {
  cached = null;
}
