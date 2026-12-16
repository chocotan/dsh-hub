import { describe, expect, it } from 'vitest';
import {
  buildEditorialOverviewInstructions,
  buildEditorialUserContext,
  buildRealDshCliCommand,
  buildSearchKey,
  classifyDshCategory,
  coerceToPrimaryCategory,
  compareVersionsDesc,
  detectReadmeLang,
  detectReadmeLanguage,
  DSH_PRIMARY_CATEGORIES,
  encodeSemverNum,
  escapeLikePattern,
  getMissingReadmeLangs,
  mergePluginSnapshots,
  OVERVIEW_PROMPT_VERSION,
  parseSubmissionTarget,
  parseVersion,
  pickLatestVersion,
  renderSafeMarkdown,
  renderVersionBadgeSvg,
  sniffPluginManifest,
  splitMarkdownByH2,
  splitMarkdownForTranslation,
  validateOverviewQuality,
} from '../index.js';

describe('search_key deterministic builder', () => {
  it('lowercases, trims, deduplicates in order, and enforces 512 char cap', () => {
    const key = buildSearchKey({
      displayName: '  Server-Git  ',
      slug: 'modelcontextprotocol/server-git',
      owner: 'ModelContextProtocol',
      repo: 'servers',
      externalIds: [
        'modelcontextprotocol/servers#src/git',
        'mcp-server-git',
        'SERVER-GIT',
        '  mcp-server-git  ',
      ],
    });
    expect(key).toBe(
      'server-git modelcontextprotocol/server-git modelcontextprotocol/servers servers modelcontextprotocol/servers#src/git mcp-server-git',
    );

    const huge = buildSearchKey({
      displayName: 'a'.repeat(300),
      slug: 'b'.repeat(300),
      externalIds: ['c'.repeat(300)],
    });
    expect(huge.length).toBeLessThanOrEqual(512);
  });

  it('escapes SQL LIKE wildcards', () => {
    expect(escapeLikePattern('100%_test\\path')).toBe('100\\%\\_test\\\\path');
  });
});

describe('semver 64-bit encoding & ordering', () => {
  it('handles stable, prerelease, CalVer, and sha fallback cleanly', () => {
    const raw = ['v1.2.0-rc.1', 'v1.2.0', '2026.4.15', '0.0.0-sha.a1b2c3d', '1.2.0-alpha.1'];
    const parsed = raw.map((v, idx) => ({
      ...parseVersion(v),
      version: parseVersion(v).normalized,
      publishedAt: 1000 + idx,
    }));

    const sorted = [...parsed].sort(compareVersionsDesc).map((x) => x.version);
    expect(sorted).toEqual([
      '2026.4.15',
      '1.2.0',
      '1.2.0-alpha.1', // newer publishedAt than rc.1 in this fixture
      '1.2.0-rc.1',
      '0.0.0-sha.a1b2c3d',
    ]);

    expect(encodeSemverNum('1.2.0')).toBeGreaterThan(encodeSemverNum('1.2.0-rc.1'));
    expect(encodeSemverNum('2026.4.15')).toBeGreaterThan(encodeSemverNum('1.2.0'));
    expect(encodeSemverNum('0.0.0-sha.a1b2c3d')).toBe(0);
  });

  it('picks latest stable over newer prerelease, falling back to prerelease if no stable exists', () => {
    const withStable = [
      { ...parseVersion('2.0.0-beta.1'), version: '2.0.0-beta.1', publishedAt: 2000 },
      { ...parseVersion('1.9.0'), version: '1.9.0', publishedAt: 1000 },
    ];
    expect(pickLatestVersion(withStable)?.version).toBe('1.9.0');

    const onlyPre = [
      { ...parseVersion('0.1.0-alpha.1'), version: '0.1.0-alpha.1', publishedAt: 1000 },
      { ...parseVersion('0.1.0-beta.1'), version: '0.1.0-beta.1', publishedAt: 2000 },
    ];
    expect(pickLatestVersion(onlyPre)?.version).toBe('0.1.0-beta.1');
  });
});

