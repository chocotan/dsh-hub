import type { Category, ReadmeLang, UiLocale } from '@dsh/core';

export function isSupportedLocaleParam(raw?: string): raw is 'zh' | 'ja' {
  return raw === 'zh' || raw === 'ja';
}

export function localeToHtmlLang(locale: UiLocale): string {
  if (locale === 'zh') return 'zh-CN';
  if (locale === 'ja') return 'ja';
  return 'en';
}

export function localeToReadmeLang(locale: UiLocale): ReadmeLang {
  if (locale === 'zh') return 'zh-CN';
  if (locale === 'ja') return 'ja';
  return 'en';
}

export function localizedPath(locale: UiLocale, pathWithoutLocale: string): string {
  const clean = pathWithoutLocale.startsWith('/') ? pathWithoutLocale : `/${pathWithoutLocale}`;
  if (locale === 'en') return clean;
  return clean === '/' ? `/${locale}/` : `/${locale}${clean}`;
}

export interface HreflangEntry {
  hreflang: string;
  href: string;
}

export function buildHreflangLinks(origin: string, pathWithoutLocale: string): HreflangEntry[] {
  const base = origin.replace(/\/+$/, '');
  const enUrl = `${base}${localizedPath('en', pathWithoutLocale)}`;
  const zhUrl = `${base}${localizedPath('zh', pathWithoutLocale)}`;
  const jaUrl = `${base}${localizedPath('ja', pathWithoutLocale)}`;
  return [
    { hreflang: 'en', href: enUrl },
    { hreflang: 'zh-CN', href: zhUrl },
    { hreflang: 'ja', href: jaUrl },
    { hreflang: 'x-default', href: enUrl },
  ];
}

export function splitPluginSlugAndVersion(rawCatchAll: string): {
  slug: string;
  version?: string;
} {
  const trimmed = rawCatchAll.replace(/^\/+|\/+$/g, '');
  const marker = '/v/';
  const idx = trimmed.lastIndexOf(marker);
  if (idx > 0 && idx + marker.length < trimmed.length) {
    return {
      slug: trimmed.slice(0, idx),
      version: decodeURIComponent(trimmed.slice(idx + marker.length)),
    };
  }
  return { slug: trimmed };
}

export function formatCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function formatDateShort(unixSec: number | null | undefined): string {
  if (!unixSec) return '—';
  const d = new Date(unixSec * 1000);
  return d.toISOString().slice(0, 10);
}

/**
 * Derives the real DeepSeek Harness (`dsh`) CLI install command:
 * - Stored CLI snippet -> verbatim
 * - Published on npm -> `dsh plugin --profile web add <npm-pkg>`
 * - Release prebuilt .tgz -> `dsh plugin --profile web add -w "<tgz-url>"`
 * - GitHub Monorepo subpath -> `dsh plugin --profile web add "github:<owner>/<repo>#path:/<subpath>"`
 * - GitHub single repo -> `dsh plugin --profile web add "github:<owner>/<repo>#<branch>"`
 */
export function buildDshInstallCommand(params: {
  cliSnippet?: string | null;
  tgzUrl?: string | null;
  npmPackageName?: string | null;
  owner?: string | null;
  repo?: string | null;
  subpath?: string | null;
  defaultBranch?: string | null;
  slug: string;
  displayName: string;
}): string {
  if (params.cliSnippet) return params.cliSnippet;
  if (params.npmPackageName) {
    return `dsh plugin --profile web add ${params.npmPackageName}`;
  }
  if (params.tgzUrl) {
    return `dsh plugin --profile web add -w "${params.tgzUrl}"`;
  }
  if (params.owner && params.repo) {
    const sub = (params.subpath ?? '').replace(/^\/+|\/+$/g, '');
    if (sub) {
      return `dsh plugin --profile web add "github:${params.owner}/${params.repo}#path:/${sub}"`;
    }
    const branch = params.defaultBranch || 'main';
    return `dsh plugin --profile web add "github:${params.owner}/${params.repo}#${branch}"`;
  }
  return `dsh plugin --profile web add ${params.displayName || params.slug}`;
}

