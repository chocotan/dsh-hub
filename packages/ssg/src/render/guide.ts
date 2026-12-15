import { renderSafeMarkdown, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { buildOgImageUrl } from '../seo.js';
import type { SsgCatalogData, SsgPluginRecord } from '../types.js';
import { renderLayout } from './layout.js';
import { renderPluginCards } from './table.js';

export interface GuideChapter {
  slug: string;
  order: number;
  readMinutes: number;
  categoryZh: string;
  categoryEn: string;
  titleZh: string;
  titleEn: string;
  summaryZh: string;
  summaryEn: string;
  keywordsZh: string;
  keywordsEn: string;
  bodyZhMd: string;
  bodyEnMd: string;
  /** Optional featured plugin category to render curated plugin cards at the bottom */
  featuredCategory?: string;
}

const STORE_TGZ_URL =
  'https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz';

export const GUIDE_CHAPTERS: readonly GuideChapter[] = [
  {
    slug: 'quick-start',
    order: 1,
    readMinutes: 4,
    categoryZh: '快速入门',
    categoryEn: 'Getting Started',
    titleZh: 'DeepSeek Harness (DSH) 快速安装与环境排查指南',
    titleEn: 'DeepSeek Harness (DSH) Quick Start & Troubleshooting',
    summaryZh: '从零安装 DeepSeek Harness（Node.js 22+ / pnpm）、启动 Web 界面、配置模型，以及解决 dsh: command not found 等高频报错。',
    summaryEn: 'Install DeepSeek Harness from scratch (Node.js 22+ / pnpm), launch dsh web, configure models, and fix common PATH / allowBuilds issues.',
    keywordsZh: 'DeepSeek Harness 安装,DSH 教程,dsh command not found,dsh web 启动,DeepSeek Harness 指南',
    keywordsEn: 'DeepSeek Harness install,DSH tutorial,dsh command not found,dsh web setup,DeepSeek Harness guide',
    bodyZhMd: `## 什么是 DeepSeek Harness (DSH)？

**DeepSeek Harness (DSH)** 是由 DeepSeek 开源的「一切皆插件（Everything is a Plugin）」Agent 运行时框架，底层基于 Cordis 组合包架构。无论是模型路由、工具调用、主题外观还是插件市场，都可以通过独立插件动态挂载。

## 1. 环境准备

- **Node.js**：推荐 \`Node.js >= 22.19\`（或 Node 24 LTS）
- **包管理器**：\`pnpm >= 10\`（安装和隔离插件 profile 时依赖 pnpm）

检查本机版本：

\`\`\`bash
node -v
pnpm -v
\`\`\`

## 2. 安装并启动 DSH Web

\`\`\`bash
# 全局安装 DeepSeek Harness CLI
npm install -g @deepseek-ai/dsh

# 启动本地 Web 界面（默认监听 3080 端口）
dsh web
\`\`\`

启动后终端会打印带一次性安全 Token 的本地地址（例如 \`http://127.0.0.1:3080/?token=...\`），浏览器打开即可进入对话与插件管理界面。

## 3. 常见报错排查

### 报错 1：\`zsh: command not found: dsh\`
- **原因**：使用桌面版 DSH Desktop 时，CLI 内置在应用包内而未自动加入系统 \`PATH\`；或者全局 npm bin 目录不在 \`PATH\` 中。
- **解决**：
  1. 若通过 npm 全局安装，运行 \`npm prefix -g\` 并将 \`<prefix>/bin\` 加入 \`~/.zshrc\` 或 \`~/.bashrc\`；
  2. 若使用 DSH Desktop，可在「设置 → CLI」开启安装命令行工具，或直接在 **DSH 插件页可视化粘贴 URL** 安装插件，无需敲终端命令。

### 报错 2：从 GitHub 安装插件提示 \`allowBuilds\`
- **原因**：pnpm 默认拦截源码包的 \`postinstall\` / \`prepare\` 构建脚本以保障供应链安全。
- **解决**：优先选择带 **npm 预构建包** 或 **\`.tgz\` 预构建 Release** 的插件（零构建秒装）；若确需从 GitHub 源码构建，按提示在 profile 的 \`pnpm-workspace.yaml\` 中放行对应包名即可。`,
    bodyEnMd: `## What is DeepSeek Harness (DSH)?

**DeepSeek Harness (DSH)** is DeepSeek's open-source *"Everything is a Plugin"* agent runtime built on Cordis bundles. Models, tools, UI themes, and marketplaces all attach cleanly as hot-pluggable bundles.

## 1. Prerequisites

- **Node.js**: \`>= 22.19\` (Node 24 LTS recommended)
- **Package Manager**: \`pnpm >= 10\`

\`\`\`bash
node -v
pnpm -v
\`\`\`

## 2. Install & Launch DSH Web

\`\`\`bash
npm install -g @deepseek-ai/dsh
dsh web
\`\`\`

Open the printed \`http://127.0.0.1:3080/?token=...\` URL in your browser to access chat and plugin management.

## 3. Common Troubleshooting

### \`command not found: dsh\`
- If installed globally via npm, ensure \`$(npm prefix -g)/bin\` is on your shell \`PATH\`.
- If using DSH Desktop, you can paste plugin package names or \`.tgz\` URLs directly into the **Plugins** UI without touching the terminal.

### \`allowBuilds\` prompt on GitHub installs
- pnpm blocks untrusted lifecycle build scripts by default. Prefer **prebuilt npm packages** or **prebuilt \`.tgz\` release bundles** whenever available.`,
  },
  {
    slug: 'install-store',
    order: 2,
    readMinutes: 3,
    categoryZh: '客户端插件商店',
    categoryEn: 'In-App Store',
    titleZh: '在 DSH 中安装「插件商店」：AI 选插件、免重启换主题与网页一键安装',
    titleEn: 'Install the Native DSH Plugin Store Inside DeepSeek Harness',
    summaryZh: '一步安装 123 KB 预构建版 DeepSeek Guide 插件商店，在 DSH 左侧导航栏直接浏览 15,700+ 插件、启用 AI 语义选插件、一键换主题与网页端直连安装。',
    summaryEn: 'Install our 123 KB prebuilt DSH Plugin Store directly into your DSH sidebar for AI semantic discovery, zero-restart theme switching, pre-install permission audits, and web-to-DSH one-click install.',
    keywordsZh: 'DSH 插件商店安装,dsh-store-plugin,DSH 左侧栏插件商店,DSH 换主题,DSH AI 选插件',
    keywordsEn: 'DSH plugin store install,dsh-store-plugin,DSH sidebar marketplace,DSH theme switcher,DSH AI plugin finder',
    bodyZhMd: `## 方式一：预构建单包秒装（推荐，123 KB 零构建）

在终端执行（或在 DSH「插件」页直接粘贴下方 URL）：

\`\`\`bash
dsh plugin --profile web add ${STORE_TGZ_URL}
\`\`\`

## 方式二：直接从 GitHub 仓库安装

\`\`\`bash
dsh plugin --profile web add https://github.com/chocotan/dsh-hub
\`\`\`

安装完成后重启一次 \`dsh web\` 并刷新浏览器，即可在 **左侧主导航栏「插件」下方看到「插件商店」** 图标（同时也在「插件 → DSH 商店」与「设置」中提供入口）。

## 核心特性一览

| 功能模块 | 能力亮点 |
|---|---|
| **全量目录直连** | 实时同步 DeepSeek Guide 15,700+ 社区插件，支持按 Stars / 周下载 / 更新时间 / 仅 npm 一键装筛选 |
| **AI 语义选插件三件套** | 内置「✨ AI 搜索」「✨ AI 猜你喜欢」与对话 \`/find-plugin\` 指令，直接复用你 DSH 已配的默认模型，零额外 API Key |
| **主题免重启切换** | 「主题」标签页接入宿主 \`ctx.theme\`，系统浅/深色与已装社区主题免重启互斥切换，下方直连 60+ 热门主题商店 |
| **装前安全与权限扫描** | 安装前静态扫描读写文件、联网访问、命令执行与构建脚本风险，并展示双语 GitHub README |
| **网页端一键唤起安装** | 在 \`deepseek.guide\` 任意插件详情页点击「**在本地 DSH 中安装**」，自动跳回本地 DSH 并弹出安全确认框 |
| **备份与云同步** | 支持插件与收藏清单校验恢复（失败自动回滚）、WebDAV / GitHub 私有 Gist 云同步与宿主诊断导出 |`,
    bodyEnMd: `## Option 1: Prebuilt Tarball (Recommended — 123 KB, Zero Build)

Run in terminal or paste the URL directly into the DSH **Plugins** page:

\`\`\`bash
dsh plugin --profile web add ${STORE_TGZ_URL}
\`\`\`

## Option 2: Install from GitHub Repository

\`\`\`bash
dsh plugin --profile web add https://github.com/chocotan/dsh-hub
\`\`\`

Restart \`dsh web\` and refresh your browser. **DSH Store** appears directly in the left sidebar beneath **Plugins** (as well as inside the Plugins tab and Settings).

## Highlights

- **15,700+ Plugins**: Instant filtering by Stars, weekly downloads, category, and one-click npm availability.
- **AI Plugin Discovery**: Toggle **AI Search**, click **AI Picks**, or type \`/find-plugin\` in chat — reuses your configured DSH host model with zero extra API keys.
- **Zero-Restart Theme Switcher**: Switch between light, dark, system, and installed community themes instantaneously via \`ctx.theme\`.
- **Pre-Install Permission Audit**: Inspect file, network, shell command, and build-script signals before confirming install.
- **Web → Local DSH Deep Link**: Click **Install in Local DSH** on any \`deepseek.guide\` plugin page to jump straight to your local store confirmation dialog.`,
  },
  {
    slug: 'essential-plugins',
    order: 3,
    readMinutes: 5,
    categoryZh: '精选推荐',
    categoryEn: 'Curated Picks',
    titleZh: '2026 DeepSeek Harness 必装高口碑插件分类精选',
    titleEn: 'Essential High-Signal DeepSeek Harness Plugins (2026)',
    summaryZh: '按场景梳理 DeepSeek Harness 最值得优先安装的免费模型接入、长期记忆、主题外观、开发工具与安全护栏插件。',
    summaryEn: 'A curated starter stack of the highest-signal DSH plugins across free model providers, persistent memory, UI themes, developer tools, and safety guards.',
    keywordsZh: 'DSH 必装插件,DeepSeek Harness 推荐插件,DSH 免费模型插件,DSH 主题插件,DSH 记忆插件',
    keywordsEn: 'best DSH plugins,DeepSeek Harness recommended plugins,DSH free model plugin,DSH themes,DSH memory plugins',
    featuredCategory: 'model',
    bodyZhMd: `## 建议的「开箱即用」插件组合

面对 15,700+ 社区插件，新手不必逐个试错，建议按以下 5 个维度挑选第一批装机插件：

1. **插件市场与可视化管理**：安装本商店客户端插件（\`dsh-store-plugin\`），获得左侧栏商店、AI 选插件与一键换主题能力。
2. **模型与账号接入**：通过免费模型车道或 OpenAI 兼容网关插件，快速扩展多模型对比与降级路由能力。
3. **长期记忆（Memory）**：为不同代码仓库建立隔离的长期记忆与决策沉淀，跨会话记住项目规范。
4. **主题与界面增强**：在商店「主题」标签页挑选一套耐看的护眼浅色/深色主题或桌面皮肤，支持免重启切换。
5. **安全与权限护栏**：涉及终端执行、数据库写入或外部网络请求时，优先开启装前权限扫描并搭配只读顾问/审计插件。

下方为你自动列出当前社区人气最高的模型与接入类高星插件，点击即可查看介绍与一键安装命令：`,
    bodyEnMd: `## Recommended Starter Stack

With 15,700+ community plugins indexed, start with one high-signal plugin in each of these 5 slots:

1. **In-App Store**: Install \`dsh-store-plugin\` for visual discovery, AI recommendations, and one-click theme switching.
2. **Model Providers & Routing**: Add multi-provider or fallback routing plugins to compare frontier models side by side.
3. **Repository-Scoped Memory**: Persist architectural decisions and codebase conventions across sessions.
4. **UI Themes**: Browse the **Themes** tab for zero-restart visual skins tuned to your display.
5. **Safety & Audit Guards**: Pair high-privilege tools with read-only advisor or pre-execution guard plugins.

Explore the highest-starred model & provider plugins below:`,
  },
  {
    slug: 'build-a-plugin',
    order: 4,
    readMinutes: 6,
    categoryZh: '插件开发',
    categoryEn: 'Plugin Development',
    titleZh: '10 分钟开发并发布你的第一个 DeepSeek Harness 插件',
    titleEn: 'Build & Ship Your First DeepSeek Harness Plugin in 10 Minutes',
    summaryZh: '手把手讲解 package.json 的 dsh.bundle 声明、cordis.patch.yml、左侧边栏槽位注册、浏览器模块 ID 匹配避坑与打包 .tgz 发布流程。',
    summaryEn: 'Step-by-step walkthrough of dsh.bundle declarations, cordis.patch.yml, sidebar.panellist slots, browser client module ID pitfalls, and .tgz / npm publishing.',
    keywordsZh: 'DSH 插件开发,DeepSeek Harness 插件开发教程,dsh.bundle,cordis.patch.yml,sidebar.panellist',
    keywordsEn: 'build DSH plugin,DeepSeek Harness plugin development,dsh.bundle,cordis.patch.yml,sidebar.panellist',
    bodyZhMd: `## 1. 最小可运行的目录结构

一个完整的全栈（服务端路由 + 前端界面）DSH 插件只需 4 个核心文件：

\`\`\`text
my-dsh-plugin/
├── package.json         # 声明 dsh.bundle 与 exports["./client"]
├── cordis.patch.yml     # 告诉 DSH 启动时挂载哪个服务端模块
├── lib/server/index.js  # Cordis 服务端插件（注册 HTTP 路由/工具/命令）
└── client/client.js     # 浏览器端模块（注册侧边栏/标签页/设置面板）
\`\`\`

## 2. \`package.json\` 关键字段

\`\`\`json
{
  "name": "my-dsh-plugin",
  "version": "0.1.0",
  "type": "module",
  "main": "lib/server/index.js",
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "inject": [
        "@deepseek-ai/dsh-client-ui-renderer",
        "@deepseek-ai/dsh-client-ui-sidebar",
        "@deepseek-ai/dsh-client-locale",
        "@deepseek-ai/dsh-client-ui-theme"
      ],
      "platform": "web"
    }
  },
  "exports": {
    ".": "./lib/server/index.js",
    "./client": "./client/client.js",
    "./cordis.patch.yml": "./cordis.patch.yml"
  }
}
\`\`\`

## 3. 避坑指南：为什么安装成功却「看不到入口」？

这是 DSH 插件开发最高频的坑，务必核对两点：
1. **浏览器模块 ID 必须严格等于 \`package.json\` 的 \`name\`**：DSH 客户端通过 \`window.__ModuleLoader__.load({ id: "<package.json name>", factory })\` 匹配插件。若根 \`package.json\` 名字和构建产物里的 \`id\` 不一致，DSH 会静默跳过 \`apply(ctx)\`。
2. **主面板要自带滚动容器**：挂载到左侧边栏 \`main\` 插槽的面板，宿主容器是 \`height: 100%; overflow: hidden;\`，插件根容器必须加 \`height: 100%; overflow-y: auto;\` 才能正常上下滚动。

## 4. 打包预构建 \`.tgz\` 并提交收录

\`\`\`bash
pnpm build
pnpm pack
# 本地自测安装
dsh plugin --profile web add ./my-dsh-plugin-0.1.0.tgz
\`\`\`

发布到 npm 或 GitHub 后，在顶部点击 **「提交插件」** 即可自动通过验证并收录进 DeepSeek Guide 目录。`,
    bodyEnMd: `## 1. Minimal Full-Stack Layout

\`\`\`text
my-dsh-plugin/
├── package.json         # Declares dsh.bundle and exports["./client"]
├── cordis.patch.yml     # Mounts the server entry in Cordis
├── lib/server/index.js  # Server plugin (routes, tools, slash commands)
└── client/client.js     # Browser bundle (sidebar / tab / settings slots)
\`\`\`

## 2. Critical Pitfalls to Avoid

1. **Client Module ID MUST Match \`package.json\` \`name\`**: DSH's browser loader resolves \`window.__ModuleLoader__.load({ id: "<pkg.name>", factory })\`. Any mismatch silently prevents \`apply(ctx)\` from mounting.
2. **Own Your Vertical Scroller in \`main\` Slots**: DSH's \`main\` viewport uses \`height: 100%; overflow: hidden;\`. Wrap your panel root in a \`height: 100%; overflow-y: auto;\` container so long pages scroll smoothly.

## 3. Pack & Submit

\`\`\`bash
pnpm build && pnpm pack
dsh plugin --profile web add ./my-dsh-plugin-0.1.0.tgz
\`\`\`

Once published to npm or GitHub, click **Submit** in the top navigation to index your plugin on DeepSeek Guide.`,
  },
  {
    slug: 'cli-cheatsheet',
    order: 5,
    readMinutes: 3,
    categoryZh: '命令速查',
    categoryEn: 'CLI Reference',
    titleZh: 'DSH CLI 与插件管理常用命令速查手册',
    titleEn: 'DSH CLI & Plugin Management Cheatsheet',
    summaryZh: '汇总日常最高频的 dsh web、dsh plugin add/remove/list、npm/GitHub/Monorepo 子路径与 .tgz 离线包安装命令。',
    summaryEn: 'Quick reference for dsh web, dsh plugin add/remove/list, npm packages, GitHub monorepo #path: syntax, and .tgz tarball installs.',
    keywordsZh: 'dsh plugin add 命令,DSH CLI 速查,dsh profile web,github subpath 安装,dsh 命令大全',
    keywordsEn: 'dsh plugin add command,DSH CLI cheatsheet,dsh profile web,github subpath install,dsh commands',
    bodyZhMd: `## 启动与 Profile 管理

\`\`\`bash
# 启动 Web 服务（默认 3080 端口）
dsh web

# 指定端口并禁止自动弹浏览器
dsh web --port 3090 --no-open

# 查看已安装插件列表
dsh plugin --profile web list
\`\`\`

## 四种插件安装语法

| 来源类型 | 安装命令示例 | 适用场景 |
|---|---|---|
| **npm 预构建包（推荐）** | \`dsh plugin --profile web add <pkg-name>\` | 零构建、下载快、支持版本锁定 |
| **GitHub Release \`.tgz\`** | \`dsh plugin --profile web add https://.../plugin.tgz\` | 免发 npm 也能零构建秒装 |
| **GitHub 仓库根目录** | \`dsh plugin --profile web add github:owner/repo\` | 尝鲜最新开发分支 |
| **GitHub Monorepo 子目录** | \`dsh plugin --profile web add "github:owner/repo#path:/packages/sub"\` | 多包仓库里的单个插件 |

## 卸载与升级

\`\`\`bash
# 卸载指定插件
dsh plugin --profile web remove <pkg-name>

# 升级到最新版本（或直接在插件商店「已安装」页一键升级）
dsh plugin --profile web add <pkg-name>@latest
\`\`\``,
    bodyEnMd: `## Launch & Profiles

\`\`\`bash
dsh web
dsh web --port 3090 --no-open
dsh plugin --profile web list
\`\`\`

## Four Install Forms

| Source | Command | Best For |
|---|---|---|
| **npm package (recommended)** | \`dsh plugin --profile web add <pkg-name>\` | Prebuilt, fast, versioned |
| **Prebuilt \`.tgz\` URL** | \`dsh plugin --profile web add https://.../plugin.tgz\` | Zero-build GitHub Releases |
| **GitHub repository** | \`dsh plugin --profile web add github:owner/repo\` | Latest default branch |
| **GitHub monorepo subpath** | \`dsh plugin --profile web add "github:owner/repo#path:/packages/sub"\` | Nested packages |

## Remove & Upgrade

\`\`\`bash
dsh plugin --profile web remove <pkg-name>
dsh plugin --profile web add <pkg-name>@latest
\`\`\``,
  },
];

export function guidePath(slug: string): string {
  return `/guide/${slug}/`;
}

export function renderGuideHubPage(params: {
  locale: UiLocale;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, urls, config, cssHref, jsHref } = params;
  const isZh = locale === 'zh';

  const fullTitle = isZh
    ? 'DeepSeek Harness (DSH) 实战指南与插件开发教程 | DeepSeek Guide'
    : 'DeepSeek Harness (DSH) Complete Guide & Plugin Tutorials | DeepSeek Guide';
  const description = isZh
    ? 'DeepSeek Harness (DSH) 一站式中文实战指南：从零安装排错、可视化插件商店上手、必装高口碑插件清单到 10 分钟开发发布你的第一个 DSH 插件。'
    : 'Complete DeepSeek Harness (DSH) handbook: quick start, installing the native plugin store, curated essential plugins, plugin development, and CLI cheatsheet.';

  const cardsHtml = GUIDE_CHAPTERS.map((ch) => {
    const href = urls.localizedPath(locale, guidePath(ch.slug));
    return `<a class="guide-card" href="${escHtml(href)}">
  <div class="guide-card-top">
    <span class="guide-step mono">0${ch.order}</span>
    <span class="cat-badge">${escHtml(isZh ? ch.categoryZh : ch.categoryEn)}</span>
    <span class="mono muted" style="margin-left:auto;font-size:11.5px;">${ch.readMinutes} ${isZh ? '分钟' : 'min'}</span>
  </div>
  <h2>${escHtml(isZh ? ch.titleZh : ch.titleEn)}</h2>
  <p>${escHtml(isZh ? ch.summaryZh : ch.summaryEn)}</p>
  <div class="guide-card-foot">
    <span>${isZh ? '阅读章节 →' : 'Read guide →'}</span>
  </div>
</a>`;
  }).join('\n');

  const bodyHtml = `
<nav class="page-breadcrumb" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${isZh ? '插件榜' : 'Plugins'}</a>
  <span class="sep">/</span>
  <span class="sec-text">${isZh ? 'Harness 指南' : 'Harness Guide'}</span>
</nav>

<header class="guide-hub-hero">
  <div class="hero-kicker mono">DEEPSEEK HARNESS HANDBOOK</div>
  <h1>${isZh ? 'DeepSeek Harness 实战指南' : 'DeepSeek Harness Practical Guide'}</h1>
  <p>${escHtml(description)}</p>
</header>

<section class="guide-hub-grid">
  ${cardsHtml}
</section>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: fullTitle,
    description,
    url: urls.absoluteLocalizedUrl(locale, '/guide/'),
    inLanguage: isZh ? 'zh-CN' : 'en',
  };

  return renderLayout({
    locale,
    title: isZh ? 'Harness 实战指南' : 'Harness Guide',
    fullTitle,
    description,
    keywords: isZh
      ? 'DeepSeek Harness 指南,DSH 教程,DSH 插件安装教程,DSH 插件开发,DeepSeek Guide'
      : 'DeepSeek Harness guide,DSH tutorial,DSH plugin development,DeepSeek Guide',
    pathWithoutLocale: '/guide/',
    jsonLd,
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}

export async function renderGuideChapterPage(params: {
  locale: UiLocale;
  chapter: GuideChapter;
  catalog: SsgCatalogData;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): Promise<string> {
  const { locale, chapter, catalog, urls, config, cssHref, jsHref } = params;
  const isZh = locale === 'zh';
  const title = isZh ? chapter.titleZh : chapter.titleEn;
  const summary = isZh ? chapter.summaryZh : chapter.summaryEn;
  const bodyHtmlMd = await renderSafeMarkdown(isZh ? chapter.bodyZhMd : chapter.bodyEnMd);

  const idx = GUIDE_CHAPTERS.findIndex((c) => c.slug === chapter.slug);
  const prev = idx > 0 ? GUIDE_CHAPTERS[idx - 1] : null;
  const next = idx >= 0 && idx + 1 < GUIDE_CHAPTERS.length ? GUIDE_CHAPTERS[idx + 1] : null;

  let featuredPlugins: SsgPluginRecord[] = [];
  if (chapter.featuredCategory) {
    featuredPlugins = (catalog.byCategory.get(chapter.featuredCategory as SsgPluginRecord['category']) ?? []).slice(0, 6);
  }

  const featuredHtml =
    featuredPlugins.length > 0
      ? `<section style="margin-top:32px;">
  <div class="sec-bar">
    <h2 class="sec-bar-title" style="margin:0;">${isZh ? '高星精选插件推荐' : 'Featured High-Signal Plugins'}</h2>
    <a class="link" style="font-size:12.5px;" href="${escHtml(urls.localizedPath(locale, '/'))}">${isZh ? '浏览全部插件 →' : 'Browse all plugins →'}</a>
  </div>
  ${renderPluginCards({ plugins: featuredPlugins, locale, urls })}
</section>`
      : '';

  const bodyHtml = `
<div class="guide-article-wrap">
  <nav class="page-breadcrumb" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${isZh ? '插件榜' : 'Plugins'}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/guide/'))}">${isZh ? 'Harness 指南' : 'Harness Guide'}</a>
    <span class="sep">/</span>
    <span class="sec-text">${escHtml(isZh ? chapter.categoryZh : chapter.categoryEn)}</span>
  </nav>

  <header class="guide-article-head">
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
      <span class="guide-step mono">0${chapter.order}</span>
      <span class="cat-badge">${escHtml(isZh ? chapter.categoryZh : chapter.categoryEn)}</span>
      <span class="mono muted" style="font-size:12px;">${chapter.readMinutes} ${isZh ? '分钟阅读' : 'min read'}</span>
    </div>
    <h1>${escHtml(title)}</h1>
    <p class="guide-article-lead">${escHtml(summary)}</p>
  </header>

  <article class="prose guide-prose">
    ${bodyHtmlMd}
  </article>

  ${featuredHtml}

  <nav class="guide-nav-foot" aria-label="Chapter Navigation">
    ${
      prev
        ? `<a class="guide-nav-link" href="${escHtml(urls.localizedPath(locale, guidePath(prev.slug)))}"><span class="muted mono">← ${isZh ? '上一章' : 'Previous'}</span><strong>${escHtml(isZh ? prev.titleZh : prev.titleEn)}</strong></a>`
        : '<span></span>'
    }
    ${
      next
        ? `<a class="guide-nav-link guide-nav-next" href="${escHtml(urls.localizedPath(locale, guidePath(next.slug)))}"><span class="muted mono">${isZh ? '下一章' : 'Next'} →</span><strong>${escHtml(isZh ? next.titleZh : next.titleEn)}</strong></a>`
        : `<a class="guide-nav-link guide-nav-next" href="${escHtml(urls.localizedPath(locale, '/'))}"><span class="muted mono">${isZh ? '回到商店' : 'Explore'} →</span><strong>${isZh ? '浏览 15,700+ DSH 开源插件' : 'Browse 15,700+ DSH Plugins'}</strong></a>`
    }
  </nav>
</div>`;

  const pathWithoutLocale = guidePath(chapter.slug);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    description: summary,
    url: urls.absoluteLocalizedUrl(locale, pathWithoutLocale),
    inLanguage: isZh ? 'zh-CN' : 'en',
    publisher: { '@type': 'Organization', name: 'DeepSeek Guide', url: urls.siteUrl },
  };

  return renderLayout({
    locale,
    title,
    fullTitle: `${title} | DeepSeek Guide`,
    description: summary,
    keywords: isZh ? chapter.keywordsZh : chapter.keywordsEn,
    pathWithoutLocale,
    jsonLd,
    ogImage: buildOgImageUrl(urls, locale),
    ogType: 'article',
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
