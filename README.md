# DeepSeek Guide — DSH 插件商店与实战指南

[![Deploy GitHub Pages](https://github.com/chocotan/dsh-hub/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/chocotan/dsh-hub/actions/workflows/deploy-pages.yml)
[![Prebuilt Release](https://img.shields.io/badge/DSH%20Plugin-124KB%20Prebuilt-2563eb)](https://github.com/chocotan/dsh-hub/releases/tag/dsh-plugin-latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981)](LICENSE)

面向 **DeepSeek Harness (DSH)** 的开源插件商店与生态门户：包含 **Web 官网（15,700+ 插件索引 + 实战指南 + 每日 AI 热点）** 与 **DSH 客户端原生插件商店（`DeepSeek Guide 插件商店`）**。

- **插件商店官网（中文）**：https://deepseek.guide/
- **English Storefront**：https://deepseek.guide/en/
- **DeepSeek Harness 实战指南**：https://deepseek.guide/guide/
- **每日 AI 热点与日报**：https://deepseek.guide/news/
- **DSH 0.2.1+ 官方 Format-1 索引源**：`https://deepseek.guide/index.json`

---

## 快速安装到 DSH（将插件商店装进 DeepSeek Harness）

### 方式一：DSH 桌面版 / Web 界面可视化安装（推荐，免敲命令）

1. 打开你的 DSH，点击左侧导航栏 **「插件」→「+ 添加插件」**；
2. 直接粘贴下方的预构建单包地址（仅 124 KB，零构建秒装）：
   ```text
   https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz
   ```
3. 安装完成后重启一次 DSH，刷新浏览器，即可在 **左侧主导航栏「插件」下方看到「插件商店」** 图标入口。

### 方式二：终端 CLI 一键安装（推荐）

```bash
dsh plugin --profile web add https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz
```

### 方式三：从 GitHub 仓库直装

```bash
dsh plugin --profile web add https://github.com/chocotan/dsh-hub
```

> 安装完成后也可在 [deepseek.guide](https://deepseek.guide/) 任意插件详情页点击 **「在本地 DSH 中安装 ↗」**，自动唤起本地 DSH 插件商店并弹出装前安全与权限扫描确认框。

---

## 核心特性

### 1. DSH 客户端原生「DeepSeek Guide 插件商店」
- **三处原生入口**：左侧导航栏顶层固定入口「插件商店」、插件页子标签、设置页分区，在 DSH 插件列表内原生显示中文名称与品牌图标。
- **AI 语义选插件三件套**：
  - **✨ AI 搜索**：自然语言描述需求，本地初筛 + 复用 DSH 宿主默认模型精排推荐（零额外 API Key，无模型时自动降级本地语义匹配）。
  - **✨ AI 猜你喜欢**：基于已安装与收藏偏好，智能推荐互补插件。
  - **对话 `/find-plugin` 指令 & Agent 工具**：在聊天框输入 `/find-plugin 帮我找个免费模型插件` 直接选插件。
- **主题免重启一键切换**：接入宿主 `ctx.theme` 服务，已装主题互斥切换立即生效，并内置社区主题商店。
- **装前安全与权限静态扫描**：安装前扫描读写文件、联网访问、命令执行与构建脚本风险，并实时拉取 GitHub 双语 README 与 npm 版本信息。
- **备份恢复与云同步**：支持校验预览、失败回滚、WebDAV / GitHub Private Gist 云同步、安全重启助手与宿主诊断日志导出。

### 2. Web 插件商店与 AI 资讯门户（`deepseek.guide`）
- **15,700+ 自动收录插件**：覆盖 23 个官方分类，支持默认 3 列商店卡片与列表双视图切换、热门项目标签筛选与毫秒级前端搜索。
- **DeepSeek Harness 实战指南（`/guide/`）**：中英双语教程覆盖安装排错、插件商店使用、必装插件精选、10 分钟开发插件与 CLI 速查。
- **每日 AI 热点与日报（`/news/`）**：每日自动采编大模型、多模态、AI 公司与业界深度文章，并输出 Google News Sitemap 与 RSS。
- **100% 免费静态架构**：由 `@dsh/ssg` 在数秒内构建并部署至 GitHub Pages，SQLite 目录快照滚动托管于 GitHub Release `data-snapshot`。

---

## 发布插件到 npm（维护者指南）

独立插件包位于 [`packages/dsh-plugin/`](packages/dsh-plugin/)（包名 `dsh-store-plugin`），已完整配置 `dsh.bundle`、`exports`、`locale/*.json` 与 `icon.svg`：

- **本地发布**：
  ```bash
  npm login
  pnpm --filter dsh-store-plugin build
  cd packages/dsh-plugin && npm publish --access public
  ```
- **GitHub Actions 自动发布**：在仓库 Secrets 添加 `NPM_TOKEN` 后，进入 Actions 手动运行 **Publish DSH Plugin to npm & Release**（`.github/workflows/publish-npm.yml`）即可一键构建、发布至 npm 并同步刷新 `dsh-plugin-latest` `.tgz`。

---

## 本地开发

```bash
pnpm install
# 解压最新 SQLite 快照并本地构建预览静态站
pnpm run snapshot:unpack -- --in dist-data/dsh-catalog.sqlite.gz --out data/catalog.sqlite
pnpm run build:static -- --db data/catalog.sqlite --out dist
pnpm run preview:static

# 构建与测试 DSH 插件
pnpm --filter dsh-store-plugin build
pnpm typecheck && pnpm test
```

## License

MIT