describe('Adaptive Metadata Sniffer (Tier 1A dsh.bundle + Tier 1B-4)', () => {
  it('detects official package.json dsh.bundle in Tier 1A and extracts engines.dsh + real dsh CLI', async () => {
    const pkgJson = JSON.stringify({
      name: 'dshmarket',
      version: '1.88.0',
      dsh: {
        bundle: { patch: './cordis.patch.yml' },
        client: { platform: 'web' },
      },
      engines: { dsh: '>=0.2.0-0 || ^0.3.0-alpha.1' },
      peerDependencies: { '@deepseek-ai/cordis': '^4.0.1' },
    });

    const npmVerified = await sniffPluginManifest({
      files: { 'package.json': pkgJson },
      repoUrl: 'https://github.com/dsh-market/dsh-market',
      defaultBranch: 'main',
      verifyPackage: async (reg, name) => reg === 'npm' && name === 'dshmarket',
    });
    expect(npmVerified.tier).toBe(1);
    expect(npmVerified.isDshBundle).toBe(true);
    expect(npmVerified.harnessCompat).toBe('>=0.2.0-0 || ^0.3.0-alpha.1');
    expect(npmVerified.installSnippets.cli).toBe('dsh plugin --profile web add dshmarket');

    const githubOnly = await sniffPluginManifest({
      files: { 'package.json': pkgJson },
      repoUrl: 'https://github.com/dsh-market/dsh-market',
      defaultBranch: 'main',
      verifyPackage: async () => false,
    });
    expect(githubOnly.isDshBundle).toBe(true);
    expect(githubOnly.installSnippets.cli).toBe(
      'dsh plugin --profile web add "github:dsh-market/dsh-market#main"',
    );

    // Monorepo #path:/subpath and Release -w .tgz syntax
    expect(
      buildRealDshCliCommand({
        repoUrl: 'https://github.com/A-pei-lun/intelligent-ui',
        subpath: 'packages/dsh',
      }),
    ).toBe('dsh plugin --profile web add "github:A-pei-lun/intelligent-ui#path:/packages/dsh"');

    expect(
      buildRealDshCliCommand({
        releaseTgzUrl: 'https://github.com/acme/demo/releases/download/v1.0.0/demo-1.0.0.tgz',
      }),
    ).toBe('dsh plugin --profile web add -w "https://github.com/acme/demo/releases/download/v1.0.0/demo-1.0.0.tgz"');
  });

  it('rejects Chrome Extension / PWA manifest.json from Tier 1', async () => {
    const chromeManifest = JSON.stringify({
      manifest_version: 3,
      name: 'My Chrome Extension',
      version: '1.0.0',
      content_scripts: [{ matches: ['<all_urls>'], js: ['content.js'] }],
      permissions: ['tabs'],
    });
    const res = await sniffPluginManifest({
      files: { 'manifest.json': chromeManifest },
      repoUrl: 'https://github.com/acme/chrome-ext',
    });
    expect(res.tier).toBe(4);
    expect(res.runtime).toBe('unknown');
    expect(res.isDshBundle).toBe(false);
  });

  it('accepts explicit plugin.json in Tier 1B', async () => {
    const res = await sniffPluginManifest({
      files: {
        'plugin.json': JSON.stringify({
          name: 'dsh-browser',
          version: '0.5.0',
          runtime: 'node',
          harness_compat: '>=0.4.0',
          tools: ['open_url', 'screenshot'],
          config_schema: [{ key: 'HEADLESS', required: false, default: 'true', description: 'Headless mode' }],
        }),
      },
      repoUrl: 'https://github.com/acme/dsh-browser',
    });
    expect(res.tier).toBe(1);
    expect(res.runtime).toBe('node');
    expect(res.harnessCompat).toBe('>=0.4.0');
    expect(res.configSchema).toHaveLength(1);
    expect(res.installSnippets.cli).toBe('dsh plugin --profile web add "github:acme/dsh-browser#main"');
  });

  it('parses Tier 2 mcp.json and smithery.yaml', async () => {
    const res = await sniffPluginManifest({
      files: {
        'mcp.json': JSON.stringify({
          mcpServers: {
            postgres: {
              command: 'npx',
              args: ['-y', '@modelcontextprotocol/server-postgres'],
              env: { POSTGRES_URL: 'YOUR_DB_URL' },
            },
          },
        }),
      },
    });
    expect(res.tier).toBe(2);
    expect(res.runtime).toBe('node');
    expect(res.configSchema[0]?.key).toBe('POSTGRES_URL');
    expect(res.installSnippets.mcp_json).toContain('server-postgres');
  });

  it('verifies npm / PyPI registry existence in Tier 3 and refuses private packages', async () => {
    const privatePkg = await sniffPluginManifest({
      files: {
        'package.json': JSON.stringify({
          name: 'internal-secret-tool',
          version: '1.0.0',
          private: true,
          bin: { secret: './dist/cli.js' },
        }),
      },
      repoUrl: 'https://github.com/acme/internal',
      verifyPackage: async () => true,
    });
    expect(privatePkg.tier).toBe(3);
    expect(privatePkg.packageVerified).toBe(false);
    expect(privatePkg.installSnippets.npx).toBeUndefined();

    const verifiedPkg = await sniffPluginManifest({
      files: {
        'package.json': JSON.stringify({
          name: '@acme/mcp-tool',
          version: '2.1.0',
          bin: { 'mcp-tool': './bin.js' },
          dependencies: { zod: '^4.0.0' },
        }),
      },
      verifyPackage: async (reg, name) => reg === 'npm' && name === '@acme/mcp-tool',
    });
    expect(verifiedPkg.packageVerified).toBe(true);
    expect(verifiedPkg.installSnippets.npx).toBe('npx -y @acme/mcp-tool@2.1.0');

    const verifiedPy = await sniffPluginManifest({
      files: {
        'pyproject.toml': `[project]\nname = "mcp-server-git"\nversion = "0.6.2"\ndependencies = ["mcp>=1.0"]\n[project.scripts]\nmcp-server-git = "mcp_server_git:main"\n`,
      },
      verifyPackage: async (reg, name) => reg === 'pypi' && name === 'mcp-server-git',
    });
    expect(verifiedPy.tier).toBe(3);
    expect(verifiedPy.runtime).toBe('python');
    expect(verifiedPy.packageVerified).toBe(true);
    expect(verifiedPy.installSnippets.uvx).toBe('uvx mcp-server-git==0.6.2');
  });
});

