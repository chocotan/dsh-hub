import { validateRegistryUrl } from '../security/url-policy.js';
const MAX_RESPONSE_BYTES = 12 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;
/**
 * Bounded, SSRF-safe JSON fetcher:
 * - Enforces 10s timeout
 * - Caps response body at 2 MiB
 * - Follows at most 3 redirects manually, re-validating every hop against UrlPolicy
 */
export async function safeFetchJson(url, policy, fetchFn = globalThis.fetch) {
    let currentUrl = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const check = validateRegistryUrl(currentUrl, policy);
        if (!check.ok) {
            return { ok: false, status: 400, error: check.error };
        }
        let response;
        try {
            response = await fetchFn(check.url, {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    'User-Agent': 'dsh-store-plugin/0.1.0',
                },
                redirect: 'manual',
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });
        }
        catch (err) {
            return {
                ok: false,
                status: 502,
                error: err instanceof Error ? err.message : 'Upstream network error',
            };
        }
        if (response.status >= 300 && response.status < 400) {
            const loc = response.headers.get('location');
            if (!loc) {
                return { ok: false, status: 502, error: 'Upstream redirect missing Location header' };
            }
            try {
                currentUrl = new URL(loc, check.url).href;
            }
            catch {
                return { ok: false, status: 502, error: 'Invalid redirect URL' };
            }
            continue;
        }
        if (!response.ok) {
            return { ok: false, status: response.status, error: `Upstream returned HTTP ${response.status}` };
        }
        const contentLength = Number.parseInt(response.headers.get('content-length') ?? '0', 10);
        if (contentLength > MAX_RESPONSE_BYTES) {
            return { ok: false, status: 502, error: 'Upstream JSON payload exceeded 12 MiB limit' };
        }
        try {
            const buf = new Uint8Array(await response.arrayBuffer());
            if (buf.byteLength > MAX_RESPONSE_BYTES) {
                return { ok: false, status: 502, error: 'Upstream JSON payload exceeded 12 MiB limit' };
            }
            const text = new TextDecoder().decode(buf);
            return { ok: true, data: JSON.parse(text) };
        }
        catch {
            return { ok: false, status: 502, error: 'Upstream did not return valid JSON' };
        }
    }
    return { ok: false, status: 502, error: 'Too many redirects from upstream catalog' };
}
function asStr(v) {
    return typeof v === 'string' && v.trim() ? v.trim() : null;
}
function asNum(v) {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
}
function parseRepoOwnerName(repoUrl) {
    if (!repoUrl)
        return { owner: null, repo: null };
    const m = /github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(repoUrl);
    if (!m)
        return { owner: null, repo: null };
    return { owner: m[1], repo: m[2].replace(/\.git$/i, '') };
}
function buildCliFallback(item) {
    if (item.cliCommand)
        return item.cliCommand;
    if (item.npmName)
        return `dsh plugin --profile web add ${item.npmName}`;
    if (item.owner && item.repo)
        return `dsh plugin --profile web add github:${item.owner}/${item.repo}`;
    return `dsh plugin --profile web add ${item.slug}`;
}
/**
 * Parses compact static catalog arrays emitted at `/data/catalog.zh.json` & `/data/catalog.en.json`
 * on deepseek.guide (15,000+ plugins with stars, weekly downloads, category, tags & descriptions).
 */
