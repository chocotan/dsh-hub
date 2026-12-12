import { mergePluginSnapshots } from '@dsh/core';
import { describe, expect, it } from 'vitest';
import {
  claimDuePluginsForSync,
  getPluginDetailBySlug,
  ingestPluginSnapshot,
  savePluginInsights,
  searchPlugins,
  upsertMergedPlugin,
} from '../index.js';
import { createInMemoryD1 } from '../test-helpers.js';

describe('@dsh/db D1 schema, search ranking, and ingest safeguards', () => {
  it('ranks exact > prefix > substring matches and sorts ties by stars DESC', async () => {
    const { d1 } = createInMemoryD1();
    const now = 1770000000;

    await upsertMergedPlugin(
      d1,
      mergePluginSnapshots([
        {
          sourceType: 'github',
          externalId: 'acme/git',
          externalUrl: 'https://github.com/acme/git',
          displayName: 'git',
          owner: 'acme',
          repo: 'git',
          githubRepoId: 1,
          stars: 50,
          versions: [
            {
              sourceType: 'github',
              version: '1.0.0',
              publishedAt: now,
              runtime: 'node',
              packageVerified: false,
              installSnippets: { git: 'git clone https://github.com/acme/git' },
            },
          ],
        },
      ]),
      { now },
    );

    await upsertMergedPlugin(
      d1,
      mergePluginSnapshots([
        {
          sourceType: 'github',
          externalId: 'acme/git-tools',
          externalUrl: 'https://github.com/acme/git-tools',
          displayName: 'git-tools',
          owner: 'acme',
          repo: 'git-tools',
          githubRepoId: 2,
          stars: 500,
          versions: [
            {
              sourceType: 'github',
              version: '1.0.0',
              publishedAt: now,
              runtime: 'node',
              packageVerified: false,
              installSnippets: { git: 'git clone https://github.com/acme/git-tools' },
            },
          ],
        },
      ]),
      { now },
    );

    await upsertMergedPlugin(
      d1,
      mergePluginSnapshots([
        {
          sourceType: 'github',
          externalId: 'acme/awesome-git-helper',
          externalUrl: 'https://github.com/acme/awesome-git-helper',
          displayName: 'awesome-git-helper',
          owner: 'acme',
          repo: 'awesome-git-helper',
          githubRepoId: 3,
          stars: 9000,
          versions: [
            {
              sourceType: 'github',
              version: '1.0.0',
              publishedAt: now,
              runtime: 'python',
              packageVerified: false,
              installSnippets: { git: 'git clone https://github.com/acme/awesome-git-helper' },
            },
          ],
        },
      ]),
      { now },
    );

    const res = await searchPlugins(d1, { q: 'git', page: 1, limit: 10 });
    expect(res.total).toBe(3);
    expect(res.items.map((i) => i.display_name)).toEqual([
      'git', // Rank 1 exact display_name match beats 9000 stars substring
      'git-tools', // Rank 2 prefix match
      'awesome-git-helper', // Rank 3 substring match
    ]);

    const pyOnly = await searchPlugins(d1, { q: 'git', runtime: 'python', page: 1, limit: 10 });
    expect(pyOnly.items.map((i) => i.display_name)).toEqual(['awesome-git-helper']);
  });

  it('enforces optimistic lock (409), 60s cooldown (429), and Tier 4 backfill on ingest', async () => {
    const { d1 } = createInMemoryD1();
    const t0 = 1770001000;

    const first = await ingestPluginSnapshot(
      d1,
      {
        plugin: {
          id: 'gh/acme/local-probed',
          slug: 'acme/local-probed',
          display_name: 'local-probed',
          owner: 'acme',
          repo: 'local-probed',
          subpath: '',
          default_branch: 'main',
          stars: 120,
          forks: 10,
          weekly_downloads: 0,
          last_commit_sha: 'sha-111',
          status: 'active',
        },
        versions: [
          {
            version: 'v0.1.0',
            commit_sha: 'sha-111',
            published_at: t0,
            runtime: 'unknown',
            package_verified: false,
            install_snippets: { git: 'git clone https://github.com/acme/local-probed' },
          },
        ],
        insights: {
          context_hash: 'hash-11111111',
          audited_commit_sha: 'sha-111',
          prompt_version: 'local-v1',
          category: 'coding',
          tags: ['mcp', 'git'],
          tldr_zh: '本地探测的编码插件',
          tldr_en: 'Locally probed coding plugin',
          use_cases: [
            { title_zh: '代码分析', title_en: 'Code analysis', desc_zh: '静态扫描', desc_en: 'Static scan' },
          ],
          capabilities: [{ tool_name: 'scan_repo', desc_zh: '扫描仓库', desc_en: 'Scan repo' }],
          security_level: 'low',
          permissions: ['fs_read'],
          security_note_zh: '仅读取文件',
          security_note_en: 'Read-only filesystem access',
          inferred_runtime: 'node',
          inferred_install: { cli: 'dsh plugin add acme/local-probed' },
        },
        force: false,
      },
      t0,
    );
    expect(first.ok).toBe(true);

    // Tier 4 fallback should have backfilled runtime='node' and cli snippet onto version 0.1.0
    const detail = await getPluginDetailBySlug(d1, 'acme/local-probed');
    expect(detail?.selectedVersion?.runtime).toBe('node');
    expect(detail?.selectedVersion?.installSnippets.cli).toBe('dsh plugin add acme/local-probed');
    expect(detail?.insights?.enrichmentSource).toBe('local-agent');

    // Optimistic lock mismatch -> 409
    const conflict = await ingestPluginSnapshot(
      d1,
      {
        plugin: {
          id: 'gh/acme/local-probed',
          slug: 'acme/local-probed',
          display_name: 'local-probed',
          subpath: '',
          default_branch: 'main',
          stars: 120,
          forks: 10,
          weekly_downloads: 0,
          status: 'active',
        },
        expected_commit_sha: 'sha-WRONG',
        force: false,
      },
      t0 + 100,
    );
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) expect(conflict.status).toBe(409);

    // Cooldown violation within 60s -> 429
    const cooldown = await ingestPluginSnapshot(
      d1,
      {
        plugin: {
          id: 'gh/acme/local-probed',
          slug: 'acme/local-probed',
          display_name: 'local-probed',
          subpath: '',
          default_branch: 'main',
          stars: 120,
          forks: 10,
          weekly_downloads: 0,
          status: 'active',
        },
        expected_commit_sha: 'sha-111',
        force: false,
      },
      t0 + 20,
    );
    expect(cooldown.ok).toBe(false);
    if (!cooldown.ok) {
      expect(cooldown.status).toBe(429);
      expect(cooldown.retryAfterSec).toBe(40);
    }

    // Force bypasses cooldown & lock
    const forced = await ingestPluginSnapshot(
      d1,
      {
        plugin: {
          id: 'gh/acme/local-probed',
          slug: 'acme/local-probed',
          display_name: 'local-probed',
          subpath: '',
          default_branch: 'main',
          stars: 125,
          forks: 10,
          weekly_downloads: 0,
          status: 'active',
        },
        force: true,
      },
      t0 + 25,
    );
    expect(forced.ok).toBe(true);
  });

  it('claims due plugins with sync_locked_until lease to prevent duplicate cron enqueue', async () => {
    const { d1 } = createInMemoryD1();
    const now = 1770000000;
    await upsertMergedPlugin(
      d1,
      mergePluginSnapshots([
        {
          sourceType: 'github',
          externalId: 'acme/due-repo',
          externalUrl: 'https://github.com/acme/due-repo',
          owner: 'acme',
          repo: 'due-repo',
          githubRepoId: 42,
          stars: 200,
          versions: [],
        },
      ]),
      { now: now - 10000 },
    );

    const firstClaim = await claimDuePluginsForSync(d1, { now });
    expect(firstClaim).toHaveLength(1);

    // Second cron run 15 minutes later while still leased should return 0
    const secondClaim = await claimDuePluginsForSync(d1, { now: now + 900 });
    expect(secondClaim).toHaveLength(0);
  });

  it('supports saving cloud-agent insights directly', async () => {
    const { d1 } = createInMemoryD1();
    const now = 1770000000;
    await upsertMergedPlugin(
      d1,
      mergePluginSnapshots([
        {
          sourceType: 'github',
          externalId: 'acme/browser',
          externalUrl: 'https://github.com/acme/browser',
          owner: 'acme',
          repo: 'browser',
          githubRepoId: 77,
          stars: 50,
          versions: [],
        },
      ]),
      { now },
    );
    await savePluginInsights(d1, {
      pluginId: 'gh/acme/browser',
      contextHash: 'ctx-12345678',
      auditedCommitSha: 'deadbeef',
      promptVersion: 'v2.0',
      enrichmentSource: 'cloud-agent',
      payload: {
        category: 'browser',
        tags: ['playwright', 'automation'],
        tldr_zh: '浏览器自动化插件',
        tldr_en: 'Browser automation plugin',
        use_cases: [
          { title_zh: '网页抓取', title_en: 'Web scraping', desc_zh: '提取内容', desc_en: 'Extract content' },
        ],
        capabilities: [{ tool_name: 'navigate', desc_zh: '导航', desc_en: 'Navigate' }],
        security_level: 'medium',
        permissions: ['network_outbound'],
        security_note_zh: '需访问公网',
        security_note_en: 'Requires outbound network access',
      },
      now,
    });
    const detail = await getPluginDetailBySlug(d1, 'acme/browser');
    expect(detail?.insights?.category).toBe('browser');
    expect(detail?.plugin.aiStatus).toBe('ready');
  });
});