describe('Markdown XSS sanitization, relative URL rewriting & chunking', () => {
  it('strips malicious script, onerror, iframe, and javascript: links', async () => {
    const evilMd = [
      '# Hello',
      '<script>alert("xss")</script>',
      '<img src="x" onerror="alert(1)" />',
      '<iframe src="https://evil.com"></iframe>',
      '[click me](javascript:alert(2))',
      '![demo](./assets/demo.png)',
      '[guide](./docs/guide.md)',
      '[anchor](#section-1)',
    ].join('\n\n');

    const html = await renderSafeMarkdown(evilMd, {
      owner: 'modelcontextprotocol',
      repo: 'servers',
      defaultBranch: 'main',
      subpath: 'src/git',
    });

    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('javascript:');
    expect(html).toContain(
      'https://raw.githubusercontent.com/modelcontextprotocol/servers/main/src/git/assets/demo.png',
    );
    expect(html).toContain(
      'https://github.com/modelcontextprotocol/servers/blob/main/src/git/docs/guide.md',
    );
    expect(html).toContain('href="#section-1"');
  });

  it('splits long markdown cleanly along H2 headings', () => {
    const md = `# Intro\n\n${'a'.repeat(500)}\n\n## Part 1\n\n${'b'.repeat(600)}\n\n## Part 2\n\n${'c'.repeat(600)}`;
    const chunks = splitMarkdownByH2(md, 900);
    expect(chunks.length).toBe(3);
    expect(chunks.join('')).toBe(md);
  });
});

