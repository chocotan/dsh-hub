import { mergePluginSnapshots } from '@dsh/core';
import {
  getPluginDetailBySlug,
  upsertMergedPlugin,
} from '@dsh/db';
import { createInMemoryD1 } from '@dsh/db/testing';
import { createModels } from '@earendil-works/pi-ai/models';
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux';
import { describe, expect, it } from 'vitest';
import { EnrichmentService } from '../agent/enrichment-service.js';
import { PiDurableEnrichmentRunner } from '../agent/pi-durable-runner.js';
import { handleDeadLetterBatch } from '../dlq.js';
import { handleInternalRequest } from '../internal-api.js';

const SAMPLE_INSIGHTS_ARGS = {
  category: 'tools',
  tags: ['mcp', 'filesystem', 'files'],
  tldr_zh: '安全可控的本地文件系统读写 MCP 插件',
  tldr_en: 'Scoped local filesystem read/write MCP plugin',
  tldr_ja: 'ローカルファイルシステム操作用 MCP プラグイン',
  use_cases: [
    {
      title_zh: '项目代码检索与编辑',
      title_en: 'Project file search and editing',
      desc_zh: '在允许目录内安全读写项目源码。',
      desc_en: 'Safely read and edit source files within allowed directories.',
    },
  ],
  capabilities: [
    { tool_name: 'read_file', desc_zh: '读取文件内容', desc_en: 'Read file contents' },
    { tool_name: 'write_file', desc_zh: '写入文件内容', desc_en: 'Write file contents' },
  ],
  security_level: 'medium',
  permissions: ['fs_read', 'fs_write'],
  security_note_zh: '具备受控目录的文件读写权限。',
  security_note_en: 'Has read/write filesystem access restricted to configured roots.',
  inferred_runtime: 'node',
  inferred_install: { cli: 'dsh plugin add acme/fs-plugin' },
};

