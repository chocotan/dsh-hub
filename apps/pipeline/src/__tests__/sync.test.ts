import type { EnrichQueueMessage, SyncQueueMessage } from '@dsh/core';
import { getPluginDetailBySlug } from '@dsh/db';
import { createInMemoryD1 } from '@dsh/db/testing';
import { describe, expect, it } from 'vitest';
import type { FetchFn } from '../http.js';
import { PermanentSourceError, RateLimitError } from '../http.js';
import { handleInternalRequest } from '../internal-api.js';
import { GitHubSourceAdapter } from '../sources/github.js';
import { NpmSourceAdapter } from '../sources/npm.js';
import {
  discoverFromAwesomeList,
  discoverFromMcpRegistry,
} from '../sources/registry-seeds.js';
import {
  runIncrementalRefreshCron,
  runMultiSourceDiscoveryCron,
} from '../sync/scheduler.js';
import { SyncService } from '../sync/sync-service.js';

function createFixtureFetch(): FetchFn {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';

    // 1. GitHub GraphQL
    if (url === 'https://api.github.com/graphql') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        variables?: { owner: string; name: string };
      };
      if (body.variables?.name === 'rate-limited') {
        return new Response('rate limited', {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 120) },
        });
      }
      return Response.json(
        {
          data: {
            repository: {
              databaseId: 888001,
              name: body.variables?.name ?? 'servers',
              owner: { login: body.variables?.owner ?? 'modelcontextprotocol' },
              url: `https://github.com/${body.variables?.owner}/${body.variables?.name}`,
              homepageUrl: 'https://modelcontextprotocol.io',
              description: 'GitHub authoritative description for multi-source MCP server',
              stargazerCount: 4200,
              forkCount: 350,
              isArchived: false,
              isFork: false,
              pushedAt: '2026-11-01T10:00:00Z',
              licenseInfo: { spdxId: 'MIT' },
              defaultBranchRef: {
                name: 'main',
                target: { oid: 'abcdef1234567890' },
              },
              releases: {
                nodes: [
                  {
                    tagName: 'v1.5.0',
                    isPrerelease: false,
                    isDraft: false,
                    publishedAt: '2026-11-01T09:00:00Z',
                    description: '## Release 1.5.0\n- Verified multi-source merge',
                    tagCommit: { oid: 'abcdef1234567890' },
                  },
                ],
              },
              refs: { nodes: [] },
            },
          },
        },
        { headers: { 'x-ratelimit-remaining': '4900' } },
      );
    }

    // 2. GitHub non-recursive directory tree
    if (url.includes('/git/trees/')) {
      return Response.json(
        {
          tree: [
            { path: 'package.json', type: 'blob', sha: '1' },
            { path: 'README.md', type: 'blob', sha: '2' },
          ],
        },
        { headers: { 'x-ratelimit-remaining': '4899' } },
      );
    }

    // 3. Raw files from GitHub
    if (url.endsWith('/package.json')) {
      return new Response(
        JSON.stringify({
          name: '@modelcontextprotocol/server-multi',
          version: '1.5.0',
          bin: { 'server-multi': './dist/index.js' },
          dependencies: { '@modelcontextprotocol/sdk': '^1.0.0' },
        }),
        { status: 200 },
      );
    }
    if (url.endsWith('/README.md') && url.includes('awesome-mcp')) {
      return new Response(
        '# Awesome MCP\n- [Multi](https://github.com/modelcontextprotocol/servers/tree/main/src/multi)\n- [NPM](https://www.npmjs.com/package/@modelcontextprotocol/server-multi)',
        { status: 200, headers: { etag: '"aw-1"' } },
      );
    }
    if (url.endsWith('/README.md')) {
      return new Response('# Server Multi\n\nA multi-source MCP plugin.', { status: 200 });
    }

    // 4. npm Registry HEAD / GET / downloads
    if (url.startsWith('https://registry.npmjs.org/@modelcontextprotocol%2Fserver-multi')) {
      if (method === 'HEAD') return new Response(null, { status: 200 });
      return Response.json(
        {
          name: '@modelcontextprotocol/server-multi',
          description: 'Short npm desc that should lose to GitHub desc',
          homepage: 'https://npm.fallback.example',
          license: 'MIT',
          'dist-tags': { latest: '1.5.0' },
          time: { '1.5.0': '2026-11-01T09:30:00Z' },
          repository: {
            url: 'https://github.com/modelcontextprotocol/servers.git',
            directory: 'src/multi',
          },
          versions: {
            '1.5.0': {
              version: '1.5.0',
              bin: { 'server-multi': 'dist/index.js' },
              dependencies: { '@modelcontextprotocol/sdk': '^1.0.0' },
            },
          },
        },
        { headers: { etag: '"npm-etag-1"' } },
      );
    }
    if (url.startsWith('https://api.npmjs.org/downloads/point/last-week/')) {
      return Response.json({ downloads: 28500 });
    }

    // 5. PyPI JSON
    if (url.startsWith('https://pypi.org/pypi/mcp-server-multi/json')) {
      if (method === 'HEAD') return new Response(null, { status: 200 });
      return Response.json(
        {
          info: {
            name: 'mcp-server-multi',
            version: '1.5.0',
            summary: 'Short PyPI summary that should lose to GitHub desc',
            project_urls: {
              Source: 'https://github.com/modelcontextprotocol/servers/tree/main/src/multi',
            },
            requires_dist: ['mcp>=1.2.0'],
          },
          releases: {
            '1.5.0': [{ upload_time_iso_8601: '2026-11-01T09:45:00Z', yanked: false }],
          },
        },
        { headers: { etag: '"pypi-etag-1"' } },
      );
    }

    // 6. MCP Registry JSON
    if (url === 'https://registry.example/v0/servers') {
      return Response.json({
        servers: [
          {
            repository: {
              url: 'https://github.com/modelcontextprotocol/servers',
              subfolder: 'src/multi',
            },
            packages: [{ registry_name: 'npm', name: '@modelcontextprotocol/server-multi' }],
          },
        ],
      });
    }

    return new Response('Not Found', { status: 404 });
  };
}

