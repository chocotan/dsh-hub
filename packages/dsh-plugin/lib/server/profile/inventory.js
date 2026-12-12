import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isNewerVersion } from '../../shared/semver.js';
import { isProtectedBundle, SELF_PACKAGE_NAME } from '../security/target-policy.js';
function classifySourceKind(spec) {
    const s = spec.trim().toLowerCase();
    if (s.startsWith('link:') || s.startsWith('file:'))
        return 'link';
    if (s.startsWith('github:') || s.startsWith('git+') || s.includes('github.com'))
        return 'github';
    if (s.startsWith('http://') || s.startsWith('https://'))
        return 'other';
    return 'npm';
}
function readInstalledNodeModulesVersion(profileDir, pkgName) {
    try {
        const pkgPath = join(profileDir, 'node_modules', ...pkgName.split('/'), 'package.json');
        if (!existsSync(pkgPath))
            return null;
        const data = JSON.parse(readFileSync(pkgPath, 'utf8'));
        return typeof data.version === 'string' ? data.version : null;
    }
    catch {
        return null;
    }
}
function readProfileDependencies(profileDir) {
    try {
        const manifestPath = join(profileDir, 'package.json');
        if (!existsSync(manifestPath))
            return {};
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        const deps = {};
        for (const [name, spec] of Object.entries(manifest.dependencies ?? {})) {
            if (typeof spec === 'string')
                deps[name] = spec;
        }
        return deps;
    }
    catch {
        return {};
    }
}
/**
 * Reads installed community plugins in the active DSH profile,
 * merging native `pluginManager.listBundles()` metadata (when available)
 * with `<profileDir>/package.json`, and enriches update status from catalog.
 */
export async function readInstalledPlugins(params) {
    const deps = readProfileDependencies(params.profileDir);
    const nativeMeta = new Map();
    if (typeof params.pluginManager?.listBundles === 'function') {
        try {
            const bundles = await params.pluginManager.listBundles();
            for (const b of bundles ?? []) {
                const key = (b.packageName ?? b.name ?? '').trim();
                if (key)
                    nativeMeta.set(key.toLowerCase(), b);
            }
        }
        catch {
            // Fall back silently to package.json manifest
        }
    }
    const catalogByNpm = new Map();
    for (const item of params.catalog) {
        if (item.npmName)
            catalogByNpm.set(item.npmName.toLowerCase(), item);
    }
    const result = [];
    for (const [name, spec] of Object.entries(deps)) {
        if (isProtectedBundle(name))
            continue;
        const native = nativeMeta.get(name.toLowerCase());
        if (native?.system || native?.builtin)
            continue;
        const installedVersion = (typeof native?.version === 'string' && native.version) ||
            readInstalledNodeModulesVersion(params.profileDir, name);
        const cat = catalogByNpm.get(name.toLowerCase());
        const sourceKind = classifySourceKind(spec);
        const latestVersion = cat?.latestVersion ?? null;
        const updateAvailable = sourceKind === 'npm' && isNewerVersion(installedVersion, latestVersion);
        result.push({
            name,
            spec,
            installedVersion,
            sourceKind,
            removable: native?.removable !== false && !isProtectedBundle(name),
            isSelf: name === SELF_PACKAGE_NAME,
            catalogSlug: cat?.slug ?? null,
            displayName: cat?.displayName ?? name,
            latestVersion,
            updateAvailable,
            tldrZh: cat?.tldrZh ?? null,
            tldrEn: cat?.tldrEn ?? null,
            tldrJa: cat?.tldrJa ?? null,
        });
    }
    result.sort((a, b) => {
        if (a.updateAvailable !== b.updateAvailable)
            return a.updateAvailable ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
    return result;
}
//# sourceMappingURL=inventory.js.map