describe('SVG badge escaping & dynamic width', () => {
  it('escapes XML injection payloads and scales width for long versions', () => {
    const evilSvg = renderVersionBadgeSvg({
      label: 'dsh',
      version: '1.0.0"><script>alert(1)</script>',
    });
    expect(evilSvg).not.toContain('<script>');
    expect(evilSvg).toContain('&lt;script&gt;');

    const shortSvg = renderVersionBadgeSvg({ version: '1.0.0' });
    const longSvg = renderVersionBadgeSvg({ version: '2026.12.11-beta.123456' });
    const shortW = Number(/width="(\d+)"/.exec(shortSvg)?.[1] ?? 0);
    const longW = Number(/width="(\d+)"/.exec(longSvg)?.[1] ?? 0);
    expect(longW).toBeGreaterThan(shortW);
  });
});

describe('Submission target parser & cross-source merger', () => {
  it('parses GitHub URLs, monorepo tree URLs, npm scoped packages, and PyPI URLs', () => {
    const gh = parseSubmissionTarget('https://github.com/modelcontextprotocol/servers/tree/main/src/git');
    expect(gh?.pluginId).toBe('gh/modelcontextprotocol/servers/src/git');
    expect(gh?.externalId).toBe('modelcontextprotocol/servers#src/git');

    const npm = parseSubmissionTarget('@modelcontextprotocol/server-filesystem');
    expect(npm?.sourceType).toBe('npm');
    expect(npm?.pluginId).toBe('npm/@modelcontextprotocol/server-filesystem');

    const pypi = parseSubmissionTarget('https://pypi.org/project/mcp-server-git/');
    expect(pypi?.sourceType).toBe('pypi');
    expect(pypi?.externalId).toBe('mcp-server-git');
  });

  it('applies cross-source precedence rules cleanly', () => {
    const merged = mergePluginSnapshots([
      {
        sourceType: 'github',
        externalId: 'acme/multi-plugin',
        externalUrl: 'https://github.com/acme/multi-plugin',
        owner: 'acme',
        repo: 'multi-plugin',
        githubRepoId: 999,
        repoUrl: 'https://github.com/acme/multi-plugin',
        homepageUrl: 'https://acme.dev/gh',
        description: 'GitHub authoritative description',
        license: 'MIT',
        stars: 420,
        forks: 30,
        lastCommitSha: 'abc1234',
        versions: [
          {
            sourceType: 'github',
            version: 'v1.2.0',
            gitTag: 'v1.2.0',
            commitSha: 'abc1234',
            publishedAt: 1700000000,
            runtime: 'node',
            packageVerified: false,
            installSnippets: { git: 'git clone https://github.com/acme/multi-plugin' },
            releaseNotes: '## What changed\n- Added multi-source support',
          },
        ],
      },
      {
        sourceType: 'npm',
        externalId: '@acme/multi-plugin',
        externalUrl: 'https://www.npmjs.com/package/@acme/multi-plugin',
        displayName: '@acme/multi-plugin',
        description: 'Short npm description',
        homepageUrl: 'https://npmjs.example',
        weeklyDownloads: 15000,
        versions: [
          {
            sourceType: 'npm',
            version: '1.2.0',
            publishedAt: 1700000100,
            runtime: 'node',
            packageVerified: true,
            installSnippets: { npx: 'npx -y @acme/multi-plugin@1.2.0' },
          },
        ],
      },
      {
        sourceType: 'pypi',
        externalId: 'acme-multi-plugin',
        externalUrl: 'https://pypi.org/project/acme-multi-plugin/',
        description: 'Short pypi description',
        weeklyDownloads: 4200,
        versions: [
          {
            sourceType: 'pypi',
            version: '1.2.0',
            publishedAt: 1700000200,
            runtime: 'python',
            packageVerified: true,
            installSnippets: { uvx: 'uvx acme-multi-plugin==1.2.0' },
          },
        ],
      },
    ]);

    expect(merged.id).toBe('gh/acme/multi-plugin');
    expect(merged.description).toBe('GitHub authoritative description');
    expect(merged.homepageUrl).toBe('https://acme.dev/gh');
    expect(merged.stars).toBe(420);
    expect(merged.weeklyDownloads).toBe(19200);
    expect(merged.sources).toHaveLength(3);
    expect(merged.versions).toHaveLength(1);
    expect(merged.versions[0]?.gitTag).toBe('v1.2.0');
    expect(merged.versions[0]?.commitSha).toBe('abc1234');
    expect(merged.versions[0]?.releaseNotes).toContain('multi-source');
    expect(merged.versions[0]?.packageVerified).toBe(true);
    expect(merged.versions[0]?.installSnippets.npx).toBe('npx -y @acme/multi-plugin@1.2.0');
    expect(merged.versions[0]?.installSnippets.uvx).toBe('uvx acme-multi-plugin==1.2.0');
    expect(merged.versions[0]?.installSnippets.git).toContain('github.com/acme/multi-plugin');
    expect(merged.searchKey).toContain('@acme/multi-plugin');
    expect(merged.searchKey).toContain('acme-multi-plugin');
  });
});