export interface UiDictionary {
  siteName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  tryItNow: string;
  indexSourceLabel: string;
  explore: string;
  allLabel: string;
  searchPlaceholder: string;
  searchButton: string;
  submitPlugin: string;
  categories: string;
  newReleases: string;
  popularPlugins: string;
  mostDownloaded: string;
  sortNameAZ: string;
  filterNpmOnly: string;
  filterRecent7d: string;
  allPluginsCount: string;
  noResults: string;
  indexingBadge: string;
  stars: string;
  downloadsWeek: string;
  license: string;
  securityLevel: string;
  permissions: string;
  auditedCommit: string;
  cloudAgent: string;
  localVerified: string;
  overviewTitle: string;
  useCases: string;
  capabilities: string;
  installTitle: string;
  installHintSummary: string;
  installHintBody: string;
  metadataTitle: string;
  badgeTitle: string;
  copy: string;
  copied: string;
  copyCmdShort: string;
  verifiedPkg: string;
  configSchema: string;
  versionsMatrix: string;
  version: string;
  runtime: string;
  compat: string;
  published: string;
  changelog: string;
  translatedBanner: string;
  viewOriginal: string;
  translateReadmeBtn: string;
  translatingReadme: string;
  translateReadmeFailed: string;
  submitTitle: string;
  submitDesc: string;
  submitBtn: string;
  colPlugin: string;
  colRuntime: string;
  colSecurity: string;
  colMetrics: string;
  colAction: string;
  categoryLabels: Record<Category, string>;
  categoryGuidance: Partial<Record<Category, string>>;
}

