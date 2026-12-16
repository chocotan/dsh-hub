import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PluginAiAdvisor, preRankCandidates } from '../server/ai/recommender.js';
import { TaskCoordinator } from '../server/installer/coordinator.js';
import { NativePluginManagerStrategy } from '../server/installer/plugin-manager.js';
import type { InstallerStrategy } from '../server/installer/strategy.js';
import { validateBackupManifest } from '../server/profile/backup-sync.js';
import { extractGithubSpecKey, readInstalledPlugins } from '../server/profile/inventory.js';
import { inspectRestartCapability } from '../server/profile/restart-helper.js';
import { checkSelfUpdate, resetSelfUpdateCache } from '../server/profile/self-update.js';
import { StoreStateManager } from '../server/profile/state-store.js';
import { scanPluginPermissions } from '../server/registry/detail-loader.js';
import { RegistryService } from '../server/registry/service.js';
import { buildStoreRoutes, type RouteDefinition } from '../server/routes/router.js';
import { createHostAuthGate } from '../server/security/auth-gate.js';
import { verifySameOriginPost } from '../server/security/origin-guard.js';
import {
  resolveInstallTarget,
  resolveUpgradeTarget,
  validatePluginSlugPath,
  validateUninstallTarget,
} from '../server/security/target-policy.js';
import { validateRegistryUrl } from '../server/security/url-policy.js';
import { isNewerVersion } from '../shared/semver.js';
import type { CatalogItem, InstalledPlugin } from '../shared/types.js';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

function mockReq(opts: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}): IncomingMessage {
  const emitter = new EventEmitter() as IncomingMessage;
  emitter.method = opts.method;
  emitter.url = opts.url;
  emitter.headers = {
    host: '127.0.0.1:3080',
    ...(opts.headers ?? {}),
  };
  queueMicrotask(() => {
    if (opts.body !== undefined) {
      const raw = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
      emitter.emit('data', Buffer.from(raw, 'utf8'));
    }
    emitter.emit('end');
  });
  return emitter;
}

function mockRes(): {
  res: ServerResponse;
  result: () => { status: number; headers: Record<string, string>; body: unknown };
} {
  let status = 200;
  let headers: Record<string, string> = {};
  let rawBody = '';
  const res = {
    writableEnded: false,
    writeHead(s: number, h?: Record<string, string>) {
      status = s;
      headers = { ...(h ?? {}) };
      return res;
    },
    end(chunk?: string) {
      if (chunk) rawBody += chunk;
      res.writableEnded = true;
      return res;
    },
  } as unknown as ServerResponse;

  return {
    res,
    result: () => ({
      status,
      headers,
      body: rawBody ? JSON.parse(rawBody) : null,
    }),
  };
}

function findRoute(routes: RouteDefinition[], pathname: string): RouteDefinition | undefined {
  const exact = routes.find((r) => r.kind === 'exact' && r.path === pathname);
  if (exact) return exact;
  return routes.find(
    (r) =>
      r.kind === 'prefix' &&
      (pathname === r.path || pathname.startsWith(`${r.path}/`)),
  );
}

describe('SemVer comparator', () => {
  it('compares stable and prerelease versions accurately', () => {
    expect(isNewerVersion('1.0.0', '1.0.1')).toBe(true);
    expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false);
    expect(isNewerVersion('1.2.0', '1.1.9')).toBe(false);
    expect(isNewerVersion('0.2.2-rc.1', '0.2.2-rc.5')).toBe(true);
    expect(isNewerVersion('0.2.2-rc.5', '0.2.2')).toBe(true);
    expect(isNewerVersion('0.2.2', '0.2.2-rc.5')).toBe(false);
  });
});

