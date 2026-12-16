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
/**
 * Normalizes a GitHub dependency spec (e.g. `github:owner/repo#sha`, `https://github.com/owner/repo.git#path:/sub`)
 * into a lowercase match key (`owner/repo` or `owner/repo/subpath`) so GitHub-only plugins
 * match their catalog entries accurately after installation.
 */
export function extractGithubSpecKey(spec) {
    const raw = spec.trim();
    const m = /^(?:github:|(?:git\+)?https?:\/\/github\.com\/|git@github\.com:)([^/\s#?]+)\/([^/\s#?]+?)(?:\.git)?(?:#(.*))?$/i.exec(raw);
    if (!m)
        return null;
    const owner = m[1].toLowerCase();
    const repo = m[2].toLowerCase();
    const repoKey = `${owner}/${repo}`;
    const frag = m[3] ?? '';
    const pathMatch = /(?:^|&)path:\/?([^&]+)/i.exec(frag);
    const sub = pathMatch?.[1]?.replace(/^\/+|\/+$/g, '').toLowerCase();
    return {
        repoKey,
        fullKey: sub ? `${repoKey}/${sub}` : repoKey,
    };
}
function readInstalledNodeModulesMeta(profileDir, pkgName) {
    const pkgRoot = join(profileDir, 'node_modules', ...pkgName.split('/'));
    let version = null;
    let titleZh = null;
    let titleEn = null;
    let descZh = null;
    let descEn = null;
    try {
        const pkgPath = join(pkgRoot, 'package.json');
        if (existsSync(pkgPath)) {
            const data = JSON.parse(readFileSync(pkgPath, 'utf8'));
            if (typeof data.version === 'string')
                version = data.version;
            if (typeof data.description === 'string')
                descEn = data.description;
        }
        const readLocaleMeta = (fname) => {
            const p = join(pkgRoot, 'locale', fname);
            if (!existsSync(p))
                return null;
            const d = JSON.parse(readFileSync(p, 'utf8'));
            return {
                title: typeof d.meta?.title === 'string' ? d.meta.title.trim() : null,
                description: typeof d.meta?.description === 'string' ? d.meta.description.trim() : null,
            };
        };
        const zh = readLocaleMeta('zh.json');
        const en = readLocaleMeta('en.json');
        if (zh?.title)
            titleZh = zh.title;
        if (zh?.description)
            descZh = zh.description;
        if (en?.title)
            titleEn = en.title;
        if (en?.description)
            descEn = en.description;
    }
    catch {
        // ignore
    }
    return { version, titleZh, titleEn, descZh, descEn };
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
    const catalogBySlug = new Map();
    const catalogByRepo = new Map();
    for (const item of params.catalog) {
        if (item.npmName)
            catalogByNpm.set(item.npmName.toLowerCase(), item);
        catalogBySlug.set(item.slug.toLowerCase(), item);
        if (item.owner && item.repo) {
            const repoKey = `${item.owner}/${item.repo}`.toLowerCase();
            if (!catalogByRepo.has(repoKey))
                catalogByRepo.set(repoKey, item);
        }
    }
    const result = [];
    for (const [name, spec] of Object.entries(deps)) {
        if (isProtectedBundle(name))
            continue;
        const native = nativeMeta.get(name.toLowerCase());
        if (native?.system || native?.builtin)
            continue;
        const localMeta = readInstalledNodeModulesMeta(params.profileDir, name);
        const installedVersion = (typeof native?.version === 'string' && native.version) || localMeta.version;
        const ghKey = extractGithubSpecKey(spec);
        const cat = catalogByNpm.get(name.toLowerCase()) ??
            (ghKey ? catalogBySlug.get(ghKey.fullKey) ?? catalogByRepo.get(ghKey.repoKey) : undefined);
        const sourceKind = classifySourceKind(spec);
        const latestVersion = cat?.latestVersion ?? null;
        const updateAvailable = sourceKind === 'npm' && isNewerVersion(installedVersion, latestVersion);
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
        if (a.updateAvailable !== b.updateAvailable)
            return a.updateAvailable ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
    return result;
}
//# sourceMappingURL=inventory.js.map