const EN_DICT: UiDictionary = {
  siteName: 'DSH Registry',
  tagline: 'DeepSeek Harness Plugin Index & AI Encyclopedia',
  heroTitle: 'The Open Plugin Registry for DeepSeek Harness',
  heroSubtitle: 'Auto-indexed dsh.bundle plugins from npm & GitHub with AI-authored project overviews, version compatibility matrices, and one-line install commands.',
  tryItNow: 'TRY IT NOW',
  indexSourceLabel: 'DSH 0.2.1+ Index Source',
  explore: 'Explore',
  allLabel: 'All',
  searchPlaceholder: 'Search by plugin title, owner/repo, or npm package...',
  searchButton: 'Search',
  submitPlugin: 'Submit',
  categories: 'Categories',
  newReleases: 'Newest',
  popularPlugins: 'Popular',
  mostDownloaded: 'Downloads',
  sortNameAZ: 'A–Z',
  filterNpmOnly: 'npm one-click',
  filterRecent7d: 'Last 7 days',
  allPluginsCount: 'Indexed Plugins',
  noResults: 'No matching plugins found.',
  indexingBadge: 'Indexing',
  stars: 'Stars',
  downloadsWeek: 'Downloads / wk',
  license: 'License',
  securityLevel: 'Security',
  permissions: 'Permissions',
  auditedCommit: 'Audited Commit',
  cloudAgent: 'Cloud Agent',
  localVerified: 'Local Verified',
  overviewTitle: 'AI Project Overview',
  useCases: 'Use Cases',
  capabilities: 'Exposed Tools',
  installTitle: 'Install with DSH',
  installHintSummary: 'Host permissions & GitHub allowBuilds troubleshooting',
  installHintBody:
    'DSH Cordis plugins run inside your host process with your own filesystem, credential, and network permissions (tool approval prompts do not sandbox plugin code). Installing directly from GitHub source may pause on pnpm ERR_PNPM_IGNORED_BUILDS — add the exact printed package key under allowBuilds in your profile pnpm-workspace.yaml and re-run.',
  metadataTitle: 'Metadata',
  badgeTitle: 'README Badge',
  copy: 'Copy',
  copied: 'Copied',
  copyCmdShort: 'Copy dsh',
  verifiedPkg: 'npm verified',
  configSchema: 'Configuration',
  versionsMatrix: 'Versions & DSH Compatibility',
  version: 'Version',
  runtime: 'Runtime',
  compat: 'DSH Compat',
  published: 'Published',
  changelog: 'Changelog',
  translatedBanner: 'Translated by DeepSeek',
  viewOriginal: 'View Original',
  translateReadmeBtn: 'Translate README to EN',
  translatingReadme: 'Translating README…',
  translateReadmeFailed: 'Translation failed, please retry',
  submitTitle: 'Submit a Plugin',
  submitDesc: 'Submit a GitHub repository URL (monorepo #path supported), npm package name, or PyPI project URL.',
  submitBtn: 'Submit to Index',
  colPlugin: 'Plugin',
  colRuntime: 'Source',
  colSecurity: 'Security',
  colMetrics: 'Metrics',
  colAction: 'Install',
  categoryLabels: {
    agi: 'AGI Architecture',
    ui: 'UI Enhancements',
    usage: 'Usage & Billing',
    theme: 'Themes & Appearance',
    model: 'Models & Providers',
    identity: 'Identity & Communication',
    session: 'Sessions & Messages',
    memory: 'Memory',
    tools: 'Tools & Capabilities',
    wsl: 'WSL & Windows Interop',
    browser: 'Browser & Web',
    vision: 'Vision & Multimodal',
    voice: 'Voice & Audio',
    docs: 'Docs & Rendering',
    skill: 'Skills',
    workflow: 'Workflow & Automation',
    git: 'Git & Code Review',
    notify: 'Notifications & Integrations',
    dev: 'Development & Runtime',
    security: 'Security & Permissions',
    remote: 'Remote & Mobile',
    market: 'Plugin Markets & Managers',
    fun: 'Just for Fun',
    coding: 'Coding & Git',
    devops: 'DevOps',
    database: 'Database',
    search: 'Search',
    filesystem: 'Filesystem',
    productivity: 'Productivity',
    other: 'Other',
  },
  categoryGuidance: {
    agi: 'Multi-agent orchestration, self-reflection loops, autonomous planning, and long-horizon reasoning inside DeepSeek Harness.',
    ui: 'Sidebars, split panes, command palettes, shortcuts, layout upgrades, and status bars for dsh web and desktop.',
    usage: 'Token counters, context-window meters, cost estimators, and billing dashboards tracking conversation usage.',
    theme: 'Color schemes, typography presets, and visual themes that switch cleanly inside DeepSeek Harness.',
    model: 'Connectors for additional LLM providers, OpenAI-compatible gateways, Ollama/vLLM local endpoints, and multi-account routing.',
    identity: 'Agent personas, identity profiles, inter-agent messaging, and external channel bridges.',
    session: 'Conversation branching, history search, transcript export, and session management tools.',
    memory: 'Long-term memory, semantic recall, knowledge graphs, and cross-session context persistence.',
    tools: 'General agent tools, MCP bridges, shell helpers, and utility extensions for DeepSeek Harness.',
    wsl: 'Bridges between WSL and Windows terminals, clipboards, paths, and native desktop tools.',
    browser: 'Headless browser control, web scraping, page reading, and live UI verification plugins.',
    vision: 'Image understanding, screenshot annotation, OCR, and multimodal visual workflows.',
    voice: 'Speech-to-text, text-to-speech, voice chat, and audio processing extensions.',
    docs: 'Markdown, PDF, diagram, office document rendering, and knowledge base tools.',
    skill: 'Reusable DeepSeek Harness skill packs and domain-specific instruction bundles.',
    workflow: 'Scheduled jobs, automated pipelines, background tasks, and trigger-based workflows.',
    git: 'Git diff viewers, PR review helpers, worktree managers, and commit automation.',
    notify: 'Desktop alerts, webhook relays, Feishu/Slack/Telegram/WeChat notifications for task completion.',
    dev: 'Debuggers, log inspectors, hot-reload helpers, and runtime developer tooling for DSH.',
    security: 'Audit logs, secret scanning, access controls, and permission management helpers.',
    remote: 'Mobile companion UIs, LAN/Tailscale remote access, and cross-device DSH control.',
    market: 'Plugin storefronts, catalog managers, update checkers, and profile backup utilities.',
    fun: 'Desktop pets, mini-games, status companions, and lighthearted community experiments.',
  },
};