describe('Security guards', () => {
  it('auth-gate fails closed when connection is unmounted or throws, and honors admit/requestRejection', () => {
    const req = mockReq({ method: 'GET', url: '/dsh-store/health' });
    expect(createHostAuthGate(() => undefined).check(req)).toMatchObject({ allowed: false, status: 503 });
    expect(
      createHostAuthGate(() => ({
        admit: () => {
          throw new Error('boom');
        },
      })).check(req),
    ).toMatchObject({ allowed: false, status: 403 });
    expect(
      createHostAuthGate(() => ({
        admit: () => ({ rejection: 401 }),
      })).check(req),
    ).toMatchObject({ allowed: false, status: 401 });
    expect(
      createHostAuthGate(() => ({
        admit: () => ({ peer: 'local' }),
      })).check(req),
    ).toEqual({ allowed: true });
    expect(
      createHostAuthGate(() => ({
        requestRejection: () => 403,
      })).check(req),
    ).toMatchObject({ allowed: false, status: 403 });

    // DSH 0.3.0+: webServer passes host-admitted peer directly to handler(req, res, peer)
    expect(
      createHostAuthGate(() => ({
        admit: () => {
          throw new Error('cannot get property "connection.authentication" without inject');
        },
      })).check(req, { id: 'peer-1', principal: { kind: 'owner' }, signal: { aborted: false } }),
    ).toEqual({ allowed: true });

    expect(
      createHostAuthGate(() => undefined).check(req, {
        id: 'peer-2',
        principal: { kind: 'owner' },
        signal: { aborted: true },
      }),
    ).toMatchObject({ allowed: false, status: 401 });
  });

  it('origin-guard enforces JSON Content-Type, Sec-Fetch-Site, and strict Origin === Host', () => {
    expect(
      verifySameOriginPost(
        mockReq({
          method: 'POST',
          url: '/dsh-store/install',
          headers: { origin: 'http://127.0.0.1:3080', 'content-type': 'text/plain' },
        }),
      ).ok,
    ).toBe(false);

    expect(
      verifySameOriginPost(
        mockReq({
          method: 'POST',
          url: '/dsh-store/install',
          headers: {
            origin: 'http://evil.example',
            'content-type': 'application/json',
          },
        }),
      ).ok,
    ).toBe(false);

    expect(
      verifySameOriginPost(
        mockReq({
          method: 'POST',
          url: '/dsh-store/install',
          headers: {
            origin: 'http://127.0.0.1:3080',
            'sec-fetch-site': 'cross-site',
            'content-type': 'application/json',
          },
        }),
      ).ok,
    ).toBe(false);

    expect(
      verifySameOriginPost(
        mockReq({
          method: 'POST',
          url: '/dsh-store/install',
          headers: {
            origin: 'http://127.0.0.1:3080',
            'sec-fetch-site': 'same-origin',
            'content-type': 'application/json; charset=utf-8',
          },
        }),
      ).ok,
    ).toBe(true);
  });

  it('url-policy allows public HTTPS and local loopback HTTP while blocking SSRF targets', () => {
    expect(validateRegistryUrl('https://plugins.deepseek-harness.dev/').ok).toBe(true);
    expect(validateRegistryUrl('http://127.0.0.1:8787').ok).toBe(true);
    expect(validateRegistryUrl('http://localhost:8787').ok).toBe(true);

    expect(validateRegistryUrl('http://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(validateRegistryUrl('http://0.0.0.0:8787').ok).toBe(false);
    expect(validateRegistryUrl('http://user:pass@127.0.0.1:8787').ok).toBe(false);
    expect(validateRegistryUrl('http://example.com').ok).toBe(false);
    expect(validateRegistryUrl('http://192.168.1.10:8787').ok).toBe(false);
    expect(validateRegistryUrl('http://192.168.1.10:8787', { allowInsecurePrivateRegistry: true }).ok).toBe(true);
    expect(validateRegistryUrl('http://127.0.0.1:3080', { selfOrigin: 'http://127.0.0.1:3080' }).ok).toBe(false);
  });

  it('target-policy blocks path traversal, non-catalog installs, flag injection, and protected removals', () => {
    expect(validatePluginSlugPath('dsh-market/dsh-market').ok).toBe(true);
    expect(validatePluginSlugPath('..%2F..%2Fapi%2Finternal').ok).toBe(false);
    expect(validatePluginSlugPath('owner/repo?x=1').ok).toBe(false);

    const catalog: CatalogItem[] = [
      {
        id: 'dshmarket',
        slug: 'dsh-market/dsh-market',
        displayName: 'dshmarket',
        owner: 'dsh-market',
        repo: 'dsh-market',
        npmName: 'dshmarket',
        repoUrl: 'https://github.com/dsh-market/dsh-market',
        latestVersion: '1.88.0',
        latestPublishedAt: 1700000000,
        stars: 100,
        weeklyDownloads: 500,
        category: 'market',
        tags: [],
        tldrZh: null,
        tldrEn: 'Market',
        tldrJa: null,
        description: null,
        harnessCompat: '>=0.2.0',
        cliCommand: 'dsh plugin --profile web add dshmarket',
        hasOverview: true,
        sourceId: 'primary',
      },
      {
        id: 'gh-only',
        slug: 'someone/gh-only',
        displayName: 'gh-only',
        owner: 'someone',
        repo: 'gh-only',
        npmName: null,
        repoUrl: 'https://github.com/someone/gh-only',
        latestVersion: null,
        latestPublishedAt: null,
        stars: 5,
        weeklyDownloads: 0,
        category: 'tools',
        tags: [],
        tldrZh: null,
        tldrEn: null,
        tldrJa: null,
        description: null,
        harnessCompat: null,
        cliCommand: 'dsh plugin --profile web add github:someone/gh-only',
        hasOverview: false,
        sourceId: 'primary',
      },
    ];

    expect(resolveInstallTarget('dshmarket', catalog)).toEqual({
      ok: true,
      packageName: 'dshmarket',
      installSpec: 'dshmarket@1.88.0',
      version: '1.88.0',
    });
    expect(resolveInstallTarget('--evil-flag', catalog)).toMatchObject({ ok: false, status: 400 });
    expect(resolveInstallTarget('unknown-pkg', catalog)).toMatchObject({ ok: false, status: 404 });
    expect(resolveInstallTarget('someone/gh-only', catalog)).toEqual({
      ok: true,
      packageName: 'gh-only',
      installSpec: 'github:someone/gh-only',
      version: null,
    });

    const installed: InstalledPlugin[] = [
      {
        name: 'dshmarket',
        spec: '^1.80.0',
        installedVersion: '1.80.0',
        sourceKind: 'npm',
        removable: true,
        isSelf: false,
        catalogSlug: 'dsh-market/dsh-market',
        displayName: 'dshmarket',
        latestVersion: '1.88.0',
        updateAvailable: true,
        tldrZh: null,
        tldrEn: null,
        tldrJa: null,
      },
      {
        name: 'dsh-store-plugin',
        spec: 'link:/tmp/dev',
        installedVersion: '0.1.0',
        sourceKind: 'link',
        removable: true,
        isSelf: true,
        catalogSlug: null,
        displayName: 'dsh-store-plugin',
        latestVersion: null,
        updateAvailable: false,
        tldrZh: null,
        tldrEn: null,
        tldrJa: null,
      },
    ];

    expect(resolveUpgradeTarget('dshmarket', installed, catalog)).toEqual({
      ok: true,
      packageName: 'dshmarket',
      installSpec: 'dshmarket@1.88.0',
      version: '1.88.0',
    });
    expect(resolveUpgradeTarget('dsh-store-plugin', installed, catalog)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(validateUninstallTarget('@deepseek-ai/dsh-base', installed)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(validateUninstallTarget('dsh-store-plugin', installed, false)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(validateUninstallTarget('dshmarket', installed)).toEqual({
      ok: true,
      packageName: 'dshmarket',
    });
  });
});

describe('Router, RegistryService, Inventory & Coordinator integration', () => {
  it('serves catalog, camelCase detail, installed inventory, favorites, backup, config & install/uninstall lifecycle', async () => {
    const dshHome = makeTempDir('dsh-store-home-');
    const profileDir = join(dshHome, 'profiles', 'web');
    mkdirSync(join(profileDir, 'node_modules', 'dsh-pet'), { recursive: true });
    writeFileSync(
      join(profileDir, 'package.json'),
      JSON.stringify({
        dependencies: {
          '@deepseek-ai/dsh-web-app': '0.2.2-rc.5',
          'dsh-pet': '^0.4.0',
          'dsh-store-plugin': 'link:/workspace/packages/dsh-plugin',
        },
      }),
    );
    writeFileSync(
      join(profileDir, 'node_modules', 'dsh-pet', 'package.json'),
      JSON.stringify({ name: 'dsh-pet', version: '0.4.0' }),
    );

    const stateStore = new StoreStateManager({
      dshHome,
      envRegistryUrl: 'http://127.0.0.1:8787',
    });

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/api/catalog')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'gh:owner/dsh-pet',
                slug: 'owner/dsh-pet',
                display_name: 'dsh-pet',
                owner: 'owner',
                repo: 'dsh-pet',
                npm_package_name: 'dsh-pet',
                latest_version: '0.4.13',
                stars: 42,
                weekly_downloads: 320,
                category: 'fun',
                tags: ['pet'],
                tldr_zh: '桌面宠物',
                tldr_en: 'Desktop pet',
                has_overview: true,
              },
            ],
            total: 1,
            page: 1,
            limit: 50,
            categories: [{ category: 'fun', count: 1 }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/api/plugins/owner/dsh-pet')) {
        return new Response(
          JSON.stringify({
            plugin: {
              slug: 'owner/dsh-pet',
              displayName: 'dsh-pet',
              owner: 'owner',
              repo: 'dsh-pet',
              stars: 42,
              weeklyDownloads: 320,
              latestVersion: '0.4.13',
            },
            sources: [{ sourceType: 'npm', externalId: 'dsh-pet' }],
            latest_version: { version: '0.4.13', harnessCompat: '>=0.2.0', runtime: 'node' },
            versions: [{ version: '0.4.13', harnessCompat: '>=0.2.0', runtime: 'node', publishedAt: 1700000000 }],
            insights: {
              category: 'fun',
              tags: ['pet'],
              tldrZh: '桌面宠物',
              tldrEn: 'Desktop pet',
              overviewZh: '### 核心定位\n这是深度介绍内容。',
              overviewEn: '### Overview\nDetailed AI overview.',
              capabilities: [],
            },
            readmes: { en: '# dsh-pet README', 'zh-CN': '# dsh-pet 中文文档', ja: null },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    };

    const registry = new RegistryService({
      getConfig: () => stateStore.getConfig(),
      getUrlPolicy: () => ({ selfOrigin: 'http://127.0.0.1:3080' }),
      fetchFn: fakeFetch,
    });

    const installedOps: string[] = [];
    const mockStrategy: InstallerStrategy = {
      mode: 'native-plugin-manager',
      async install(spec, _opts, cb) {
        installedOps.push(`install:${spec}`);
        cb.onLog(`installed ${spec}`);
        return { ok: true, exitCode: 0, application: 'applied', restartReason: null };
      },
      async upgrade(pkg, ver, _opts, cb) {
        installedOps.push(`upgrade:${pkg}@${ver}`);
        cb.onLog(`upgraded ${pkg}@${ver}`);
        return { ok: true, exitCode: 0, application: 'restart-required', restartReason: 'Restart needed' };
      },
      async uninstall(pkg, _opts, cb) {
        installedOps.push(`uninstall:${pkg}`);
        cb.onLog(`removed ${pkg}`);
        return { ok: true, exitCode: 0, application: 'applied', restartReason: null };
      },
      async cancel() {},
    };

    const coordinator = new TaskCoordinator(() => mockStrategy);

    const advisor = new PluginAiAdvisor({
      getLlm: () => undefined,
      getDefaultModel: () => undefined,
    });

    const routes = buildStoreRoutes({
      pluginVersion: '0.1.0',
      getProfile: () => ({ name: 'web', dir: profileDir, dshHome }),
      getPluginManager: () => undefined,
      stateStore,
      registry,
      coordinator,
      advisor,
      authGate: createHostAuthGate(() => ({ admit: () => ({ peer: 'test' }) })),
      getUrlPolicy: () => ({ selfOrigin: 'http://127.0.0.1:3080' }),
    });

    // 1. Health check
    const rHealth = mockRes();
    await findRoute(routes, '/dsh-store/health')!.handler(
      mockReq({ method: 'GET', url: '/dsh-store/health' }),
      rHealth.res,
    );
    expect(rHealth.result().status).toBe(200);
    expect(rHealth.result().body).toMatchObject({
      pluginName: 'dsh-store-plugin',
      profileName: 'web',
      installedCount: 2,
      updatableCount: 1,
    });

    // 2. Catalog hydrated with installedVersion & updateAvailable
    const rCat = mockRes();
    await findRoute(routes, '/dsh-store/catalog')!.handler(
      mockReq({ method: 'GET', url: '/dsh-store/catalog' }),
      rCat.res,
    );
    expect(rCat.result().status).toBe(200);
    const catBody = rCat.result().body as { items: CatalogItem[] };
    expect(catBody.items).toHaveLength(1);
    expect(catBody.items[0]).toMatchObject({
      slug: 'owner/dsh-pet',
      installedVersion: '0.4.0',
      updateAvailable: true,
    });

    // 3. Detail prefix route (no trailing slash on prefix registration!)
    const rDet = mockRes();
    await findRoute(routes, '/dsh-store/plugin/owner/dsh-pet')!.handler(
      mockReq({ method: 'GET', url: '/dsh-store/plugin/owner/dsh-pet' }),
      rDet.res,
    );
    expect(rDet.result().status).toBe(200);
    expect(rDet.result().body).toMatchObject({
      slug: 'owner/dsh-pet',
      overviewZh: '### 核心定位\n这是深度介绍内容。',
      readmes: { 'zh-CN': '# dsh-pet 中文文档', en: '# dsh-pet README', ja: null },
    });

    // 4. Slug traversal rejected
    const rTrav = mockRes();
    await findRoute(routes, '/dsh-store/plugin/..%2Fapi')!.handler(
      mockReq({ method: 'GET', url: '/dsh-store/plugin/..%2Fapi' }),
      rTrav.res,
    );
    expect(rTrav.result().status).toBe(400);

    // 5. SSRF config rejected
    const rSsrf = mockRes();
    await findRoute(routes, '/dsh-store/config')!.handler(
      mockReq({
        method: 'POST',
        url: '/dsh-store/config',
        headers: { origin: 'http://127.0.0.1:3080', 'content-type': 'application/json' },
        body: { registryUrl: 'http://169.254.169.254' },
      }),
      rSsrf.res,
    );
    expect(rSsrf.result().status).toBe(400);

    // 6. Upgrade route triggers coordinator
    const rUpg = mockRes();
    await findRoute(routes, '/dsh-store/upgrade')!.handler(
      mockReq({
        method: 'POST',
        url: '/dsh-store/upgrade',
        headers: { origin: 'http://127.0.0.1:3080', 'content-type': 'application/json' },
        body: { name: 'dsh-pet' },
      }),
      rUpg.res,
    );
    expect(rUpg.result().status).toBe(202);
    await new Promise((r) => setTimeout(r, 20));
    expect(installedOps).toEqual(['upgrade:dsh-pet@0.4.13']);

    // 7. Inventory excludes official @deepseek-ai/dsh-web-app
    const inv = await readInstalledPlugins({ profileDir, catalog: catBody.items });
    expect(inv.map((i) => i.name)).toEqual(['dsh-pet', 'dsh-store-plugin']);

    // 8. Backup validate endpoint
    const rVal = mockRes();
    await findRoute(routes, '/dsh-store/backup/validate')!.handler(
      mockReq({
        method: 'POST',
        url: '/dsh-store/backup/validate',
        headers: { origin: 'http://127.0.0.1:3080', 'content-type': 'application/json' },
        body: {
          version: 1,
          exportedAt: new Date().toISOString(),
          profile: 'web',
          plugins: [{ name: 'dsh-pet', spec: '^0.4.0', version: '0.4.0' }],
          favorites: ['owner/dsh-pet'],
        },
      }),
      rVal.res,
    );
    expect(rVal.result().status).toBe(200);
    expect(rVal.result().body).toMatchObject({
      valid: true,
      pluginsTotal: 1,
      favoritesCount: 1,
      alreadyInstalled: ['dsh-pet'],
    });

    // 9. AI Search route (local fallback when no LLM attached)
    const rAiSearch = mockRes();
    await findRoute(routes, '/dsh-store/ai/search')!.handler(
      mockReq({
        method: 'POST',
        url: '/dsh-store/ai/search',
        headers: { origin: 'http://127.0.0.1:3080', 'content-type': 'application/json' },
        body: { query: 'desktop pet', lang: 'zh' },
      }),
      rAiSearch.res,
    );
    expect(rAiSearch.result().status).toBe(200);
    expect(
      (rAiSearch.result().body as { items: Array<{ item: CatalogItem }> }).items[0]?.item.slug,
    ).toBe('owner/dsh-pet');
  });
});

describe('Permission scanner, AI advisor, Backup validator, and Restart guard', () => {
  const sampleThemeItem: CatalogItem = {
    id: '1',
    slug: 'alice/dsh-theme-nord',
    displayName: 'dsh-theme-nord',
    owner: 'alice',
    repo: 'dsh-theme-nord',
    npmName: 'dsh-theme-nord',
    repoUrl: 'https://github.com/alice/dsh-theme-nord',
    latestVersion: '1.0.0',
    latestPublishedAt: 1700000000,
    stars: 80,
    weeklyDownloads: 120,
    category: 'themes',
    tags: ['theme', 'nord', 'dark'],
    tldrZh: '极简北欧深色主题',
    tldrEn: 'Nord dark theme for DSH',
    tldrJa: null,
    description: null,
    harnessCompat: '>=0.2.0',
    cliCommand: 'dsh plugin add dsh-theme-nord',
    hasOverview: false,
    sourceId: 'primary',
  };

  const sampleDbItem: CatalogItem = {
    id: '2',
    slug: 'bob/dsh-mcp-postgres',
    displayName: 'dsh-mcp-postgres',
    owner: 'bob',
    repo: 'dsh-mcp-postgres',
    npmName: 'dsh-mcp-postgres',
    repoUrl: 'https://github.com/bob/dsh-mcp-postgres',
    latestVersion: '2.1.0',
    latestPublishedAt: 1700000000,
    stars: 150,
    weeklyDownloads: 400,
    category: 'mcp',
    tags: ['postgres', 'sql', 'database'],
    tldrZh: 'PostgreSQL 数据库查询插件',
    tldrEn: 'Query PostgreSQL databases via MCP',
    tldrJa: null,
    description: null,
    harnessCompat: '>=0.2.0',
    cliCommand: 'dsh plugin add dsh-mcp-postgres',
    hasOverview: true,
    sourceId: 'primary',
  };

  it('classifies low, medium, and high risk plugin permissions accurately', () => {
    const low = scanPluginPermissions({
      item: sampleThemeItem,
      readmeText: '# Simple Theme\nPure CSS dark theme for DSH UI.',
    });
    expect(low.riskLevel).toBe('low');
    expect(low.hasBuildScripts).toBe(false);

    const med = scanPluginPermissions({
      item: sampleDbItem,
      readmeText: '# Weather Tool\nCalls https://api.weather.example via fetch and reads local workspace files',
    });
    expect(med.riskLevel).toBe('medium');
    expect(med.networkAccess).toBe(true);
    expect(med.readsFiles).toBe(true);

    const high = scanPluginPermissions({
      item: sampleDbItem,
      readmeText: '# Shell Runner\nUses child_process to run bash scripts.',
      pkgJson: { scripts: { postinstall: 'node setup.js' } },
    });
    expect(high.riskLevel).toBe('high');
    expect(high.runsCommands).toBe(true);
    expect(high.hasBuildScripts).toBe(true);
  });

  it('pre-ranks semantic candidates and runs AI advisor with host LLM or fallback', async () => {
    const items: CatalogItem[] = [sampleThemeItem, sampleDbItem];

    const ranked = preRankCandidates(items, '我想查 postgres 数据库', 5);
    expect(ranked[0]?.slug).toBe('bob/dsh-mcp-postgres');

    // Fallback mode (no host LLM)
    const fallbackAdvisor = new PluginAiAdvisor({
      getLlm: () => undefined,
      getDefaultModel: () => undefined,
    });
    const fbRes = await fallbackAdvisor.aiSearch({ query: 'nord theme', catalog: items, lang: 'zh' });
    expect(fbRes.mode).toBe('local-fallback');
    expect(fbRes.items[0]?.item.slug).toBe('alice/dsh-theme-nord');

    // Mock host LLM mode
    const llmAdvisor = new PluginAiAdvisor({
      getDefaultModel: () => ({
        getSelection: () => ({ provider: 'deepseek', model: 'deepseek-chat' }),
      }),
      getLlm: () => ({
        stream() {
          return (async function* () {
            yield {
              type: 'text-delta',
              text: JSON.stringify({
                picks: [{ slug: 'bob/dsh-mcp-postgres', reason: '直接支持 PostgreSQL SQL 查询' }],
              }),
            };
          })();
        },
      }),
    });
    const aiRes = await llmAdvisor.aiSearch({ query: '查数据库', catalog: items, lang: 'zh' });
    expect(aiRes.mode).toBe('host-llm');
    expect(aiRes.modelUsed).toBe('deepseek/deepseek-chat');
    expect(aiRes.items[0]).toMatchObject({
      item: { slug: 'bob/dsh-mcp-postgres' },
      reason: '直接支持 PostgreSQL SQL 查询',
    });
  });

  it('validates backup manifests against installed plugins and catalog', () => {
    expect(validateBackupManifest({ raw: null, installed: [], catalog: [] }).valid).toBe(false);
    expect(validateBackupManifest({ raw: {}, installed: [], catalog: [] }).valid).toBe(false);
    expect(
      validateBackupManifest({
        raw: {
          version: 1,
          plugins: [{ name: 'dsh-theme-nord' }, { name: 'unknown-pkg' }],
          favorites: ['alice/dsh-theme-nord'],
        },
        installed: [],
        catalog: [sampleThemeItem, sampleDbItem],
      }),
    ).toMatchObject({
      valid: true,
      pluginsTotal: 2,
      favoritesCount: 1,
      missingInstallable: [{ name: 'dsh-theme-nord', installId: 'dsh-theme-nord' }],
      missingUnavailable: ['unknown-pkg'],
    });
  });

  it('guards restart capability against disabled flag', () => {
    expect(inspectRestartCapability(false).available).toBe(false);
    expect(inspectRestartCapability(true).available).toBe(true);
  });

  it('detects store self-update from static registry manifest and falls back to npm/GitHub', async () => {
    resetSelfUpdateCache();
    const resNew = await checkSelfUpdate({
      currentVersion: '0.1.0',
      registryUrl: 'https://deepseek.guide',
      force: true,
      fetchFn: async (input) => {
        if (String(input).endsWith('/data/plugin-latest.json')) {
          return new Response(
            JSON.stringify({
              version: '0.2.0',
              tgzUrl:
                'https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz',
              notesZh: '新增自检更新',
            }),
            { status: 200 },
          );
        }
        return new Response('', { status: 404 });
      },
    });
    expect(resNew.updateAvailable).toBe(true);
    expect(resNew.latestVersion).toBe('0.2.0');
    expect(resNew.source).toBe('registry');
    expect(resNew.notesZh).toBe('新增自检更新');

    // Already on latest
    resetSelfUpdateCache();
    const resSame = await checkSelfUpdate({
      currentVersion: '0.2.0',
      registryUrl: 'https://deepseek.guide',
      force: true,
      fetchFn: async () => new Response(JSON.stringify({ version: '0.2.0' }), { status: 200 }),
    });
    expect(resSame.updateAvailable).toBe(false);

    // Fallback to raw GitHub package.json when registry & npm return 404
    resetSelfUpdateCache();
    const resGh = await checkSelfUpdate({
      currentVersion: '0.2.0',
      registryUrl: 'https://deepseek.guide',
      force: true,
      fetchFn: async (input) => {
        if (String(input).includes('raw.githubusercontent.com')) {
          return new Response(JSON.stringify({ version: '0.3.0' }), { status: 200 });
        }
        return new Response('', { status: 404 });
      },
    });
    expect(resGh.updateAvailable).toBe(true);
    expect(resGh.source).toBe('github');
    expect(resGh.latestVersion).toBe('0.3.0');
  });

  it('evaluates DSH NativePluginManagerStrategy failure, cancellation, pendingBuilds, and success accurately', async () => {
    const logs: string[] = [];
    const cb = { onPhase: () => {}, onLog: (l: string) => logs.push(l) };

    const stratNotBundle = new NativePluginManagerStrategy(() => ({
      installBundle: async () => ({
        application: 'failed',
        error: { code: 'not-bundle' },
      }),
    }));
    const res1 = await stratNotBundle.install('github:someone/not-a-dsh-bundle', { requestId: 'r1', region: 'global' }, cb);
    expect(res1.ok).toBe(false);
    expect(res1.error).toContain('dsh.bundle');

    const stratPendingBuilds = new NativePluginManagerStrategy(() => ({
      installBundle: async () => ({
        application: 'failed',
        pendingBuilds: [{ name: 'esbuild' }, 'better-sqlite3'],
        packageResult: { exitCode: 1, output: 'ERR_PNPM_IGNORED_BUILDS' },
      }),
    }));
    const res2 = await stratPendingBuilds.install('github:someone/ts-plugin', { requestId: 'r2', region: 'global' }, cb);
    expect(res2.ok).toBe(false);
    expect(res2.error).toContain('esbuild, better-sqlite3');
    expect(res2.error).toContain('allowBuilds');

    const stratCancel = new NativePluginManagerStrategy(() => ({
      installBundle: async () => ({ application: 'cancelled' }),
    }));
    const res3 = await stratCancel.install('github:someone/plugin', { requestId: 'r3', region: 'global' }, cb);
    expect(res3.ok).toBe(false);
    expect(res3.cancelled).toBe(true);

    const stratOk = new NativePluginManagerStrategy(() => ({
      installBundle: async () => ({
        application: 'restart-required',
        restartReason: 'bundle-added',
      }),
    }));
    const res4 = await stratOk.install('github:someone/good-plugin', { requestId: 'r4', region: 'global' }, cb);
    expect(res4).toEqual({
      ok: true,
      exitCode: 0,
      application: 'restart-required',
      restartReason: 'bundle-added',
    });
  });

  it('extracts GitHub spec keys and matches GitHub-installed plugins back to catalog items', async () => {
    expect(extractGithubSpecKey('github:Alice/My-Plugin#deadbeef')).toEqual({
      repoKey: 'alice/my-plugin',
      fullKey: 'alice/my-plugin',
    });
    expect(extractGithubSpecKey('https://github.com/Alice/Mono.git#abc123&path:/packages/sub')).toEqual({
      repoKey: 'alice/mono',
      fullKey: 'alice/mono/packages/sub',
    });

    const dshHome = makeTempDir('dsh-gh-inv-');
    const profileDir = join(dshHome, 'profiles', 'web');
    mkdirSync(join(profileDir, 'node_modules', 'my-gh-theme'), { recursive: true });
    writeFileSync(
      join(profileDir, 'package.json'),
      JSON.stringify({
        dependencies: {
          'my-gh-theme': 'github:alice/dsh-theme-gh#0123456789abcdef',
        },
      }),
    );
    writeFileSync(
      join(profileDir, 'node_modules', 'my-gh-theme', 'package.json'),
      JSON.stringify({ name: 'my-gh-theme', version: '1.2.0' }),
    );

    const catalog: CatalogItem[] = [
      {
        ...sampleThemeItem,
        slug: 'alice/dsh-theme-gh',
        displayName: 'dsh-theme-gh',
        owner: 'alice',
        repo: 'dsh-theme-gh',
        npmName: null,
        tldrZh: 'GitHub 专属深色主题',
      },
    ];

    const inv = await readInstalledPlugins({ profileDir, catalog });
    expect(inv).toHaveLength(1);
    expect(inv[0]).toMatchObject({
      name: 'my-gh-theme',
      sourceKind: 'github',
      installedVersion: '1.2.0',
      catalogSlug: 'alice/dsh-theme-gh',
      tldrZh: 'GitHub 专属深色主题',
    });
  });
});
