import type { CatalogItem, InstalledPlugin } from '../../shared/types.js';
import { isNewerVersion, parseSemver } from '../../shared/semver.js';

export const SELF_PACKAGE_NAME = 'dsh-store-plugin';

const NPM_PACKAGE_RE = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const SLUG_SEGMENT_RE = /^[@a-zA-Z0-9._-]+$/;

const PROTECTED_BUNDLES = new Set([
  '@deepseek-ai/dsh-base',
  '@deepseek-ai/dsh-web-app',
  '@deepseek-ai/dsh-headless',
  '@deepseek-ai/dsh',
]);

export function isValidNpmPackageName(name: string): boolean {
  if (!name || name.length > 214 || name.startsWith('-')) return false;
  return NPM_PACKAGE_RE.test(name);
}

export function isProtectedBundle(name: string): boolean {
  return PROTECTED_BUNDLES.has(name) || name.startsWith('@deepseek-ai/dsh-');
}

/**
 * Validates and normalizes a `/dsh-store/plugin/<slug>` path suffix.
 * Rejects path traversal (`.`, `..`), percent-encoding tricks, query/fragment chars,
 * and overly deep paths.
 */
export function validatePluginSlugPath(rawSuffix: string): { ok: true; slug: string; encodedPath: string } | { ok: false; error: string } {
  const trimmed = rawSuffix.replace(/^\/+|\/+$/g, '');
  if (!trimmed || trimmed.length > 256) {
    return { ok: false, error: 'Invalid plugin slug' };
  }
  if (trimmed.includes('?') || trimmed.includes('#') || trimmed.includes('\\')) {
    return { ok: false, error: 'Illegal characters in plugin slug' };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return { ok: false, error: 'Malformed percent-encoding in plugin slug' };
  }

  if (decoded.length > 256 || decoded.includes('?') || decoded.includes('#') || decoded.includes('\\')) {
    return { ok: false, error: 'Illegal characters in decoded plugin slug' };
  }

  const segments = decoded.split('/');
  if (segments.length < 1 || segments.length > 6) {
    return { ok: false, error: 'Plugin slug segment count out of bounds' };
  }

  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || !SLUG_SEGMENT_RE.test(seg)) {
      return { ok: false, error: `Invalid slug segment: ${seg}` };
    }
  }

  const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/');
  return { ok: true, slug: segments.join('/'), encodedPath };
}

export type TargetValidation =
  | { ok: true; packageName: string; installSpec: string; version: string | null }
  | { ok: false; status: number; error: string };

/**
 * Validates an install request strictly against the server's loaded catalog.
 * Supports both prebuilt npm packages (`pkg@version`) and catalog-verified
 * GitHub repositories (`github:owner/repo` and monorepo `#path:/subpath`).
 */
export function resolveInstallTarget(
  requestedId: string,
  catalog: readonly CatalogItem[],
): TargetValidation {
  const id = requestedId.trim();
  if (!id || id.length > 256 || id.startsWith('-')) {
    return { ok: false, status: 400, error: 'Invalid plugin identifier' };
  }

  const lower = id.toLowerCase();
  const entry = catalog.find(
    (item) =>
      item.slug.toLowerCase() === lower ||
      item.id.toLowerCase() === lower ||
      (item.npmName && item.npmName.toLowerCase() === lower),
  );

  if (!entry) {
    return {
      ok: false,
      status: 404,
      error: 'Plugin not found in loaded catalog. Refresh catalog before installing.',
    };
  }

  if (entry.npmName && isValidNpmPackageName(entry.npmName)) {
    if (isProtectedBundle(entry.npmName)) {
      return { ok: false, status: 403, error: 'Cannot install or overwrite a protected DSH system bundle' };
    }
    const version = entry.latestVersion && parseSemver(entry.latestVersion) ? entry.latestVersion : null;
    const installSpec = version ? `${entry.npmName}@${version}` : entry.npmName;
    return { ok: true, packageName: entry.npmName, installSpec, version };
  }

  // Catalog-verified GitHub repository (supports monorepo `#path:/subpath`)
  if (
    entry.owner &&
    entry.repo &&
    SLUG_SEGMENT_RE.test(entry.owner) &&
    SLUG_SEGMENT_RE.test(entry.repo) &&
    !entry.owner.startsWith('-') &&
    !entry.repo.startsWith('-')
  ) {
    const slugParts = entry.slug.split('/').filter(Boolean);
    let subpathParts =
      slugParts.length > 2 &&
      slugParts[0]?.toLowerCase() === entry.owner.toLowerCase() &&
      slugParts[1]?.toLowerCase() === entry.repo.toLowerCase()
        ? slugParts.slice(2)
        : [];
    if (subpathParts.length === 0 && entry.cliCommand) {
      const m = /#path:\/?([^"'\s]+)/i.exec(entry.cliCommand);
      if (m?.[1]) {
        subpathParts = m[1].replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
      }
    }
    if (subpathParts.some((seg) => seg === '.' || seg === '..' || !SLUG_SEGMENT_RE.test(seg))) {
      return { ok: false, status: 400, error: 'Invalid GitHub subpath in plugin catalog entry' };
    }
    const baseSpec = `github:${entry.owner}/${entry.repo}`;
    const installSpec = subpathParts.length > 0 ? `${baseSpec}#path:/${subpathParts.join('/')}` : baseSpec;
    return { ok: true, packageName: entry.displayName || entry.repo, installSpec, version: null };
  }

  return {
    ok: false,
    status: 422,
    error: 'This plugin does not declare a valid npm package or GitHub repository install source.',
  };
}