describe('Tier-1 DSH 23-Category Rule Classifier', () => {
  it('classifies real-world wild DSH plugins accurately across all primary domains', () => {
    expect(DSH_PRIMARY_CATEGORIES).toHaveLength(23);
    expect(classifyDshCategory({ name: 'dsh-market-pro', description: 'Agent-native DSH plugin market' }).category).toBe('market');
    expect(classifyDshCategory({ name: 'dsh-taiwind', description: 'Shared Tailwind stylesheet theme' }).category).toBe('theme');
    expect(classifyDshCategory({ name: 'dsh-cost-meter', description: 'Token usage and billing tracker' }).category).toBe('usage');
    expect(classifyDshCategory({ name: 'dsh-botqq', description: 'QQ Bot IM channel plugin for dsh' }).category).toBe('notify');
    expect(classifyDshCategory({ name: 'dsh-remote-device-hub', description: 'Remote access across devices' }).category).toBe('remote');
    expect(classifyDshCategory({ name: 'dsh-windows-mcp', description: 'Windows desktop automation' }).category).toBe('wsl');
    expect(classifyDshCategory({ name: 'dsh-llm-proxy', description: 'LLM traffic-splitting proxy' }).category).toBe('model');
    expect(classifyDshCategory({ name: 'dsh-safety-gate', description: 'Hands dangerous tool calls to approval' }).category).toBe('security');
    expect(classifyDshCategory({ name: 'dsh-chat-manager', description: 'DSH 会话管理插件，管理已归档会话' }).category).toBe('session');
    expect(classifyDshCategory({ name: 'dsh-hud-capsule', description: 'Always-on desktop capsule panel' }).category).toBe('ui');
    expect(classifyDshCategory({ name: 'dsh-advisor', description: '独立子代理读会话摘要的观察副驾' }).category).toBe('agi');
    expect(classifyDshCategory({ name: '@jameryw/dsh-hindsight-tuner', description: 'Hindsight project memory diagnostics' }).category).toBe('memory');
    expect(classifyDshCategory({ name: 'dsh-pet', description: 'Desktop pet companion' }).category).toBe('fun');
    expect(classifyDshCategory({ name: 'superkline', description: '交互式 K 线分析插件' }).category).toBe('vision');

    expect(coerceToPrimaryCategory('coding')).toBe('git');
    expect(coerceToPrimaryCategory('devops')).toBe('dev');
    expect(coerceToPrimaryCategory('market')).toBe('market');
  });
});

