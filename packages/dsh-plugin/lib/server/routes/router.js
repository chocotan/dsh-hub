import { syncBackupGist, syncBackupWebDav, validateBackupManifest } from '../profile/backup-sync.js';
import { extractGithubSpecKey, readInstalledPlugins, } from '../profile/inventory.js';
import { inspectRestartCapability, scheduleHostRestart } from '../profile/restart-helper.js';
import { checkSelfUpdate } from '../profile/self-update.js';
import { MAX_EXTRA_CATALOGS } from '../profile/state-store.js';
import { verifySameOriginPost } from '../security/origin-guard.js';
import { resolveInstallTarget, resolveUpgradeTarget, validatePluginSlugPath, validateUninstallTarget, } from '../security/target-policy.js';
import { validateRegistryUrl } from '../security/url-policy.js';
import { parseRequestUrl, readJsonBody, sendJson, sendMethodNotAllowed } from './http.js';
export function buildStoreRoutes(deps) {
    const guardGet = (handler) => {
        return async (req, res) => {
            const auth = deps.authGate.check(req);
            if (!auth.allowed) {
                sendJson(res, auth.status, { error: auth.error });
                return;
            }
            if (req.method !== 'GET') {
                sendMethodNotAllowed(res, 'GET');
                return;
            }
            try {
                await handler(req, res);
            }
            catch (err) {
                sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
            }
        };
    };
    const guardPost = (handler) => {
        return async (req, res) => {
            const auth = deps.authGate.check(req);
            if (!auth.allowed) {
                sendJson(res, auth.status, { error: auth.error });
                return;
            }
            if (req.method !== 'POST') {
                sendMethodNotAllowed(res, 'POST');
                return;
            }
            const origin = verifySameOriginPost(req);
            if (!origin.ok) {
                sendJson(res, 403, { error: origin.reason ?? 'Cross-origin POST rejected' });
                return;
            }
            try {
                await handler(req, res);
            }
            catch (err) {
                sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
            }
        };
    };
    const guardGetOrPost = (handlers) => {
        return async (req, res) => {
            const auth = deps.authGate.check(req);
            if (!auth.allowed) {
                sendJson(res, auth.status, { error: auth.error });
                return;
            }
            try {
                if (req.method === 'GET') {
                    await handlers.get(req, res);
                    return;
                }
                if (req.method === 'POST') {
                    const origin = verifySameOriginPost(req);
                    if (!origin.ok) {
                        sendJson(res, 403, { error: origin.reason ?? 'Cross-origin POST rejected' });
                        return;
                    }
                    await handlers.post(req, res);
                    return;
                }
                sendMethodNotAllowed(res, 'GET, POST');
            }
            catch (err) {
                sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
            }
        };
    };
    return [
        {
            kind: 'exact',
            path: '/dsh-store/health',
            handler: guardGet(async (_req, res) => {
                const profile = deps.getProfile();
                const cfg = deps.stateStore.getConfig();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const restartCap = inspectRestartCapability(deps.allowRestart !== false);
                const aiStatus = deps.advisor?.getStatus() ?? { available: false, modelLabel: null };
                const health = {
                    pluginName: 'dsh-store-plugin',
                    pluginVersion: deps.pluginVersion,
                    profileName: profile.name,
                    profileDir: profile.dir,
                    installerMode: deps.coordinator.getMode(),
                    registryUrl: cfg.registryUrl,
                    region: cfg.region,
                    installedCount: installed.length,
                    updatableCount: installed.filter((p) => p.updateAvailable).length,
                    restartAvailable: restartCap.available,
                    restartBlockedReason: restartCap.blockedReason,
                    aiAvailable: aiStatus.available,
                    aiModelLabel: aiStatus.modelLabel,
                };
                sendJson(res, 200, health);
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/catalog',
            handler: guardGet(async (req, res) => {
                const url = parseRequestUrl(req);
                const q = url.searchParams.get('q') ?? undefined;
                const category = url.searchParams.get('category') || undefined;
                const npmOnly = url.searchParams.get('npm') === '1' || url.searchParams.get('npm') === 'true';
                const favoritesOnly = url.searchParams.get('favorites') === '1';
                const refresh = url.searchParams.get('refresh') === '1';
                const rawSort = url.searchParams.get('sort') ?? 'popular';
                const sort = rawSort === 'downloads' || rawSort === 'new' || rawSort === 'name' ? rawSort : 'popular';
                const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
                const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') ?? '50', 10) || 50));
                const userState = deps.stateStore.getUserState();
                const favoriteSet = new Set(userState.favorites.map((f) => f.toLowerCase()));
                const result = await deps.registry.queryCatalog({
                    q,
                    category,
                    npmOnly,
                    favoritesOnly,
                    favoriteSet,
                    sort,
                    page,
                    limit,
                    refresh,
                });
                const profile = deps.getProfile();
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: result.items,
                    pluginManager: deps.getPluginManager(),
                });
                const installedByName = new Map(installed.map((p) => [p.name.toLowerCase(), p]));
                const installedBySlug = new Map();
                for (const p of installed) {
                    if (p.catalogSlug)
                        installedBySlug.set(p.catalogSlug.toLowerCase(), p);
                    const ghKey = extractGithubSpecKey(p.spec);
                    if (ghKey) {
                        installedBySlug.set(ghKey.fullKey, p);
                        if (!installedBySlug.has(ghKey.repoKey))
                            installedBySlug.set(ghKey.repoKey, p);
                    }
                }
                const hydrated = result.items.map((item) => {
                    const inst = (item.npmName ? installedByName.get(item.npmName.toLowerCase()) : undefined) ??
                        installedBySlug.get(item.slug.toLowerCase());
                    const favKey = (item.npmName ?? item.slug).toLowerCase();
                    return {
                        ...item,
                        installedVersion: inst?.installedVersion ?? (inst ? 'git' : null),
                        installedSpec: inst?.spec ?? null,
                        updateAvailable: inst?.updateAvailable ?? false,
                        favorited: favoriteSet.has(favKey) || favoriteSet.has(item.slug.toLowerCase()),
                    };
                });
                const payload = {
                    items: hydrated,
                    total: result.total,
                    page: result.page,
                    limit: result.limit,
                    categories: result.categories,
                    registryUrl: deps.stateStore.getConfig().registryUrl,
                    stale: result.stale,
                    ...(result.warning ? { warning: result.warning } : {}),
                };
                sendJson(res, 200, payload);
            }),
        },
        {
            // P0-2: NO trailing slash on prefix route in @deepseek-ai/dsh-host-webserver
            kind: 'prefix',
            path: '/dsh-store/plugin',
            handler: guardGet(async (req, res) => {
                const url = parseRequestUrl(req);
                const prefix = '/dsh-store/plugin/';
                if (!url.pathname.startsWith(prefix)) {
                    sendJson(res, 400, { error: 'Missing plugin slug' });
                    return;
                }
                const rawSuffix = url.pathname.slice(prefix.length);
                const validated = validatePluginSlugPath(rawSuffix);
                if (!validated.ok) {
                    sendJson(res, 400, { error: validated.error });
                    return;
                }
                const fetched = await deps.registry.fetchPluginDetail(validated.slug, validated.encodedPath);
                if (!fetched.ok) {
                    sendJson(res, fetched.status, { error: fetched.error });
                    return;
                }
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const detailSlugLower = fetched.detail.slug.toLowerCase();
                const inst = (fetched.detail.npmName
                    ? installed.find((p) => p.name.toLowerCase() === fetched.detail.npmName.toLowerCase())
                    : undefined) ??
                    installed.find((p) => {
                        if (p.catalogSlug?.toLowerCase() === detailSlugLower)
                            return true;
                        const ghKey = extractGithubSpecKey(p.spec);
                        return Boolean(ghKey && (ghKey.fullKey === detailSlugLower || ghKey.repoKey === detailSlugLower));
                    });
                const favs = new Set(deps.stateStore.getUserState().favorites.map((f) => f.toLowerCase()));
                const favKey = (fetched.detail.npmName ?? fetched.detail.slug).toLowerCase();
                sendJson(res, 200, {
                    ...fetched.detail,
                    installedVersion: inst?.installedVersion ?? (inst ? 'git' : null),
                    updateAvailable: inst?.updateAvailable ?? false,
                    favorited: favs.has(favKey) || favs.has(fetched.detail.slug.toLowerCase()),
                });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/installed',
            handler: guardGet(async (_req, res) => {
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                sendJson(res, 200, {
                    profileName: profile.name,
                    items: installed,
                    updatableCount: installed.filter((p) => p.updateAvailable).length,
                });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/task',
            handler: guardGet((_req, res) => {
                sendJson(res, 200, deps.coordinator.getSnapshot());
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/task/cancel',
            handler: guardPost(async (_req, res) => {
                const cancelled = await deps.coordinator.cancelActive();
                sendJson(res, 200, { cancelled, task: deps.coordinator.getSnapshot() });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/install',
            handler: guardPost(async (req, res) => {
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const id = typeof body.data.id === 'string' ? body.data.id : '';
                const loaded = await deps.registry.loadAllItems(false);
                const target = resolveInstallTarget(id, loaded.items);
                if (!target.ok) {
                    sendJson(res, target.status, { error: target.error });
                    return;
                }
                const cfg = deps.stateStore.getConfig();
                const task = deps.coordinator.startInstall(target.installSpec, cfg.region);
                if (!task) {
                    sendJson(res, 409, { error: 'Another plugin task is currently running', task: deps.coordinator.getSnapshot() });
                    return;
                }
                sendJson(res, 202, { ok: true, task });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/upgrade',
            handler: guardPost(async (req, res) => {
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const name = typeof body.data.name === 'string' ? body.data.name : '';
                const allowSelf = body.data.allowSelf === true;
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const target = resolveUpgradeTarget(name, installed, loaded.items, allowSelf);
                if (!target.ok) {
                    sendJson(res, target.status, { error: target.error });
                    return;
                }
                const cfg = deps.stateStore.getConfig();
                const task = deps.coordinator.startUpgrade(target.packageName, target.version, cfg.region);
                if (!task) {
                    sendJson(res, 409, { error: 'Another plugin task is currently running', task: deps.coordinator.getSnapshot() });
                    return;
                }
                sendJson(res, 202, { ok: true, task });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/upgrade-all',
            handler: guardPost(async (_req, res) => {
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const targets = [];
                for (const inst of installed) {
                    if (!inst.updateAvailable || inst.isSelf)
                        continue;
                    const resolved = resolveUpgradeTarget(inst.name, installed, loaded.items, false);
                    if (resolved.ok && resolved.version) {
                        targets.push({ packageName: resolved.packageName, targetVersion: resolved.version });
                    }
                }
                if (targets.length === 0) {
                    sendJson(res, 200, { ok: true, message: 'All plugins are up to date', task: deps.coordinator.getSnapshot() });
                    return;
                }
                const cfg = deps.stateStore.getConfig();
                const task = deps.coordinator.startUpgradeAll(targets, cfg.region);
                if (!task) {
                    sendJson(res, 409, { error: 'Another plugin task is currently running', task: deps.coordinator.getSnapshot() });
                    return;
                }
                sendJson(res, 202, { ok: true, count: targets.length, task });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/uninstall',
            handler: guardPost(async (req, res) => {
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const name = typeof body.data.name === 'string' ? body.data.name : '';
                const allowSelf = body.data.allowSelf === true;
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const target = validateUninstallTarget(name, installed, allowSelf);
                if (!target.ok) {
                    sendJson(res, target.status, { error: target.error });
                    return;
                }
                const task = deps.coordinator.startUninstall(target.packageName);
                if (!task) {
                    sendJson(res, 409, { error: 'Another plugin task is currently running', task: deps.coordinator.getSnapshot() });
                    return;
                }
                sendJson(res, 202, { ok: true, task });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/favorites',
            handler: guardGetOrPost({
                get: (_req, res) => {
                    sendJson(res, 200, deps.stateStore.getUserState());
                },
                post: async (req, res) => {
                    const body = await readJsonBody(req);
                    if (!body.ok) {
                        sendJson(res, body.status, { error: body.error });
                        return;
                    }
                    const key = typeof body.data.key === 'string' ? body.data.key.trim() : '';
                    if (!key) {
                        sendJson(res, 400, { error: 'Missing favorite key' });
                        return;
                    }
                    const enabled = typeof body.data.enabled === 'boolean' ? body.data.enabled : undefined;
                    const next = deps.stateStore.toggleFavorite(key, enabled);
                    sendJson(res, 200, next);
                },
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/backup',
            handler: guardGetOrPost({
                get: async (_req, res) => {
                    const profile = deps.getProfile();
                    const loaded = await deps.registry.loadAllItems(false);
                    const installed = await readInstalledPlugins({
                        profileDir: profile.dir,
                        catalog: loaded.items,
                        pluginManager: deps.getPluginManager(),
                    });
                    const backup = {
                        format: 1,
                        exportedAt: new Date().toISOString(),
                        profileName: profile.name,
                        plugins: installed.map((p) => ({
                            name: p.name,
                            version: p.installedVersion,
                            spec: p.spec,
                        })),
                        favorites: deps.stateStore.getUserState().favorites,
                    };
                    sendJson(res, 200, backup);
                },
                post: async (req, res) => {
                    const body = await readJsonBody(req);
                    if (!body.ok) {
                        sendJson(res, body.status, { error: body.error });
                        return;
                    }
                    if (Array.isArray(body.data.favorites)) {
                        const keys = body.data.favorites.filter((x) => typeof x === 'string');
                        const state = deps.stateStore.setFavorites(keys);
                        sendJson(res, 200, { ok: true, favorites: state.favorites });
                        return;
                    }
                    sendJson(res, 400, { error: 'Expected backup object with favorites array' });
                },
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/config',
            handler: guardGetOrPost({
                get: (_req, res) => {
                    sendJson(res, 200, deps.stateStore.getConfig());
                },
                post: async (req, res) => {
                    const body = await readJsonBody(req);
                    if (!body.ok) {
                        sendJson(res, body.status, { error: body.error });
                        return;
                    }
                    const policy = deps.getUrlPolicy();
                    const patch = {};
                    if (body.data.registryUrl !== undefined) {
                        if (typeof body.data.registryUrl !== 'string') {
                            sendJson(res, 400, { error: 'registryUrl must be a string' });
                            return;
                        }
                        const validated = validateRegistryUrl(body.data.registryUrl, policy);
                        if (!validated.ok) {
                            sendJson(res, 400, { error: validated.error });
                            return;
                        }
                        patch.registryUrl = validated.url;
                    }
                    if (body.data.region !== undefined) {
                        if (body.data.region !== 'global' && body.data.region !== 'china') {
                            sendJson(res, 400, { error: 'region must be "global" or "china"' });
                            return;
                        }
                        patch.region = body.data.region;
                    }
                    if (body.data.extraCatalogs !== undefined) {
                        if (!Array.isArray(body.data.extraCatalogs)) {
                            sendJson(res, 400, { error: 'extraCatalogs must be an array' });
                            return;
                        }
                        if (body.data.extraCatalogs.length > MAX_EXTRA_CATALOGS) {
                            sendJson(res, 400, { error: `At most ${MAX_EXTRA_CATALOGS} extra catalogs are allowed` });
                            return;
                        }
                        const cleaned = [];
                        for (const raw of body.data.extraCatalogs) {
                            if (!raw || typeof raw !== 'object') {
                                sendJson(res, 400, { error: 'Invalid extraCatalog entry' });
                                return;
                            }
                            const r = raw;
                            const label = typeof r.label === 'string' ? r.label.trim().slice(0, 80) : '';
                            const url = typeof r.url === 'string' ? r.url.trim() : '';
                            const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 64) : `cat-${cleaned.length + 1}`;
                            if (!label || !url) {
                                sendJson(res, 400, { error: 'Each extra catalog requires non-empty label and url' });
                                return;
                            }
                            const check = validateRegistryUrl(url, policy);
                            if (!check.ok) {
                                sendJson(res, 400, { error: `Extra catalog "${label}": ${check.error}` });
                                return;
                            }
                            cleaned.push({ id, label, url: check.url, enabled: r.enabled !== false });
                        }
                        patch.extraCatalogs = cleaned;
                    }
                    const saved = deps.stateStore.saveConfig(patch);
                    deps.registry.invalidate();
                    sendJson(res, 200, saved);
                },
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/ai/search',
            handler: guardPost(async (req, res) => {
                if (!deps.advisor) {
                    sendJson(res, 503, { error: 'AI advisor unavailable' });
                    return;
                }
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const query = typeof body.data.query === 'string' ? body.data.query.trim() : '';
                if (!query) {
                    sendJson(res, 400, { error: 'Missing AI search query' });
                    return;
                }
                const lang = body.data.lang === 'en' ? 'en' : 'zh';
                const limit = Math.min(12, Math.max(1, Number(body.data.limit) || 8));
                const loaded = await deps.registry.loadAllItems(false);
                const profile = deps.getProfile();
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const installedByName = new Map(installed.map((p) => [p.name.toLowerCase(), p]));
                const installedBySlug = new Map();
                for (const p of installed) {
                    if (p.catalogSlug)
                        installedBySlug.set(p.catalogSlug.toLowerCase(), p);
                    const ghKey = extractGithubSpecKey(p.spec);
                    if (ghKey) {
                        installedBySlug.set(ghKey.fullKey, p);
                        if (!installedBySlug.has(ghKey.repoKey))
                            installedBySlug.set(ghKey.repoKey, p);
                    }
                }
                const favs = new Set(deps.stateStore.getUserState().favorites.map((f) => f.toLowerCase()));
                const result = await deps.advisor.aiSearch({ query, catalog: loaded.items, lang, limit });
                sendJson(res, 200, {
                    ...result,
                    items: result.items.map(({ item, reason }) => {
                        const inst = (item.npmName ? installedByName.get(item.npmName.toLowerCase()) : undefined) ??
                            installedBySlug.get(item.slug.toLowerCase());
                        const favKey = (item.npmName ?? item.slug).toLowerCase();
                        return {
                            reason,
                            item: {
                                ...item,
                                installedVersion: inst?.installedVersion ?? (inst ? 'git' : null),
                                updateAvailable: inst?.updateAvailable ?? false,
                                favorited: favs.has(favKey) || favs.has(item.slug.toLowerCase()),
                            },
                        };
                    }),
                });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/ai/recommend',
            handler: guardPost(async (req, res) => {
                if (!deps.advisor) {
                    sendJson(res, 503, { error: 'AI advisor unavailable' });
                    return;
                }
                const body = await readJsonBody(req);
                const lang = body.ok && body.data.lang === 'en' ? 'en' : 'zh';
                const limit = body.ok ? Math.min(12, Math.max(1, Number(body.data.limit) || 8)) : 8;
                const loaded = await deps.registry.loadAllItems(false);
                const profile = deps.getProfile();
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const favorites = deps.stateStore.getUserState().favorites;
                const favs = new Set(favorites.map((f) => f.toLowerCase()));
                const result = await deps.advisor.recommendForUser({
                    catalog: loaded.items,
                    installed,
                    favorites,
                    lang,
                    limit,
                });
                sendJson(res, 200, {
                    ...result,
                    items: result.items.map(({ item, reason }) => ({
                        reason,
                        item: {
                            ...item,
                            favorited: favs.has((item.npmName ?? item.slug).toLowerCase()) || favs.has(item.slug.toLowerCase()),
                        },
                    })),
                });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/backup/validate',
            handler: guardPost(async (req, res) => {
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const report = validateBackupManifest({ raw: body.data, installed, catalog: loaded.items });
                sendJson(res, 200, report);
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/backup/restore',
            handler: guardPost(async (req, res) => {
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const profile = deps.getProfile();
                const loaded = await deps.registry.loadAllItems(false);
                const installed = await readInstalledPlugins({
                    profileDir: profile.dir,
                    catalog: loaded.items,
                    pluginManager: deps.getPluginManager(),
                });
                const validation = validateBackupManifest({
                    raw: body.data.backup,
                    installed,
                    catalog: loaded.items,
                });
                if (!validation.valid) {
                    sendJson(res, 400, { error: validation.errors.join('; '), validation });
                    return;
                }
                // Snapshot previous favorites for atomic rollback on error
                const prevFavorites = deps.stateStore.getUserState().favorites;
                try {
                    const obj = body.data.backup;
                    const nextFavs = Array.isArray(obj.favorites)
                        ? obj.favorites.filter((x) => typeof x === 'string')
                        : prevFavorites;
                    const saved = deps.stateStore.setFavorites(nextFavs);
                    let task = deps.coordinator.getSnapshot();
                    if (body.data.installMissing === true && validation.missingInstallable.length > 0) {
                        const first = validation.missingInstallable[0];
                        const cfg = deps.stateStore.getConfig();
                        const started = deps.coordinator.startInstall(first.installId, cfg.region);
                        if (started)
                            task = started;
                    }
                    sendJson(res, 200, { ok: true, favorites: saved.favorites, validation, task });
                }
                catch (err) {
                    deps.stateStore.setFavorites(prevFavorites);
                    sendJson(res, 500, {
                        error: `Restore rolled back: ${err instanceof Error ? err.message : 'unknown error'}`,
                    });
                }
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/backup/cloud',
            handler: guardPost(async (req, res) => {
                const body = await readJsonBody(req);
                if (!body.ok) {
                    sendJson(res, body.status, { error: body.error });
                    return;
                }
                const provider = body.data.provider === 'gist' ? 'gist' : 'webdav';
                const action = body.data.action === 'pull' ? 'pull' : 'push';
                let backup;
                if (action === 'push') {
                    const profile = deps.getProfile();
                    const loaded = await deps.registry.loadAllItems(false);
                    const installed = await readInstalledPlugins({
                        profileDir: profile.dir,
                        catalog: loaded.items,
                        pluginManager: deps.getPluginManager(),
                    });
                    backup = {
                        format: 1,
                        exportedAt: new Date().toISOString(),
                        profileName: profile.name,
                        plugins: installed.map((p) => ({ name: p.name, version: p.installedVersion, spec: p.spec })),
                        favorites: deps.stateStore.getUserState().favorites,
                    };
                }
                if (provider === 'webdav') {
                    const result = await syncBackupWebDav({
                        action,
                        url: typeof body.data.url === 'string' ? body.data.url : '',
                        username: typeof body.data.username === 'string' ? body.data.username : undefined,
                        password: typeof body.data.password === 'string' ? body.data.password : undefined,
                        backup,
                        policy: deps.getUrlPolicy(),
                    });
                    if (!result.ok) {
                        sendJson(res, result.status, { error: result.error });
                        return;
                    }
                    sendJson(res, 200, { ok: true, backup: result.backup ?? backup });
                    return;
                }
                const result = await syncBackupGist({
                    action,
                    token: typeof body.data.token === 'string' ? body.data.token : '',
                    gistId: typeof body.data.gistId === 'string' ? body.data.gistId : undefined,
                    backup,
                });
                if (!result.ok) {
                    sendJson(res, result.status, { error: result.error });
                    return;
                }
                sendJson(res, 200, { ok: true, gistId: result.gistId, backup: result.backup ?? backup });
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/self-update',
            handler: guardGetOrPost({
                get: async (req, res) => {
                    const url = new URL(req.url ?? '/dsh-store/self-update', 'http://localhost');
                    const force = url.searchParams.get('refresh') === '1';
                    const cfg = deps.stateStore.getConfig();
                    const status = await checkSelfUpdate({
                        currentVersion: deps.pluginVersion,
                        registryUrl: cfg.registryUrl,
                        force,
                    });
                    sendJson(res, 200, status);
                },
                post: async (_req, res) => {
                    const cfg = deps.stateStore.getConfig();
                    const status = await checkSelfUpdate({
                        currentVersion: deps.pluginVersion,
                        registryUrl: cfg.registryUrl,
                        force: true,
                    });
                    // Strictly install ONLY from our verified official spec (never arbitrary user input)
                    const task = deps.coordinator.startInstall(status.installSpec, cfg.region);
                    if (!task) {
                        sendJson(res, 409, {
                            error: 'Another plugin task is currently running',
                            task: deps.coordinator.getSnapshot(),
                        });
                        return;
                    }
                    sendJson(res, 202, { ok: true, status, task });
                },
            }),
        },
        {
            kind: 'exact',
            path: '/dsh-store/restart',
            handler: guardPost((_req, res) => {
                const cap = inspectRestartCapability(deps.allowRestart !== false);
                if (!cap.available) {
                    sendJson(res, 409, { error: cap.blockedReason ?? 'Restart not permitted in this runtime' });
                    return;
                }
                sendJson(res, 202, { ok: true, restarting: true });
                scheduleHostRestart(450);
            }),
        },
    ];
}
//# sourceMappingURL=router.js.map