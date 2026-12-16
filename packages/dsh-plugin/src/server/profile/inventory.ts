import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isNewerVersion } from '../../shared/semver.js';
import type { CatalogItem, InstalledPlugin } from '../../shared/types.js';
import { isProtectedBundle, SELF_PACKAGE_NAME } from '../security/target-policy.js';

export interface NativeBundleSummary {
  name?: string;
  packageName?: string;
  version?: string | null;
  spec?: string;
  removable?: boolean;
  system?: boolean;
  builtin?: boolean;
}

export interface PluginManagerInventoryLike {
  listBundles?: () => Promise<readonly NativeBundleSummary[]> | readonly NativeBundleSummary[];
}

function classifySourceKind(spec: string): InstalledPlugin['sourceKind'] {
  const s = spec.trim().toLowerCase();
  if (s.startsWith('link:') || s.startsWith('file:')) return 'link';
  if (s.startsWith('github:') || s.startsWith('git+') || s.includes('github.com')) return 'github';
  if (s.startsWith('http://') || s.startsWith('https://')) return 'other';
  return 'npm';
}

/**
 * Normalizes a GitHub dependency spec (e.g. `github:owner/repo#sha`, `https://github.com/owner/repo.git#path:/sub`)
 * into a lowercase match key (`owner/repo` or `owner/repo/subpath`) so GitHub-only plugins
 * match their catalog entries accurately after installation.
 */
export function extractGithubSpecKey(spec: string): { repoKey: string; fullKey: string } | null {
  const raw = spec.trim();
  const m =
    /^(?:github:|(?:git\+)?https?:\/\/github\.com\/|git@github\.com:)([^/\s#?]+)\/([^/\s#?]+?)(?:\.git)?(?:#(.*))?$/i.exec(
      raw,
    );
  if (!m) return null;
  const owner = m[1]!.toLowerCase();
  const repo = m[2]!.toLowerCase();
  const repoKey = `${owner}/${repo}`;
  const frag = m[3] ?? '';
  const pathMatch = /(?:^|&)path:\/?([^&]+)/i.exec(frag);
  const sub = pathMatch?.[1]?.replace(/^\/+|\/+$/g, '').toLowerCase();
  return {
    repoKey,
    fullKey: sub ? `${repoKey}/${sub}` : repoKey,
  };
}

function readInstalledNodeModulesMeta(
  profileDir: string,
  pkgName: string,
): { version: string | null; titleZh: string | null; titleEn: string | null; descZh: string | null; descEn: string | null } {
  const pkgRoot = join(profileDir, 'node_modules', ...pkgName.split('/'));
  let version: string | null = null;
  let titleZh: string | null = null;
  let titleEn: string | null = null;
  let descZh: string | null = null;
  let descEn: string | null = null;
  try {
    const pkgPath = join(pkgRoot, 'package.json');
    if (existsSync(pkgPath)) {
      const data = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: unknown; description?: unknown };
      if (typeof data.version === 'string') version = data.version;
      if (typeof data.description === 'string') descEn = data.description;
    }
    const readLocaleMeta = (fname: string) => {
      const p = join(pkgRoot, 'locale', fname);
      if (!existsSync(p)) return null;
      const d = JSON.parse(readFileSync(p, 'utf8')) as { meta?: { title?: unknown; description?: unknown } };
      return {
        title: typeof d.meta?.title === 'string' ? d.meta.title.trim() : null,
        description: typeof d.meta?.description === 'string' ? d.meta.description.trim() : null,
      };
    };
    const zh = readLocaleMeta('zh.json');
    const en = readLocaleMeta('en.json');
    if (zh?.title) titleZh = zh.title;
    if (zh?.description) descZh = zh.description;
    if (en?.title) titleEn = en.title;
    if (en?.description) descEn = en.description;
  } catch {
    // ignore
  }
  return { version, titleZh, titleEn, descZh, descEn };
}

function readProfileDependencies(profileDir: string): Record<string, string> {
  try {
    const manifestPath = join(profileDir, 'package.json');
    if (!existsSync(manifestPath)) return {};
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      dependencies?: Record<string, unknown>;
    };
    const deps: Record<string, string> = {};
    for (const [name, spec] of Object.entries(manifest.dependencies ?? {})) {
      if (typeof spec === 'string') deps[name] = spec;
    }
    return deps;
  } catch {
    return {};
  }
}

/**
 * Reads installed community plugins in the active DSH profile,
 * merging native `pluginManager.listBundles()` metadata (when available)
 * with `<profileDir>/package.json`, and enriches update status from catalog.
 */
export async function readInstalledPlugins(params: {
  profileDir: string;
  catalog: readonly CatalogItem[];
  pluginManager?: PluginManagerInventoryLike;
}): Promise<InstalledPlugin[]> {
  const deps = readProfileDependencies(params.profileDir);
  const nativeMeta = new Map<string, NativeBundleSummary>();

  if (typeof params.pluginManager?.listBundles === 'function') {
    try {
      const bundles = await params.pluginManager.listBundles();
      for (const b of bundles ?? []) {
        const key = (b.packageName ?? b.name ?? '').trim();
        if (key) nativeMeta.set(key.toLowerCase(), b);
      }
    } catch {
      // Fall back silently to package.json manifest
    }
  }

  const catalogByNpm = new Map<string, CatalogItem>();
  const catalogBySlug = new Map<string, CatalogItem>();
  const catalogByRepo = new Map<string, CatalogItem>();
  for (const item of params.catalog) {
    if (item.npmName) catalogByNpm.set(item.npmName.toLowerCase(), item);
    catalogBySlug.set(item.slug.toLowerCase(), item);
    if (item.owner && item.repo) {
      const repoKey = `${item.owner}/${item.repo}`.toLowerCase();
      if (!catalogByRepo.has(repoKey)) catalogByRepo.set(repoKey, item);
    }
  }

  const result: InstalledPlugin[] = [];

  for (const [name, spec] of Object.entries(deps)) {
    if (isProtectedBundle(name)) continue;
    const native = nativeMeta.get(name.toLowerCase());
    if (native?.system || native?.builtin) continue;

    const localMeta = readInstalledNodeModulesMeta(params.profileDir, name);
    const installedVersion =
      (typeof native?.version === 'string' && native.version) || localMeta.version;

    const ghKey = extractGithubSpecKey(spec);
    const cat =
      catalogByNpm.get(name.toLowerCase()) ??
      (ghKey ? catalogBySlug.get(ghKey.fullKey) ?? catalogByRepo.get(ghKey.repoKey) : undefined);
    const sourceKind = classifySourceKind(spec);
    const latestVersion = cat?.latestVersion ?? null;
    const updateAvailable =
      sourceKind === 'npm' && isNewerVersion(installedVersion, latestVersion);
    const isSelfPkg = name === SELF_PACKAGE_NAME || name === 'dsh-plugin-store';

    result.push({
      name,
      spec,
      installedVersion,
      sourceKind,
      removable: native?.removable !== false && !isProtectedBundle(name),
      isSelf: isSelfPkg,
      catalogSlug: cat?.slug ?? null,
      displayName: localMeta.titleZh ?? localMeta.titleEn ?? cat?.displayName ?? name,
      latestVersion,
      updateAvailable,
      tldrZh: cat?.tldrZh ?? localMeta.descZh ?? null,
      tldrEn: cat?.tldrEn ?? localMeta.descEn ?? null,
      tldrJa: cat?.tldrJa ?? null,
    });
  }

  result.sort((a, b) => {
    if (a.updateAvailable !== b.updateAvailable) return a.updateAvailable ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return result;
}