describe('Milestone 3: pi-durable EnrichmentRunner, guardrails, and Internal Ingest API', () => {
  it('runs multi-turn tool exploration via pi-durable, backfills Tier 4, and protects local-agent insights', async () => {
    const { d1 } = createInMemoryD1();
    const now = 1770000000;

    await upsertMergedPlugin(
      d1,
      mergePluginSnapshots([
        {
          sourceType: 'github',
          externalId: 'acme/fs-plugin',
          externalUrl: 'https://github.com/acme/fs-plugin',
          owner: 'acme',
          repo: 'fs-plugin',
          githubRepoId: 501,
          stars: 300,
          lastCommitSha: 'commit-aaa',
          versions: [
            {
              sourceType: 'github',
              version: '1.0.0',
              commitSha: 'commit-aaa',
              publishedAt: now,
              runtime: 'unknown', // Tier 4 fallback to be backfilled
              packageVerified: false,
              installSnippets: { git: 'git clone https://github.com/acme/fs-plugin' },
            },
          ],
        },
      ]),
      { now },
    );

    const faux = fauxProvider({
      provider: 'faux-deepseek',
      models: [{ id: 'deepseek-chat', contextWindow: 64_000, maxTokens: 4096 }],
    });
    const models = createModels();
    models.setProvider(faux.provider);

    faux.setResponses([
      fauxAssistantMessage([fauxToolCall('list_repo_dir', { path: '' })], { stopReason: 'toolUse' }),
      fauxAssistantMessage([fauxToolCall('read_repo_file', { path: 'README.md' })], { stopReason: 'toolUse' }),
      fauxAssistantMessage([fauxToolCall('submit_plugin_insights', SAMPLE_INSIGHTS_ARGS)], { stopReason: 'toolUse' }),
      fauxAssistantMessage('Done enriching acme/fs-plugin.'),
    ]);

    const runner = new PiDurableEnrichmentRunner({
      models,
      modelProvider: 'faux-deepseek',
      modelId: 'deepseek-chat',
      maxToolCalls: 12,
      maxTurns: 15,
    });

    const mockFetch = async (input: RequestInfo | URL) => {
      const url = input.toString();
      if (url.includes('/git/trees/')) {
        return Response.json({ tree: [{ path: 'README.md', type: 'blob', sha: '1' }] });
      }
      if (url.endsWith('/README.md')) {
        return new Response('# FS Plugin\n\nReads and writes files.', { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    };

    const service = new EnrichmentService({
      d1,
      runner,
      fetchFn: mockFetch,
    });

    const run1 = await service.enrichPlugin({
      pluginId: 'gh/acme/fs-plugin',
      commitSha: 'commit-aaa',
      now,
    });
    expect(run1.status).toBe('completed');
    expect(run1.toolCallsUsed).toBe(3);
    expect(run1.insightsSubmitted).toBe(true);

    const detail = await getPluginDetailBySlug(d1, 'acme/fs-plugin');
    expect(detail?.insights?.category).toBe('tools');
    expect(detail?.insights?.enrichmentSource).toBe('cloud-agent');
    // Tier 4 fallback closed loop verified!
    expect(detail?.selectedVersion?.runtime).toBe('node');
    expect(detail?.selectedVersion?.installSnippets.cli).toBe('dsh plugin add acme/fs-plugin');

    // Enforce 24h auto-run cap (MAX_AUTO_RUNS_24H = 3): runs 2 & 3 succeed, run 4 is skipped
    for (let i = 0; i < 2; i++) {
      faux.setResponses([
        fauxAssistantMessage([fauxToolCall('submit_plugin_insights', SAMPLE_INSIGHTS_ARGS)], { stopReason: 'toolUse' }),
        fauxAssistantMessage('Done.'),
      ]);
      const r = await service.enrichPlugin({
        pluginId: 'gh/acme/fs-plugin',
        commitSha: 'commit-aaa',
        now: now + (i + 1) * 60,
      });
      expect(r.status).toBe('completed');
    }

    const capped = await service.enrichPlugin({
      pluginId: 'gh/acme/fs-plugin',
      commitSha: 'commit-aaa',
      now: now + 300,
    });
    expect(capped.status).toBe('skipped_rate_limit');
  });

  it('blocks infinite tool-call loops at maxToolCalls guardrail', async () => {
    const faux = fauxProvider({
      provider: 'faux-loop',
      models: [{ id: 'deepseek-chat', contextWindow: 64_000, maxTokens: 4096 }],
    });
    const models = createModels();
    models.setProvider(faux.provider);

    // Queue 5 tool calls when maxToolCalls=2
    faux.setResponses([
      fauxAssistantMessage([fauxToolCall('list_repo_dir', { path: '' })], { stopReason: 'toolUse' }),
      fauxAssistantMessage([fauxToolCall('list_repo_dir', { path: 'src' })], { stopReason: 'toolUse' }),
      fauxAssistantMessage([fauxToolCall('list_repo_dir', { path: 'lib' })], { stopReason: 'toolUse' }),
      fauxAssistantMessage('Stopping because tool call limit was reached.'),
    ]);

    const runner = new PiDurableEnrichmentRunner({
      models,
      modelProvider: 'faux-loop',
      modelId: 'deepseek-chat',
      maxToolCalls: 2,
      maxTurns: 6,
    });

    let dirCalls = 0;
    const res = await runner.run(
      { pluginId: 'gh/acme/loop-test', commitSha: 'sha-1', now: 1770000000 },
      {
        listRepoDir: async () => {
          dirCalls++;
          return [];
        },
        readRepoFile: async () => null,
        getPackageRegistryInfo: async () => null,
        submitPluginInsights: async () => ({ ok: true }),
        submitReadmeTranslation: async () => ({ ok: true }),
      },
    );

    expect(dirCalls).toBe(2); // 3rd tool call was blocked by beforeTool hook!
    expect(res.toolCallsUsed).toBe(2);
    expect(res.insightsSubmitted).toBe(false);
    expect(res.status).toBe('failed');
  });

  it('enforces Bearer 401, optimistic lock 409, cooldown 429, and local-agent protection on /api/internal/ingest', async () => {
    const { d1 } = createInMemoryD1();
    const now = 1770000000;
    const adminToken = 'super-secret-admin-token';

    const makeReq = (path: string, body: unknown, token?: string) =>
      new Request(`https://pipeline.local${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });

    // 401 Unauthorized
    const unauth = await handleInternalRequest(
      makeReq('/api/internal/ingest', {}),
      { d1, adminToken },
      now,
    );
    expect(unauth.status).toBe(401);

    const payload = {
      plugin: {
        id: 'gh/acme/probed',
        slug: 'acme/probed',
        display_name: 'probed',
        owner: 'acme',
        repo: 'probed',
        subpath: '',
        default_branch: 'main',
        stars: 80,
        forks: 5,
        weekly_downloads: 100,
        last_commit_sha: 'sha-v1',
        status: 'active',
      },
      insights: {
        ...SAMPLE_INSIGHTS_ARGS,
        context_hash: 'local-hash-123456',
        audited_commit_sha: 'sha-v1',
        prompt_version: 'local-v1',
      },
    };

    // 200 Ingested
    const ok = await handleInternalRequest(
      makeReq('/api/internal/ingest', payload, adminToken),
      { d1, adminToken },
      now,
    );
    expect(ok.status).toBe(200);

    // Cloud agent automatic re-run on same commit MUST skip overwriting local-agent
    const service = new EnrichmentService({
      d1,
      runner: {
        async run() {
          throw new Error('Should not invoke cloud runner when local-agent is protected');
        },
      },
    });
    const skipped = await service.enrichPlugin({
      pluginId: 'gh/acme/probed',
      commitSha: 'sha-v1',
      now: now + 10,
    });
    expect(skipped.status).toBe('skipped_local_protected');

    // 409 Optimistic lock conflict
    const conflict = await handleInternalRequest(
      makeReq(
        '/api/internal/ingest',
        { ...payload, expected_commit_sha: 'sha-STALE' },
        adminToken,
      ),
      { d1, adminToken },
      now + 120,
    );
    expect(conflict.status).toBe(409);

    // 429 Cooldown within 60s
    const tooFast = await handleInternalRequest(
      makeReq('/api/internal/ingest', payload, adminToken),
      { d1, adminToken },
      now + 15,
    );
    expect(tooFast.status).toBe(429);
    expect(tooFast.headers.get('retry-after')).toBe('45');

    // Admin block & reenrich
    const blocked = await handleInternalRequest(
      makeReq('/api/internal/admin/block', { plugin_id: 'gh/acme/probed', reason: 'spam' }, adminToken),
      { d1, adminToken },
      now + 200,
    );
    expect(blocked.status).toBe(200);
    expect(await getPluginDetailBySlug(d1, 'acme/probed')).toBeNull();
  });

  it('logs and acks DLQ batches cleanly', async () => {
    const acked: string[] = [];
    const webhooks: unknown[] = [];
    const batch = {
      queue: 'sync-dlq',
      messages: [
        {
          id: 'msg-1',
          attempts: 4,
          body: { pluginId: 'gh/broken/repo' },
          ack: () => acked.push('msg-1'),
          retry: () => {},
        },
      ],
    } as unknown as MessageBatch<never>;

    const count = await handleDeadLetterBatch(batch, {
      webhookUrl: 'https://hooks.example/dlq',
      fetchFn: async (_url, init) => {
        webhooks.push(JSON.parse(String(init?.body)));
        return new Response('ok', { status: 200 });
      },
    });
    expect(count).toBe(1);
    expect(acked).toEqual(['msg-1']);
    expect(webhooks).toHaveLength(1);
  });
});
