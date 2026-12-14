const USER_AGENT = 'dsh-plugin-store/1.0.0';
async function fetchTextBounded(url, maxBytes = 250_000, timeoutMs = 6_000) {
    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': USER_AGENT },
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok)
            return null;
        const text = await res.text();
        if (!text.trim() || text.trimStart().startsWith('<!DOCTYPE html'))
            return null;
        return text.slice(0, maxBytes);
    }
    catch {
        return null;
    }
}
async function fetchJsonBounded(url, timeoutMs = 6_000) {
    try {
        const res = await fetch(url, {
            headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok)
            return null;
        const data = (await res.json());
        return data && typeof data === 'object' ? data : null;
    }
    catch {
        return null;
    }
}
function encodeNpmPackage(pkg) {
    const clean = pkg.trim();
    return clean.startsWith('@') ? `@${encodeURIComponent(clean.slice(1))}` : encodeURIComponent(clean);
}
/**
 * Deterministic static permission & supply-chain scanner over package.json metadata + README text.
 * Surfaces file I/O, network, command execution, and postinstall build-script signals before install.
 */
export function scanPluginPermissions(params) {
    const { item, pkgJson, readmeText } = params;
    const scripts = (pkgJson?.scripts && typeof pkgJson.scripts === 'object'
        ? pkgJson.scripts
        : {});
    const depsObj = {
        ...(pkgJson?.dependencies && typeof pkgJson.dependencies === 'object' ? pkgJson.dependencies : {}),
    };
    const depNames = Object.keys(depsObj).join(' ').toLowerCase();
    const corpus = [
        item.displayName,
        item.description ?? '',
        item.tldrEn ?? '',
        item.tldrZh ?? '',
        item.tags.join(' '),
        depNames,
        (readmeText ?? '').slice(0, 6000),
    ]
        .join(' ')
        .toLowerCase();
    const hasBuildScripts = Boolean(scripts.preinstall || scripts.install || scripts.postinstall || scripts.prepare);
    const runsCommands = /\b(child_process|execa|spawn|shell|terminal|bash|pwsh|powershell|cli|subprocess|command execution)\b|执行命令|终端|命令行/i.test(corpus);
    const readsFiles = /\b(fs|filesystem|file system|workspace|read file|write file|sqlite|local storage|disk|git)\b|读写文件|本地存储|文件系统|仓库/i.test(corpus);
    const networkAccess = /\b(fetch|axios|undici|http|https|webhook|api key|openai|deepseek|github|browser|web search|mcp|remote|proxy|gateway)\b|联网|接口|网关|浏览器/i.test(corpus);
    const notes = [];
    if (hasBuildScripts) {
        notes.push('Declares npm lifecycle/build scripts (blocked by default unless approved in allowBuilds).');
    }
    if (!item.npmName && item.owner && item.repo) {
        notes.push('GitHub source install (not prebuilt on npm); pnpm may prompt for allowBuilds.');
    }
    if (runsCommands)
        notes.push('May invoke local CLI binaries or shell commands.');
    if (readsFiles)
        notes.push('Reads or writes local workspace / profile files.');
    if (networkAccess)
        notes.push('Communicates with external APIs or network endpoints.');
    if (notes.length === 0) {
        notes.push('No high-risk build scripts or privileged command execution detected in metadata.');
    }
    let riskLevel = 'low';
    if (hasBuildScripts || (runsCommands && !item.npmName)) {
        riskLevel = 'high';
    }
    else if (runsCommands || (readsFiles && networkAccess)) {
        riskLevel = 'medium';
    }
    return {
        riskLevel,
        readsFiles,
        networkAccess,
        runsCommands,
        hasBuildScripts,
        notes,
    };
}
/**
 * Enriches a lightweight catalog item into a full `PluginDetail` directly from GitHub raw READMEs
 * and npm packument metadata (used when connected to our static `https://deepseek.guide` catalog).
 */
export async function hydrateStaticPluginDetail(item) {
    const rawZhUrls = [];
    const rawEnUrls = [];
    let pkgJsonUrl = null;
    if (item.owner && item.repo) {
        const subMatch = /#path:\/?([^"'\s]+)/i.exec(item.cliCommand);
        const sub = subMatch?.[1] ? `${subMatch[1].replace(/^\/+|\/+$/g, '')}/` : '';
        const base = `https://raw.githubusercontent.com/${encodeURIComponent(item.owner)}/${encodeURIComponent(item.repo)}/HEAD`;
        pkgJsonUrl = `${base}/${sub}package.json`;
        if (sub) {
            rawZhUrls.push(`${base}/${sub}README.zh-CN.md`, `${base}/${sub}README.zh.md`);
            rawEnUrls.push(`${base}/${sub}README.md`, `${base}/${sub}README.en.md`);
        }
        else {
            rawZhUrls.push(`${base}/README.zh-CN.md`, `${base}/README.zh.md`, `${base}/README_zh.md`);
            rawEnUrls.push(`${base}/README.md`, `${base}/README.en.md`);
        }
    }
    const npmUrl = item.npmName ? `https://registry.npmjs.org/${encodeNpmPackage(item.npmName)}` : null;
    const [pkgJson, npmPack, zhReadme, enReadme] = await Promise.all([
        pkgJsonUrl ? fetchJsonBounded(pkgJsonUrl, 5000) : Promise.resolve(null),
        npmUrl ? fetchJsonBounded(npmUrl, 6000) : Promise.resolve(null),
        (async () => {
            for (const u of rawZhUrls) {
                const t = await fetchTextBounded(u, 120_000, 5000);
                if (t && t.length > 40)
                    return t;
            }
            return null;
        })(),
        (async () => {
            for (const u of rawEnUrls) {
                const t = await fetchTextBounded(u, 120_000, 5000);
                if (t && t.length > 40)
                    return t;
            }
            return null;
        })(),
    ]);
    let finalZh = zhReadme;
    let finalEn = enReadme;
    // Detect if primary README.md is actually Chinese
    if (!finalZh && finalEn) {
        const cjk = (finalEn.slice(0, 2000).match(/[\u4e00-\u9fff]/g) ?? []).length;
        if (cjk >= 40) {
            finalZh = finalEn;
        }
    }
    if (!finalEn && !finalZh && typeof npmPack?.readme === 'string' && npmPack.readme.trim().length > 40) {
        const npmMd = npmPack.readme.slice(0, 120_000);
        const cjk = (npmMd.slice(0, 2000).match(/[\u4e00-\u9fff]/g) ?? []).length;
        if (cjk >= 40)
            finalZh = npmMd;
        else
            finalEn = npmMd;
    }
    const latestTag = (npmPack?.['dist-tags'] && typeof npmPack['dist-tags'] === 'object'
        ? npmPack['dist-tags'].latest
        : undefined) ?? item.latestVersion;
    const npmVersionsObj = (npmPack?.versions && typeof npmPack.versions === 'object'
        ? npmPack.versions
        : null);
    const npmTimes = (npmPack?.time && typeof npmPack.time === 'object'
        ? npmPack.time
        : {});
    const latestPkgMeta = (latestTag && npmVersionsObj?.[latestTag]) || pkgJson || null;
    const engines = (latestPkgMeta?.engines && typeof latestPkgMeta.engines === 'object'
        ? latestPkgMeta.engines
        : {});
    const harnessCompat = (typeof engines.dsh === 'string' ? engines.dsh : null) ?? item.harnessCompat;
    const license = (typeof latestPkgMeta?.license === 'string' ? latestPkgMeta.license : null) ??
        (typeof npmPack?.license === 'string' ? npmPack.license : null);
    const versions = [];
    if (npmVersionsObj) {
        const keys = Object.keys(npmVersionsObj).reverse().slice(0, 8);
        for (const ver of keys) {
            const meta = npmVersionsObj[ver];
            const eng = (meta?.engines && typeof meta.engines === 'object'
                ? meta.engines
                : {});
            const tMs = npmTimes[ver] ? Date.parse(npmTimes[ver]) : NaN;
            versions.push({
                version: ver,
                isPrerelease: ver.includes('-'),
                publishedAt: Number.isFinite(tMs) ? Math.floor(tMs / 1000) : null,
                runtime: 'node',
                harnessCompat: typeof eng.dsh === 'string' ? eng.dsh : null,
                packageVerified: true,
            });
        }
    }
    else if (item.latestVersion) {
        versions.push({
            version: item.latestVersion,
            isPrerelease: item.latestVersion.includes('-'),
            publishedAt: item.latestPublishedAt,
            runtime: 'node',
            harnessCompat,
            packageVerified: Boolean(item.npmName),
        });
    }
    const permissions = scanPluginPermissions({
        item,
        pkgJson: latestPkgMeta,
        readmeText: finalZh ?? finalEn,
    });
    const subMatch = /#path:\/?([^"'\s]+)/i.exec(item.cliCommand);
    const subPath = subMatch?.[1]?.replace(/^\/+|\/+$/g, '') ?? '';
    return {
        slug: item.slug,
        displayName: item.displayName,
        owner: item.owner,
        repo: item.repo,
        npmName: item.npmName,
        repoUrl: item.repoUrl,
        homepageUrl: typeof latestPkgMeta?.homepage === 'string'
            ? latestPkgMeta.homepage
            : `https://deepseek.guide/plugins/${item.slug.split('/').map(encodeURIComponent).join('/')}/`,
        license,
        stars: item.stars,
        weeklyDownloads: item.weeklyDownloads,
        latestVersion: latestTag ?? item.latestVersion,
        latestPublishedAt: item.latestPublishedAt,
        harnessCompat,
        category: item.category,
        tags: item.tags,
        tldrZh: item.tldrZh,
        tldrEn: item.tldrEn,
        tldrJa: item.tldrJa,
        overviewZh: null,
        overviewEn: null,
        overviewJa: null,
        capabilities: [],
        configSchema: [],
        versions,
        readmes: {
            en: finalEn,
            'zh-CN': finalZh,
            ja: null,
        },
        npmInstallCmd: item.npmName ? `dsh plugin --profile web add ${item.npmName}` : null,
        githubInstallCmd: item.owner && item.repo
            ? subPath
                ? `dsh plugin --profile web add "github:${item.owner}/${item.repo}#path:/${subPath}"`
                : `dsh plugin --profile web add github:${item.owner}/${item.repo}`
            : null,
        permissions,
    };
}
//# sourceMappingURL=detail-loader.js.map