/**
 * Validates an upgrade request against both the active profile's installed manifest
 * and the loaded catalog (pins exact catalog version rather than blind @latest).
 */
export function resolveUpgradeTarget(
  packageName: string,
  installed: readonly InstalledPlugin[],
  catalog: readonly CatalogItem[],
  allowSelf = false,
): TargetValidation {
  const name = packageName.trim();
  if (!isValidNpmPackageName(name)) {
    return { ok: false, status: 400, error: 'Invalid npm package name' };
  }
  if (isProtectedBundle(name)) {
    return { ok: false, status: 403, error: 'Cannot upgrade a protected DSH system bundle' };
  }
  if (name === SELF_PACKAGE_NAME && !allowSelf) {
    return { ok: false, status: 403, error: 'Self-upgrade requires explicit allowSelf confirmation' };
  }

  const inst = installed.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (!inst) {
    return { ok: false, status: 404, error: `Plugin ${name} is not installed in this profile` };
  }
  if (inst.sourceKind !== 'npm') {
    return {
      ok: false,
      status: 422,
      error: `Cannot auto-upgrade non-npm plugin (${inst.sourceKind}: ${inst.spec})`,
    };
  }

  const cat = catalog.find((c) => c.npmName?.toLowerCase() === name.toLowerCase());
  if (!cat?.latestVersion || !parseSemver(cat.latestVersion)) {
    return {
      ok: false,
      status: 404,
      error: `No catalog target version available for ${name}`,
    };
  }
  if (inst.installedVersion && !isNewerVersion(inst.installedVersion, cat.latestVersion)) {
    return {
      ok: false,
      status: 409,
      error: `${name} is already at version ${inst.installedVersion} (catalog latest: ${cat.latestVersion})`,
    };
  }

  return {
    ok: true,
    packageName: inst.name,
    installSpec: `${inst.name}@${cat.latestVersion}`,
    version: cat.latestVersion,
  };
}

export function validateUninstallTarget(
  packageName: string,
  installed: readonly InstalledPlugin[],
  allowSelf = false,
): { ok: true; packageName: string } | { ok: false; status: number; error: string } {
  const name = packageName.trim();
  if (!isValidNpmPackageName(name)) {
    return { ok: false, status: 400, error: 'Invalid package name' };
  }
  if (isProtectedBundle(name)) {
    return { ok: false, status: 403, error: 'Protected DSH system bundle cannot be removed' };
  }
  if (name === SELF_PACKAGE_NAME && !allowSelf) {
    return { ok: false, status: 403, error: 'Removing dsh-store-plugin itself requires allowSelf: true' };
  }

  const inst = installed.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (!inst) {
    return { ok: false, status: 404, error: `Plugin ${name} is not installed in this profile` };
  }
  if (!inst.removable) {
    return { ok: false, status: 403, error: `Plugin ${name} is marked non-removable by DSH host` };
  }

  return { ok: true, packageName: inst.name };
}