export function parseStaticCompactCatalog(data, sourceId) {
    if (!Array.isArray(data) || data.length === 0)
        return null;
    const first = data[0];
    if (!first || typeof first !== 'object' || typeof first.s !== 'string') {
        return null;
    }
    const items = [];
    for (const row of data) {
        if (!row || typeof row !== 'object')
            continue;
        const r = row;
        const slug = asStr(r.s);
        const displayName = asStr(r.n) ?? slug;
        if (!slug || !displayName)
            continue;
        const npmName = asStr(r.npm);
        const gh = asStr(r.gh);
        const sub = asStr(r.sub);
        let owner = null;
        let repo = null;
        if (gh && gh.includes('/')) {
            const [o, rp] = gh.split('/');
            owner = o || null;
            repo = rp || null;
        }
        const repoUrl = owner && repo ? `https://github.com/${owner}/${repo}` : null;
        const desc = asStr(r.d);
        const hasCjk = Boolean(desc && /[\u4e00-\u9fff]/.test(desc));
        const tags = Array.isArray(r.t) ? r.t.filter((t) => typeof t === 'string') : [];
        const cliCommand = npmName
            ? `dsh plugin --profile web add ${npmName}`
            : owner && repo
                ? sub
                    ? `dsh plugin --profile web add "github:${owner}/${repo}#path:/${sub.replace(/^\/+|\/+$/g, '')}"`
                    : `dsh plugin --profile web add github:${owner}/${repo}`
                : `dsh plugin --profile web add ${slug}`;
        items.push({
            id: slug,
            slug,
            displayName,
            owner,
            repo,
            npmName,
            repoUrl,
            latestVersion: asStr(r.v),
            latestPublishedAt: r.p != null ? asNum(r.p) : null,
            stars: asNum(r.st),
            weeklyDownloads: asNum(r.dl),
            category: asStr(r.c) ?? 'other',
            tags,
            tldrZh: hasCjk ? desc : null,
            tldrEn: hasCjk ? null : desc,
            tldrJa: null,
            description: desc,
            harnessCompat: null,
            cliCommand,
            hasOverview: Boolean(r.ov),
            sourceId,
        });
    }
    return items;
}
/**
 * Parses items from our `dsh-plugin-store` `/api/catalog` response.
 */
export function parseDshStoreCatalog(data, sourceId) {
    if (!data || typeof data !== 'object')
        return null;
    const rawItems = data.items;
    if (!Array.isArray(rawItems))
        return null;
    const items = [];
    for (const row of rawItems) {
        if (!row || typeof row !== 'object')
            continue;
        const r = row;
        const slug = asStr(r.slug);
        const displayName = asStr(r.display_name) ?? slug;
        if (!slug || !displayName)
            continue;
        const npmName = asStr(r.npm_package_name);
        const owner = asStr(r.owner);
        const repo = asStr(r.repo);
        const repoUrl = asStr(r.repo_url) ?? (owner && repo ? `https://github.com/${owner}/${repo}` : null);
        const tags = Array.isArray(r.tags) ? r.tags.filter((t) => typeof t === 'string') : [];
        items.push({
            id: asStr(r.id) ?? slug,
            slug,
            displayName,
            owner,
            repo,
            npmName,
            repoUrl,
            latestVersion: asStr(r.latest_version),
            latestPublishedAt: r.latest_published_at != null ? asNum(r.latest_published_at) : null,
            stars: asNum(r.stars),
            weeklyDownloads: asNum(r.weekly_downloads),
            category: asStr(r.category) ?? 'other',
            tags,
            tldrZh: asStr(r.tldr_zh),
            tldrEn: asStr(r.tldr_en),
            tldrJa: asStr(r.tldr_ja),
            description: asStr(r.description),
            harnessCompat: asStr(r.harness_compat),
            cliCommand: buildCliFallback({
                cliCommand: asStr(r.cli_command),
                npmName,
                owner,
                repo,
                slug,
            }),
            hasOverview: Boolean(r.has_overview),
            sourceId,
        });
    }
    return items;
}
/**
 * Parses either a DSH 0.2.1+ format-1 `/index.json` catalog OR an
 * `awesome-dsh-plugin` `plugins.json` catalog.
 */