describe('Milestone 2: Multi-source conflict merge, Monorepo subpath, and Scheduler', () => {
  it('merges GitHub + npm + PyPI snapshots for the same Monorepo plugin respecting precedence rules', async () => {
    const { d1 } = createInMemoryD1();
    const enqueued: EnrichQueueMessage[] = [];
    const fetchFn = createFixtureFetch();
    const now = 1770000000;

    const service = new SyncService({
      d1,
      enrichQueue: {
        async send(body) {
          enqueued.push(body);
        },
      },
      githubToken: 'test-token',
      fetchFn,
    });

    // Step A: Sync via GitHub monorepo subpath (auto-discovers companion npm package via package.json!)
    const first = await service.syncMessage(
      {
        pluginId: 'gh/modelcontextprotocol/servers/src/multi',
        sourceType: 'github',
        externalId: 'modelcontextprotocol/servers#src/multi',
        subpath: 'src/multi',
        priority: 50,
        enqueuedAt: now,
      },
      now,
    );

    expect(first.status).toBe('updated');
    expect(first.enqueuedEnrich).toBe(true);
    expect(enqueued).toHaveLength(1);

    // Step B: Sync the PyPI companion package pointing to the same monorepo subpath
    const second = await service.syncMessage(
      {
        pluginId: 'gh/modelcontextprotocol/servers/src/multi',
        sourceType: 'pypi',
        externalId: 'mcp-server-multi',
        subpath: 'src/multi',
        priority: 50,
        force: true,
        enqueuedAt: now + 10,
      },
      now + 10,
    );
    expect(second.status).toBe('updated');

    const detail = await getPluginDetailBySlug(d1, 'modelcontextprotocol/servers/src/multi');
    expect(detail).not.toBeNull();
    // Conflict precedence: GitHub wins description & homepage & stars
    expect(detail?.plugin.description).toBe(
      'GitHub authoritative description for multi-source MCP server',
    );
    expect(detail?.plugin.homepageUrl).toBe('https://modelcontextprotocol.io');
    expect(detail?.plugin.stars).toBe(4200);
    // npm weekly_downloads preserved independently alongside stars
    expect(detail?.plugin.weeklyDownloads).toBe(28500);
    expect(detail?.plugin.subpath).toBe('src/multi');
    expect(detail?.sources.map((s) => s.sourceType).sort()).toEqual(['github', 'npm', 'pypi']);

    // Merged version 1.5.0 retains GitHub tag/commit/releaseNotes + verified npm npx + PyPI uvx
    const v150 = detail?.versions.find((v) => v.version === '1.5.0');
    expect(v150?.gitTag).toBe('v1.5.0');
    expect(v150?.commitSha).toBe('abcdef1234567890');
    expect(v150?.releaseNotes).toContain('Verified multi-source merge');
    expect(v150?.packageVerified).toBe(true);
    expect(v150?.installSnippets.npx).toBe('npx -y @modelcontextprotocol/server-multi@1.5.0');
    expect(v150?.installSnippets.uvx).toBe('uvx mcp-server-multi==1.5.0');
    expect(detail?.plugin.searchKey).toContain('@modelcontextprotocol/server-multi');
    expect(detail?.plugin.searchKey).toContain('mcp-server-multi');

    // Step C: Re-syncing unchanged GitHub commit short-circuits without re-enqueuing AI
    const shortCircuit = await service.syncMessage(
      {
        pluginId: 'gh/modelcontextprotocol/servers/src/multi',
        sourceType: 'github',
        externalId: 'modelcontextprotocol/servers#src/multi',
        subpath: 'src/multi',
        priority: 50,
        enqueuedAt: now + 60,
      },
      now + 60,
    );
    expect(shortCircuit.status).toBe('short_circuited');
    expect(shortCircuit.enqueuedEnrich).toBe(false);
  });

  it('throws RateLimitError when GitHub API rate limit is exhausted', async () => {
    const { d1 } = createInMemoryD1();
    const service = new SyncService({
      d1,
      githubToken: 'test-token',
      fetchFn: createFixtureFetch(),
    });

    await expect(
      service.syncMessage({
        pluginId: 'gh/acme/rate-limited',
        sourceType: 'github',
        externalId: 'acme/rate-limited',
        priority: 10,
        enqueuedAt: 1770000000,
      }),
    ).rejects.toBeInstanceOf(RateLimitError);
  });

  it('discovers candidates from Awesome List & MCP Registry seeds and respects cron lease', async () => {
    const { d1 } = createInMemoryD1();
    const fetchFn = createFixtureFetch();
    const now = 1770000000;

    const aw = await discoverFromAwesomeList('punkpeye/awesome-mcp', { fetchFn });
    expect(aw.candidates).toHaveLength(2);

    const reg = await discoverFromMcpRegistry('https://registry.example/v0/servers', { fetchFn });
    expect(reg.candidates).toHaveLength(2);

    await d1
      .prepare(
        `INSERT INTO discovery_seeds (id, source_type, target, enabled, created_at) VALUES (?, ?, ?, 1, ?)`,
      )
      .bind('seed-aw', 'awesome-list', 'punkpeye/awesome-mcp', now)
      .run();

    const sent: SyncQueueMessage[] = [];
    const queue = {
      async send(body: SyncQueueMessage) {
        sent.push(body);
      },
      async sendBatch(msgs: Iterable<{ body: SyncQueueMessage }>) {
        for (const m of msgs) sent.push(m.body);
      },
    };

    const count = await runMultiSourceDiscoveryCron({ d1, syncQueue: queue, fetchFn }, now);
    expect(count).toBe(2);
    expect(sent).toHaveLength(2);

    // Refresh cron with 0 due plugins returns 0
    const refreshed = await runIncrementalRefreshCron({ d1, syncQueue: queue, fetchFn }, now);
    expect(refreshed).toBe(0);
  });

  it('rejects non-dsh.bundle npm noise packages when requireDshBundle=true', async () => {
    const npm = new NpmSourceAdapter();
    const noiseFetch: FetchFn = async () =>
      Response.json({
        name: 'random-deepseek-sdk',
        'dist-tags': { latest: '1.0.0' },
        versions: { '1.0.0': { version: '1.0.0' } },
      });

    await expect(
      npm.fetchSnapshot('random-deepseek-sdk', { fetchFn: noiseFetch, requireDshBundle: true }),
    ).rejects.toBeInstanceOf(PermanentSourceError);
  });

  it('splits unscoped bulk downloads and scoped single downloads to avoid npm 400 error', async () => {
    const npm = new NpmSourceAdapter();
    const seenUrls: string[] = [];
    const fetchFn: FetchFn = async (input) => {
      const url = input.toString();
      seenUrls.push(url);
      if (url.includes('dshmarket,dsh-pet')) {
        return Response.json({
          dshmarket: { downloads: 165000 },
          'dsh-pet': { downloads: 46000 },
        });
      }
      if (url.includes('@acme%2Fdsh-tool')) {
        return Response.json({ downloads: 9900 });
      }
      return new Response('Bad Request', { status: 400 });
    };

    const res = await npm.fetchBulkWeeklyDownloads(
      ['dshmarket', 'dsh-pet', '@acme/dsh-tool'],
      { fetchFn },
    );
    expect(res.get('dshmarket')).toBe(165000);
    expect(res.get('dsh-pet')).toBe(46000);
    expect(res.get('@acme/dsh-tool')).toBe(9900);
    // Scoped package was NEVER bundled into the unscoped bulk request
    expect(seenUrls.some((u) => u.includes(',') && u.includes('@'))).toBe(false);
  });

  it('discovers wild DSH plugins via GitHub Code Search (with subpath extraction), npm recency search, and POST /api/internal/discover', async () => {
    const gh = new GitHubSourceAdapter();
    const npm = new NpmSourceAdapter();

    const codeFetch: FetchFn = async (input) => {
      const url = input.toString();
      if (url.includes('/search/code')) {
        return Response.json({
          items: [
            { path: 'cordis.patch.yml', repository: { full_name: 'alice/wild-dsh', fork: false, archived: false } },
            { path: 'packages/ext/cordis.patch.yml', repository: { full_name: 'bob/mono', fork: false, archived: false } },
            { path: 'tests/fixtures/cordis.patch.yml', repository: { full_name: 'bob/mono', fork: false, archived: false } },
          ],
        });
      }
      if (url.includes('registry.npmjs.org/-/v1/search')) {
        expect(url).toContain('maintenance=1.0');
        return Response.json({
          objects: [
            { package: { name: 'dsh-brand-new', date: '2026-12-11T00:00:00.000Z' } },
            { package: { name: 'dsh-ancient', date: '2024-01-01T00:00:00.000Z' } },
          ],
        });
      }
      return new Response('Not Found', { status: 404 });
    };

    const codeHits = await gh.discoverByCodeSearch('filename:cordis.patch.yml', {
      fetchFn: codeFetch,
      githubToken: 'tok',
    });
    expect(codeHits).toEqual([
      { sourceType: 'github', externalId: 'alice/wild-dsh' },
      { sourceType: 'github', externalId: 'bob/mono#packages/ext', subpath: 'packages/ext' },
    ]);
    // Without token, code search safely no-ops
    expect(await gh.discoverByCodeSearch('filename:cordis.patch.yml', { fetchFn: codeFetch })).toEqual([]);

    const recentNpm = await npm.discoverRecentByQuery(
      'dsh',
      { fetchFn: codeFetch },
      { publishedAfter: Math.floor(Date.parse('2026-12-01T00:00:00Z') / 1000) },
    );
    expect(recentNpm).toEqual([{ sourceType: 'npm', externalId: 'dsh-brand-new' }]);

    // Trigger via POST /api/internal/discover
    const { d1 } = createInMemoryD1();
    await d1.prepare(`DELETE FROM discovery_seeds`).run();
    await d1
      .prepare(
        `INSERT INTO discovery_seeds (id, source_type, target, enabled, created_at)
         VALUES ('s-code', 'github-code', 'filename:cordis.patch.yml', 1, 1770000000),
                ('s-npm', 'npm-search', 'dsh', 1, 1770000000)`,
      )
      .run();

    const sent: SyncQueueMessage[] = [];
    const req = new Request('https://pipeline.internal/api/internal/discover', {
      method: 'POST',
      headers: { Authorization: 'Bearer secret-admin' },
    });
    const res = await handleInternalRequest(
      req,
      {
        d1,
        adminToken: 'secret-admin',
        githubToken: 'tok',
        fetchFn: codeFetch,
        syncQueue: {
          async send(m) { sent.push(m); },
          async sendBatch(batch) { for (const x of batch) sent.push(x.body); },
        },
      },
      1797000000,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; enqueued: number; perSeed: unknown[] };
    expect(body.status).toBe('discovered');
    expect(body.enqueued).toBe(4);
    expect(body.perSeed).toHaveLength(2);
    expect(sent).toHaveLength(4);
  });
});