describe('Editorial 5-section overview template & quality gate', () => {
  it('exposes canonical v3-editorial template instructions and user context builder', () => {
    expect(OVERVIEW_PROMPT_VERSION).toBe('v3-editorial');
    const instructions = buildEditorialOverviewInstructions(DSH_PRIMARY_CATEGORIES);
    expect(instructions).toContain('### 这是什么插件');
    expect(instructions).toContain('### 核心功能亮点');
    expect(instructions).toContain('### 适用场景与工作方式');
    expect(instructions).toContain('### 安装前了解');
    expect(instructions).toContain('### What It Is');
    expect(instructions).toContain('### Good to Know Before Installing');

    const ctx = buildEditorialUserContext({
      name: 'dsh-context',
      slug: 'bowenliang123/dsh-context',
      npmName: 'dsh-context',
      installCmd: 'dsh plugin --profile web add dsh-context',
      readme: '# dsh-context\nShows token budget',
    });
    expect(ctx).toContain('Plugin Name: dsh-context');
    expect(ctx).toContain('npm Package: dsh-context');
    expect(ctx).toContain('--- README (excerpt) ---');
  });

  it('rejects short blurbs, missing headings, and raw badge HTML while accepting full 5-section guides', () => {
    expect(validateOverviewQuality('', 'zh').ok).toBe(false);
    expect(validateOverviewQuality('这是一个用来管理上下文的插件。', 'zh').ok).toBe(false);

    const withBadges = [
      '### 解决什么痛点',
      '<img src="https://img.shields.io/npm/v/demo" />',
      '### 装上它有什么好处',
      'a'.repeat(500),
      '### 在 DeepSeek Harness 中怎么工作',
      '### 适合谁用',
      '### 上手配置与注意事项',
    ].join('\n');
    const badgeReport = validateOverviewQuality(withBadges, 'zh');
    expect(badgeReport.ok).toBe(false);
    expect(badgeReport.reasons.some((r) => r.includes('badge'))).toBe(true);

    const goodZh = [
      '### 解决什么痛点',
      '在日常使用 DeepSeek Harness 处理长会话与多轮代码重构时，开发者往往很难直观掌握当前上下文窗口已经消耗了多少 Token，也不知道系统提示词、工具返回结果和历史对话各自占了多大比例，结果经常在关键步骤触发上下文截断或费用飙升。',
      '### 装上它有什么好处',
      '- **实时上下文可视化**：在会话界面直接呈现上下文占用进度与分段构成，让每次工具调用的开销一目了然。',
      '- **提前预警防截断**：在接近模型上限前主动提醒清理冗余文件或开启新会话，避免关键代码片段被默默丢弃。',
      '- **低开销本地统计**：无需转发对话到第三方服务器，直接在本地统计并展示结构化指标。',
      '### 在 DeepSeek Harness 中怎么工作',
      '插件通过标准的 `dsh.bundle` 与 `cordis.patch.yml` 挂载到 Web 端扩展栏，订阅会话消息与模型 usage 事件流，将每一轮输入输出 Token 和缓存命中数据汇总后渲染到专用面板中，全程运行在本地 DSH 实例内。',
      '### 适合谁用',
      '- 频繁进行大型代码库重构、经常逼近上下文窗口上限的工程师。',
      '- 对 API 成本与缓存命中率敏感，希望精细掌控每轮 Prompt 体积的团队。',
      '### 上手配置与注意事项',
      '通过 `dsh plugin --profile web add dsh-context` 安装并刷新 Web 界面即可启用，无需额外 API Key；若使用自定义代理接口，请确保上游正确返回 `usage` 字段。',
    ].join('\n\n');
    const zhReport = validateOverviewQuality(goodZh, 'zh');
    expect(zhReport.ok).toBe(true);
    expect(zhReport.sectionCount).toBe(5);

    const goodEn = [
      '### What Problem It Solves',
      'When working through long coding and debugging sessions in DeepSeek Harness, developers quickly lose track of how much context window budget has been consumed by system prompts, tool outputs, and conversation history. Without real-time visibility, critical instructions can silently fall out of context right before a complex edit.',
      '### Key Benefits',
      '- **Live token budget breakdown**: Displays exact prompt, completion, and cached token usage directly inside the web workspace so heavy tool outputs stand out immediately.',
      '- **Proactive compaction cues**: Helps you decide when to trim files or start a fresh thread before quality degrades or bills spike unexpectedly.',
      '- **Local-only telemetry**: Computes all metrics inside your own DeepSeek Harness runtime without sending transcripts to external analytics backends.',
      '### How It Works in DeepSeek Harness',
      'Installed as a standard Cordis bundle via `dsh.bundle`, the plugin hooks into session lifecycle events and registers a lightweight client panel inside the DSH Web UI. All measurements stay strictly local to the active profile.',
      '### Who Should Use It',
      '- Engineers running multi-file refactors or long agent loops who want predictable context utilization.',
      '- Teams monitoring prompt caching efficiency and per-session model spend.',
      '### Setup & Caveats',
      'Run `dsh plugin --profile web add dsh-context` and reload the web interface. No extra credentials are needed, though custom OpenAI-compatible relays must forward standard token usage fields for accurate charts.',
    ].join('\n\n');
    const enReport = validateOverviewQuality(goodEn, 'en');
    expect(enReport.ok).toBe(true);
    expect(enReport.sectionCount).toBe(5);
  });

  it('computes bilingual missing README targets and chunks long markdown without breaking fenced code blocks', () => {
    expect(getMissingReadmeLangs('en')).toEqual(['zh-CN']);
    expect(getMissingReadmeLangs('zh-CN')).toEqual(['en']);
    expect(getMissingReadmeLangs('en', true)).toEqual(['zh-CN', 'ja']);

    const doc = [
      '# Title',
      'Intro',
      '## Code Section',
      '```md',
      '## Not a real H2 inside fence',
      'x'.repeat(200),
      '```',
      '## Real Second Section',
      'y'.repeat(200),
    ].join('\n');
    const chunks = splitMarkdownForTranslation(doc, 300);
    expect(chunks.length).toBe(2);
    expect(chunks[0]).toContain('## Not a real H2 inside fence');
    expect(chunks[1]).toContain('## Real Second Section');
  });

  it('distinguishes Chinese READMEs containing Japanese quotes/titles from genuine Japanese READMEs', () => {
    const zhWithAnimeKana = [
      '# dsh-kimino-theme · Kimi no Na wa Theme',
      '中文 | [English](README.en.md)',
      '《你的名字。》(君の名は。) 主题插件，灵感来自新海诚动画电影中的黄昏时刻（カタワレ時 / カタワレどき / スパークル / なんでもないや）。',
      '本主题为 DeepSeek Harness 带来动态电影壁纸、彗星蓝玻璃拟态、输入卡重绘与统一滚动条，支持一条命令快速安装与切换。'.repeat(6),
    ].join('\n\n');
    expect(detectReadmeLang(zhWithAnimeKana)).toBe('zh-CN');
    expect(detectReadmeLanguage(zhWithAnimeKana)).toBe('zh-CN');

    const realJapanese = [
      '# DSH プラグインガイド',
      'このプラグインは DeepSeek Harness のワークスペースで自動的にコンテキストを整理し、会話の履歴をわかりやすく表示します。インストールはコマンド一つで完了します。',
    ].join('\n\n');
    expect(detectReadmeLang(realJapanese)).toBe('ja');

    const english = '# My Plugin\n\nAdds fast workspace search and keyboard shortcuts for DeepSeek Harness.';
    expect(detectReadmeLang(english)).toBe('en');
  });
});