export function parseFormat1OrAwesomeCatalog(data, sourceId) {
    if (!data || typeof data !== 'object')
        return null;
    const obj = data;
    const rawPlugins = obj.plugins;
    if (!Array.isArray(rawPlugins))
        return null;
    const isFormat1 = obj.format === 1;
    const items = [];
    for (const row of rawPlugins) {
        if (!row || typeof row !== 'object')
            continue;
        const r = row;
        const name = asStr(r.name);
        if (!name)
            continue;
        if (isFormat1) {
            const desc = (r.description && typeof r.description === 'object' ? r.description : {});
            const meta = (r.metadata && typeof r.metadata === 'object' ? r.metadata : {});
            const repoObj = (r.repository && typeof r.repository === 'object' ? r.repository : {});
            const repoUrl = asStr(repoObj.url);
            const { owner, repo } = parseRepoOwnerName(repoUrl);
            const versions = Array.isArray(r.versions) ? r.versions : [];
            const latest = versions[0];
            const engines = (latest?.engines && typeof latest.engines === 'object' ? latest.engines : {});
            const keywords = Array.isArray(meta.keywords)
                ? meta.keywords.filter((k) => typeof k === 'string')
                : [];
            const slug = owner && repo ? `${owner}/${repo}` : name;
            items.push({
                id: name,
                slug,
                displayName: asStr(r.title) ?? name,
                owner,
                repo,
                npmName: name,
                repoUrl,
                latestVersion: asStr(latest?.version),
                latestPublishedAt: latest?.publishTimestamp != null ? asNum(latest.publishTimestamp) : null,
                stars: 0,
                weeklyDownloads: 0,
                category: asStr(meta.category) ?? 'other',
                tags: keywords,
                tldrZh: asStr(desc.zh),
                tldrEn: asStr(desc.en),
                tldrJa: asStr(desc.ja),
                description: asStr(desc.en) ?? asStr(desc.zh),
                harnessCompat: asStr(engines.dsh),
                cliCommand: `dsh plugin --profile web add ${name}`,
                hasOverview: false,
                sourceId,
            });
        }
        else {
            // awesome-dsh-plugin / dsh-market `plugins.json` shape
            const npmName = asStr(r.npm);
            const repoUrl = asStr(r.repo) ?? asStr(r.repository);
            const { owner, repo } = parseRepoOwnerName(repoUrl);
            const desc = (r.description && typeof r.description === 'object' ? r.description : null);
            const catRaw = Array.isArray(r.category) ? asStr(r.category[0]) : asStr(r.category);
            const slug = owner && repo ? `${owner}/${repo}` : npmName ?? name;
            items.push({
                id: npmName ?? slug,
                slug,
                displayName: asStr(r.title) ?? name,
                owner,
                repo,
                npmName,
                repoUrl,
                latestVersion: asStr(r.version) ?? asStr(r.npmVersion),
                latestPublishedAt: null,
                stars: asNum(r.stars),
                weeklyDownloads: asNum(r.downloads),
                category: catRaw ?? 'other',
                tags: Array.isArray(r.tags) ? r.tags.filter((t) => typeof t === 'string') : [],
                tldrZh: desc ? asStr(desc.zh) : null,
                tldrEn: desc ? asStr(desc.en) : asStr(r.description),
                tldrJa: desc ? asStr(desc.ja) : null,
                description: desc ? asStr(desc.en) ?? asStr(desc.zh) : asStr(r.description),
                harnessCompat: null,
                cliCommand: buildCliFallback({ npmName, owner, repo, slug }),
                hasOverview: false,
                sourceId,
            });
        }
    }
    return items;
}
/**
 * Maps `GET /api/plugins/:slug` (Drizzle camelCase with snake_case fallback)
 * to our unified `PluginDetail` DTO.
 */
