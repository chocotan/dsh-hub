import type { Category, ReadmeLang, UiLocale } from '@dsh/core';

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
  aiNews: string;
  aiDailyDigest: string;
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
  overviewTitle: string;
  capabilities: string;
  installTitle: string;
  copy: string;
  copied: string;
  copyCmdShort: string;
  configSchema: string;
  versionsMatrix: string;
  version: string;
  runtime: string;
  compat: string;
  published: string;
  changelog: string;
  translatedBanner: string;
  viewOriginal: string;
  requestTranslateBtn: string;
  requestOverviewBtn: string;
  loadingReadme: string;
  submitTitle: string;
  submitDesc: string;
  submitBtn: string;
  colPlugin: string;
  colRuntime: string;
  colMetrics: string;
  colAction: string;
  categoryLabels: Record<Category, string>;
  categoryGuidance: Partial<Record<Category, string>>;
}

const EN_DICT: UiDictionary = {
  siteName: 'DeepSeek Guide',
  tagline: 'DeepSeek Harness Plugin Index & Daily AI Digest',
  heroTitle: 'The Open Plugin Registry for DeepSeek Harness',
  heroSubtitle:
    'Auto-indexed dsh.bundle plugins from npm & GitHub with AI-authored project overviews, version compatibility matrices, and one-line install commands.',
  tryItNow: 'TRY IT NOW',
  indexSourceLabel: 'DSH 0.2.1+ Index Source',
  explore: 'Explore',
  allLabel: 'All',
  searchPlaceholder: 'Search by plugin title, owner/repo, or npm package...',
  searchButton: 'Search',
  submitPlugin: 'Submit',
  aiNews: 'AI News',
  aiDailyDigest: 'Daily Digest',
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
  overviewTitle: 'AI Project Overview',
  capabilities: 'Exposed Tools',
  installTitle: 'Install with DSH',
  copy: 'Copy',
  copied: 'Copied',
  copyCmdShort: 'Copy dsh',
  configSchema: 'Configuration',
  versionsMatrix: 'Versions & DSH Compatibility',
  version: 'Version',
  runtime: 'Runtime',
  compat: 'DSH Compat',
  published: 'Published',
  changelog: 'Changelog',
  translatedBanner: 'Translated by DeepSeek',
  viewOriginal: 'View Original',
  requestTranslateBtn: 'Request EN README & AI Guide via GitHub',
  requestOverviewBtn: 'Request AI Overview via GitHub',
  loadingReadme: 'Loading README from GitHub…',
  submitTitle: 'Submit a Plugin',
  submitDesc: 'Submit a GitHub repository URL (monorepo #path supported) or npm package name via automated GitHub Issue intake.',
  submitBtn: 'Open Pre-filled GitHub Submission',
  colPlugin: 'Plugin',
  colRuntime: 'Source',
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
  siteName: 'DeepSeek Guide',
  tagline: 'DeepSeek Harness 开放插件注册表与每日 AI 日报',
  heroTitle: 'DeepSeek Harness 开放插件注册表',
  heroSubtitle: '自动聚合 npm 官方库与 GitHub 上的 dsh.bundle 插件，提供 AI 原创项目深度综述、版本兼容矩阵与一行 dsh 安装命令。',
  tryItNow: '快速体验',
  indexSourceLabel: 'DSH 0.2.1+ 官方索引源',
  explore: '插件榜',
  allLabel: '全部',
  searchPlaceholder: '按插件标题、owner/repo 或 npm 包名搜索...',
  searchButton: '搜索',
  submitPlugin: '提交插件',
  aiNews: 'AI 新闻',
  aiDailyDigest: 'AI 日报',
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
  overviewTitle: 'AI 项目深度介绍',
  capabilities: '暴露工具与能力',
  installTitle: 'DSH 安装命令',
  copy: '复制',
  copied: '已复制',
  copyCmdShort: '复制命令',
  configSchema: '配置参数',
  versionsMatrix: '历史版本与 DSH 兼容矩阵',
  version: '版本号',
  runtime: '运行时',
  compat: 'DSH 兼容',
  published: '发布时间',
  changelog: '更新日志',
  translatedBanner: '由 DeepSeek 翻译',
  viewOriginal: '查看原文',
  requestTranslateBtn: '提交翻译 README / 生成 AI 精评请求',
  requestOverviewBtn: '请求生成 AI 深度介绍',
  loadingReadme: '正在从 GitHub 加载 README…',
  submitTitle: '提交新插件',
  submitDesc: '输入 GitHub 仓库链接（支持 Monorepo 子路径）或 npm 包名，一键提交 GitHub Issue 自动校验并收录上线。',
  submitBtn: '打开预填 GitHub 提交单',
  colPlugin: '插件',
  colRuntime: '来源',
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
  siteName: 'DeepSeek Guide',
  tagline: 'DeepSeek Harness プラグイン索引 & AI デイリー',
  heroTitle: 'DeepSeek Harness オープン・プラグイン登録簿',
  heroSubtitle: 'npm と GitHub から dsh.bundle プラグインを自動収集。AI による詳細解説、バージョン互換表、1 行インストールコマンドを提供。',
  tryItNow: '今すぐ試す',
  indexSourceLabel: 'DSH 0.2.1+ インデックスソース',
  explore: '一覧',
  allLabel: 'すべて',
  searchPlaceholder: 'プラグイン名・owner/repo・npm パッケージ名で検索...',
  searchButton: '検索',
  submitPlugin: '登録',
  aiNews: 'AI ニュース',
  aiDailyDigest: 'AI 日報',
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
  overviewTitle: 'AI プロジェクト解説',
  capabilities: '公開ツール一覧',
  installTitle: 'DSH インストール',
  copy: 'コピー',
  copied: 'コピー済',
  copyCmdShort: 'コマンド複製',
  configSchema: '設定パラメータ',
  versionsMatrix: 'バージョン & DSH 互換性',
  version: 'バージョン',
  runtime: 'ランタイム',
  compat: 'DSH 互換',
  published: '公開日',
  changelog: '変更履歴',
  translatedBanner: 'DeepSeek による翻訳',
  viewOriginal: '原文を表示',
  requestTranslateBtn: 'GitHub で README 翻訳 / AI 解説を依頼',
  requestOverviewBtn: 'AI 解説生成を依頼',
  loadingReadme: 'GitHub から README を読み込み中…',
  submitTitle: 'プラグインを登録',
  submitDesc: 'GitHub リポジトリ URL または npm パッケージ名から自動検証 Issue を作成します。',
  submitBtn: 'GitHub 登録フォームを開く',
  colPlugin: 'プラグイン',
  colRuntime: 'ソース',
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