const ZH_DICT: UiDictionary = {
  siteName: 'DSH 插件注册表',
  tagline: 'DeepSeek Harness 插件索引与 AI 百科站',
  heroTitle: 'DeepSeek Harness 开放插件注册表',
  heroSubtitle: '自动聚合 npm 官方库与 GitHub 上的 dsh.bundle 插件，提供 AI 原创项目深度综述、版本兼容矩阵与一行 dsh 安装命令。',
  tryItNow: '快速体验',
  indexSourceLabel: 'DSH 0.2.1+ 官方索引源',
  explore: '插件榜',
  allLabel: '全部',
  searchPlaceholder: '按插件标题、owner/repo 或 npm 包名搜索...',
  searchButton: '搜索',
  submitPlugin: '提交插件',
  categories: '分类',
  newReleases: '最新收录',
  popularPlugins: 'Star 排行',
  mostDownloaded: '下载量',
  sortNameAZ: '名称 A–Z',
  filterNpmOnly: '仅看 npm 一键装',
  filterRecent7d: '近 7 天新增',
  allPluginsCount: '已收录插件',
  noResults: '未找到匹配的插件。',
  indexingBadge: 'AI 解析中',
  stars: 'Stars',
  downloadsWeek: '周下载量',
  license: '许可证',
  securityLevel: '安全等级',
  permissions: '权限边界',
  auditedCommit: '审计提交',
  cloudAgent: '云端 Agent',
  localVerified: '本地实测验证',
  overviewTitle: 'AI 项目深度介绍',
  useCases: '典型使用场景',
  capabilities: '暴露工具与能力',
  installTitle: 'DSH 安装命令',
  installHintSummary: '宿主权限说明与 GitHub allowBuilds 排错提示',
  installHintBody:
    '安装任何 DSH Cordis 插件都会以你的宿主进程权限运行（可访问本地文件、凭据与网络，工具审批无法沙盒隔离插件代码）。若从 GitHub 源码安装时遇到 pnpm 拦截（ERR_PNPM_IGNORED_BUILDS / ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED），请按终端提示把对应包名加入该 profile 的 pnpm-workspace.yaml 的 allowBuilds 后重试。',
  metadataTitle: '元信息',
  badgeTitle: 'README 徽章',
  copy: '复制',
  copied: '已复制',
  copyCmdShort: '复制命令',
  verifiedPkg: 'npm 已核验',
  configSchema: '配置参数',
  versionsMatrix: '历史版本与 DSH 兼容矩阵',
  version: '版本号',
  runtime: '运行时',
  compat: 'DSH 兼容',
  published: '发布时间',
  changelog: '更新日志',
  translatedBanner: '由 DeepSeek 翻译',
  viewOriginal: '查看原文',
  translateReadmeBtn: 'AI 翻译 README 为中文',
  translatingReadme: '正在调用 AI 翻译…',
  translateReadmeFailed: '翻译失败，请稍后重试',
  submitTitle: '提交新插件',
  submitDesc: '输入 GitHub 仓库链接（支持 Monorepo 子路径）、npm 包名或 PyPI 项目链接。',
  submitBtn: '提交并入库',
  colPlugin: '插件',
  colRuntime: '来源',
  colSecurity: '安全等级',
  colMetrics: '热度指标',
  colAction: '安装',
  categoryLabels: {
    agi: 'AGI 架构探索',
    ui: 'UI 增强',
    usage: '用量与计费',
    theme: '主题与外观',
    model: '模型与账号接入',
    identity: '身份与通信',
    session: '会话与消息',
    memory: '记忆',
    tools: '工具与能力',
    wsl: 'WSL 与 Windows 互操作',
    browser: '浏览器与网页',
    vision: '视觉与多模态',
    voice: '语音与音频',
    docs: '文档与渲染',
    skill: '技能包',
    workflow: '工作流与自动化',
    git: 'Git 与代码评审',
    notify: '通知与集成',
    dev: '开发与运行时',
    security: '安全与权限',
    remote: '远程与移动端',
    market: '插件市场与管理',
    fun: '娱乐',
    coding: '代码与 Git',
    devops: '运维部署',
    database: '数据库',
    search: '检索',
    filesystem: '文件系统',
    productivity: '效率协作',
    other: '其他',
  },
  categoryGuidance: {
    agi: '探索多智能体协同、自我反思、自主规划与长程推理的实验性插件。',
    ui: '面向 dsh web 与桌面端的界面增强：侧边栏、分屏、命令面板、快捷键与状态栏。',
    usage: 'Token 统计、上下文窗口占用条、费用估算与账单分析面板。',
    theme: 'DeepSeek Harness 配色方案、字体排版与视觉主题插件。',
    model: '接入更多模型厂商、OpenAI 兼容网关、Ollama/vLLM 本地推理与多账号路由。',
    identity: '智能体角色身份、多套人格配置、跨智能体通信与外部渠道桥接。',
    session: '会话分支、历史检索、对话导出与多会话管理增强。',
    memory: '长期记忆、语义召回、知识图谱与跨会话上下文持久化。',
    tools: '通用智能体工具、MCP 桥接与各类效率扩展能力。',
    wsl: '打通 WSL 与 Windows 的剪贴板、路径、终端及桌面程序互操作插件。',
    browser: '无头浏览器控制、网页抓取、页面阅读与前端自动化验证。',
    vision: '图像理解、截图标注、OCR 与多模态视觉工作流插件。',
    voice: '语音输入、语音合成（TTS）、语音对话与音频处理扩展。',
    docs: 'Markdown、PDF、图表、办公文档渲染与知识库工具。',
    skill: '可复用的 DeepSeek Harness 技能包与垂类领域指令集。',
    workflow: '定时任务、自动化流水线、后台作业与触发式工作流。',
    git: 'Git Diff 预览、PR 审查助手、Worktree 管理与提交自动化。',
    notify: '任务完成桌面提醒、Webhook 转发及飞书/钉钉/Telegram/Slack 通知。',
    dev: '调试器、日志检查、热重载辅助与 DSH 插件开发运行时工具。',
    security: '操作审计、密钥防泄漏、访问控制与权限管理辅助插件。',
    remote: '移动端适配界面、局域网/Tailscale 远程访问与跨设备控制。',
    market: '插件市场、索引源管理、更新检查与 Profile 备份恢复工具。',
    fun: '桌面宠物、趣味伴侣、小游戏与社区创意实验挂件。',
  },
};