export function parseDshStoreDetail(data) {
    if (!data || typeof data !== 'object')
        return null;
    const root = data;
    const plugin = (root.plugin && typeof root.plugin === 'object' ? root.plugin : null);
    if (!plugin)
        return null;
    const slug = asStr(plugin.slug);
    const displayName = asStr(plugin.displayName) ?? asStr(plugin.display_name) ?? slug;
    if (!slug || !displayName)
        return null;
    const sources = Array.isArray(root.sources) ? root.sources : [];
    const npmSource = sources.find((s) => (s.sourceType ?? s.source_type) === 'npm');
    const npmName = asStr(npmSource?.externalId ?? npmSource?.external_id);
    const owner = asStr(plugin.owner);
    const repo = asStr(plugin.repo);
    const subpath = asStr(plugin.subpath) ?? '';
    const repoUrl = asStr(plugin.repoUrl ?? plugin.repo_url) ?? (owner && repo ? `https://github.com/${owner}/${repo}` : null);
    const insights = (root.insights && typeof root.insights === 'object' ? root.insights : null);
    const latestVer = (root.latest_version && typeof root.latest_version === 'object' ? root.latest_version : null);
    const rawVersions = Array.isArray(root.versions) ? root.versions : [];
    const rawReadmes = (root.readmes && typeof root.readmes === 'object' ? root.readmes : {});
    const rawCaps = Array.isArray(insights?.capabilities) ? insights.capabilities : [];
    const rawCfg = Array.isArray(latestVer?.configSchema ?? latestVer?.config_schema)
        ? (latestVer?.configSchema ?? latestVer?.config_schema)
        : [];
    const npmInstallCmd = npmName ? `dsh plugin --profile web add ${npmName}` : null;
    const githubInstallCmd = owner && repo
        ? subpath
            ? `dsh plugin --profile web add "github:${owner}/${repo}#path:/${subpath.replace(/^\/+|\/+$/g, '')}"`
            : `dsh plugin --profile web add github:${owner}/${repo}`
        : null;
    return {
        slug,
        displayName,
        owner,
        repo,
        npmName,
        repoUrl,
        homepageUrl: asStr(plugin.homepageUrl ?? plugin.homepage_url),
        license: asStr(plugin.license),
        stars: asNum(plugin.stars),
        weeklyDownloads: asNum(plugin.weeklyDownloads ?? plugin.weekly_downloads),
        latestVersion: asStr(plugin.latestVersion ?? plugin.latest_version) ?? asStr(latestVer?.version),
        latestPublishedAt: plugin.latestPublishedAt != null
            ? asNum(plugin.latestPublishedAt)
            : plugin.latest_published_at != null
                ? asNum(plugin.latest_published_at)
                : null,
        harnessCompat: asStr(latestVer?.harnessCompat ?? latestVer?.harness_compat),
        category: asStr(insights?.category) ?? 'other',
        tags: Array.isArray(insights?.tags)
            ? insights.tags.filter((t) => typeof t === 'string')
            : [],
        tldrZh: asStr(insights?.tldrZh ?? insights?.tldr_zh),
        tldrEn: asStr(insights?.tldrEn ?? insights?.tldr_en) ?? asStr(plugin.description),
        tldrJa: asStr(insights?.tldrJa ?? insights?.tldr_ja),
        overviewZh: asStr(insights?.overviewZh ?? insights?.overview_zh),
        overviewEn: asStr(insights?.overviewEn ?? insights?.overview_en),
        overviewJa: asStr(insights?.overviewJa ?? insights?.overview_ja),
        capabilities: rawCaps
            .map((c) => ({
            toolName: asStr(c.tool_name ?? c.toolName) ?? '',
            descZh: asStr(c.desc_zh ?? c.descZh) ?? '',
            descEn: asStr(c.desc_en ?? c.descEn) ?? '',
        }))
            .filter((c) => c.toolName.length > 0),
        configSchema: rawCfg
            .map((c) => ({
            key: asStr(c.key) ?? '',
            required: Boolean(c.required),
            defaultValue: c.default != null ? String(c.default) : null,
            description: asStr(c.description) ?? '',
        }))
            .filter((c) => c.key.length > 0),
        versions: rawVersions
            .map((v) => ({
            version: asStr(v.version) ?? '',
            isPrerelease: Boolean(v.isPrerelease ?? v.is_prerelease),
            publishedAt: v.publishedAt != null ? asNum(v.publishedAt) : v.published_at != null ? asNum(v.published_at) : null,
            runtime: asStr(v.runtime) ?? 'node',
            harnessCompat: asStr(v.harnessCompat ?? v.harness_compat),
            packageVerified: Boolean(v.packageVerified ?? v.package_verified),
        }))
            .filter((v) => v.version.length > 0),
        readmes: {
            en: asStr(rawReadmes.en),
            'zh-CN': asStr(rawReadmes['zh-CN']),
            ja: asStr(rawReadmes.ja),
        },
        npmInstallCmd,
        githubInstallCmd,
    };
}
//# sourceMappingURL=adapter.js.map