const JA_DICT: UiDictionary = {
  siteName: 'DSH プラグイン登録簿',
  tagline: 'DeepSeek Harness プラグイン索引 & AI 百科',
  heroTitle: 'DeepSeek Harness オープン・プラグイン登録簿',
  heroSubtitle: 'npm と GitHub から dsh.bundle プラグインを自動収集。AI による詳細解説、バージョン互換表、1 行インストールコマンドを提供。',
  tryItNow: '今すぐ試す',
  indexSourceLabel: 'DSH 0.2.1+ インデックスソース',
  explore: '一覧',
  allLabel: 'すべて',
  searchPlaceholder: 'プラグイン名・owner/repo・npm パッケージ名で検索...',
  searchButton: '検索',
  submitPlugin: '登録',
  categories: 'カテゴリ',
  newReleases: '新着',
  popularPlugins: '人気順',
  mostDownloaded: 'ダウンロード数',
  sortNameAZ: 'A–Z',
  filterNpmOnly: 'npm 対応のみ',
  filterRecent7d: '直近 7 日間',
  allPluginsCount: '登録数',
  noResults: '該当するプラグインが見つかりません。',
  indexingBadge: 'AI 解析中',
  stars: 'Stars',
  downloadsWeek: '週間DL',
  license: 'ライセンス',
  securityLevel: 'セキュリティ',
  permissions: '権限範囲',
  auditedCommit: '監査コミット',
  cloudAgent: 'Cloud Agent',
  localVerified: 'ローカル検証済',
  overviewTitle: 'AI プロジェクト解説',
  useCases: 'ユースケース',
  capabilities: '公開ツール一覧',
  installTitle: 'DSH インストール',
  installHintSummary: 'ホスト権限と GitHub allowBuilds の注意点',
  installHintBody:
    'DSH Cordis プラグインはホストプロセスと同一権限で実行されます。GitHub ソースからのインストール時に pnpm がビルドスクリプトを停止した場合は、出力されたパッケージ名をプロファイルの pnpm-workspace.yaml の allowBuilds に追加して再実行してください。',
  metadataTitle: 'メタデータ',
  badgeTitle: 'README バッジ',
  copy: 'コピー',
  copied: 'コピー済',
  copyCmdShort: 'コマンド複製',
  verifiedPkg: 'npm 検証済',
  configSchema: '設定パラメータ',
  versionsMatrix: 'バージョン & DSH 互換性',
  version: 'バージョン',
  runtime: 'ランタイム',
  compat: 'DSH 互換',
  published: '公開日',
  changelog: '変更履歴',
  translatedBanner: 'DeepSeek による翻訳',
  viewOriginal: '原文を表示',
  translateReadmeBtn: 'README を日本語に翻訳',
  translatingReadme: '翻訳中…',
  translateReadmeFailed: '翻訳に失敗しました',
  submitTitle: 'プラグインを登録',
  submitDesc: 'GitHub リポジトリ URL（Monorepo 対応）、npm または PyPI パッケージ名を入力してください。',
  submitBtn: '登録キューへ送信',
  colPlugin: 'プラグイン',
  colRuntime: 'ソース',
  colSecurity: 'セキュリティ',
  colMetrics: '指標',
  colAction: '導入',
  categoryLabels: {
    agi: 'AGI アーキテクチャ',
    ui: 'UI 拡張',
    usage: '利用量・課金',
    theme: 'テーマ・外観',
    model: 'モデル・プロバイダ',
    identity: 'アイデンティティ・通信',
    session: 'セッション・メッセージ',
    memory: 'メモリ',
    tools: 'ツール・機能',
    wsl: 'WSL・Windows 連携',
    browser: 'ブラウザ・Web',
    vision: 'ビジョン・マルチモーダル',
    voice: '音声・オーディオ',
    docs: 'ドキュメント・描画',
    skill: 'スキルパック',
    workflow: 'ワークフロー・自動化',
    git: 'Git・コードレビュー',
    notify: '通知・連携',
    dev: '開発・ランタイム',
    security: 'セキュリティ',
    remote: 'リモート・モバイル',
    market: 'プラグイン市場・管理',
    fun: 'エンタメ',
    coding: 'コーディング',
    devops: 'DevOps',
    database: 'データベース',
    search: '検索',
    filesystem: 'ファイルシステム',
    productivity: '生産性',
    other: 'その他',
  },
  categoryGuidance: {},
};

export function getDictionary(locale: UiLocale): UiDictionary {
  if (locale === 'zh') return ZH_DICT;
  if (locale === 'ja') return JA_DICT;
  return EN_DICT;
}
