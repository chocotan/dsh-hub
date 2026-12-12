# DeepSeek Harness 插件注册表与 AI 百科索引站 (`SPEC.md`)

## 1. 项目定位、核心原则与锁定技术栈

### 1.1 产品定位与 V1 范围边界
* **产品形态**：对标 `mvnrepository.com` 的高信息密度、极速响应开发者索引站，结合 AI 自主探索生成的结构化百科（中英双语定位、典型场景、暴露工具清单、权限提示、多语言 README），**不存储任何插件二进制/压缩包产物**，仅维护跨源元数据、版本快照与经校验的多源安装指令。
* **V1 明确边界与取舍**：
  * **检索定位**：V1 仅提供基于插件标题、`slug`、`owner/repo` 与关联包名的**精确 / 前缀 / 子串匹配**（对标 `mvnrepository` 按构件名检索习惯），**不引入 FTS5 虚拟表与中文自然语言语义检索**；若后续需要语义检索，可在 V2 叠加 Cloudflare Vectorize 或场景标签筛选。
  * **AI 校验定位**：不构建复杂的 Prompt Injection 对抗框架，聚焦于使用 **Zod 严格 Schema 校验**保障 LLM 结构化输出落库的工程可靠性。

### 1.2 锁定技术栈与 Monorepo 结构（无分叉）
项目采用 **`pnpm workspaces` Monorepo**，全栈严格 TypeScript（`strict: true`），全部托管于 Cloudflare Workers 生态（Queues 需 Workers Paid 套餐）：

```text
dsh-plugin-store/
├── pnpm-workspace.yaml
├── packages/
│   ├── core/          # 领域类型、Zod 契约、多源 Adapters、SemVer 编码器、search_key 生成器、Markdown 清洗器、SVG 生成器
│   └── db/            # Drizzle ORM Schema (drizzle-orm/d1) 与 SQL 迁移文件 (migrations/0001_init.sql)
└── apps/
    ├── web/           # Astro (SSR 模式) + @astrojs/cloudflare，部署于 Cloudflare Workers (with Static Assets)
    └── pipeline/      # 独立 Cloudflare Worker：Cron Triggers + Queues Consumers + PluginEnricherDO (Durable Object)
```

* **Web 前端 & 公开 API (`apps/web`)**：Astro SSR + `@astrojs/cloudflare`（部署于 Cloudflare Workers Static Assets，零重型前端框架运行时，首屏 HTML 体积 `< 30KB`）。
* **后台采集与 AI 编排 (`apps/pipeline`)**：独立 Cloudflare Worker，解耦 Pages 不支持 Cron/Queue Consumer 的限制，共享 `packages/core` 与 `packages/db`。
* **主数据库**：Cloudflare D1 (SQLite) + **Drizzle ORM**。
* **异步调度与持久化 Agent**：Cloudflare Cron Triggers + Cloudflare Queues + SQLite-backed Durable Objects + **`@earendil-works/pi-durable`**（Cloudflare Agents SDK `PiHarness`）。
* **边缘缓存与辅助状态**：Cloudflare Edge Cache（`Cache-Control` / `caches.default`，需绑定自定义域名生效）+ Cloudflare KV（限流与辅助缓存，不重复存储已入库的 ETag）。
* **AI 推理引擎**：DeepSeek API（`deepseek-chat`），支持云端 `pi-durable` 多轮工具调用，并开放 `POST /api/internal/ingest` 兼容本地 Agent 高保真推送。
* **多语言 URL 策略**：URL 路径前缀路由——默认 `/` 为英文，`/zh/...` 为中文，`/ja/...` 为日文，天然适配边缘缓存与 SEO `hreflang`。

---

## 2. 系统总体拓扑与数据流

```mermaid
flowchart TD
    Cron1["Cron: 每 15 分钟 (到期插件增量刷新)"] --> Scheduler["Scheduler Worker (apps/pipeline)"]
    Cron2["Cron: 每 6 小时 (多源发现与种子抓取)"] --> Scheduler
    Submit["用户提交 POST /api/submit (Turnstile, priority=100)"] --> SyncQ
    LocalAgent["本地 Agent (git clone / 动态运行 MCP tools/list)"] -->|"POST /api/internal/ingest (乐观锁+冷却)"| D1

    Scheduler -->|"租约锁定 + 优先级派发"| SyncQ["Cloudflare Queue: sync-queue"]
    SyncQ --> SyncWorker["Sync Consumer Worker"]

    subgraph Sources["多数据源 Adapter Registry"]
        GH["GitHub GraphQL / REST"]
        NPM["npm Registry API"]
        PYPI["PyPI JSON API"]
        MCPR["MCP Registry / Awesome Lists"]
    end

    SyncWorker <--> Sources
    SyncWorker -->|"跨源归并 + search_key + 版本快照"| D1[("Cloudflare D1")]
    SyncWorker -->|"新插件 / 核心变更"| EnrichQ["Cloudflare Queue: enrich-queue"]

    EnrichQ --> DOAgent["PluginEnricherDO (EnrichmentRunner -> pi-durable + DeepSeek)"]
    DOAgent <-->|"只读 HTTP 工具按需探索 (<=12 次工具调用)"| Sources
    DOAgent -->|"结构化百科 + 多语言全文翻译 + 清理 DO transcript"| D1

    User["开发者 / 搜索引擎 / CLI"] --> Web["Astro SSR Worker (apps/web + Edge Cache)"]
    Web --> D1
```

---

## 3. 数据库 Schema 设计 (Cloudflare D1 / SQLite + Drizzle)

在 `packages/db/migrations/0001_init.sql` 中创建以下表结构（并在 `packages/db/src/schema.ts` 中定义一一对应的 Drizzle ORM Schema；本地与远端迁移均确保 `PRAGMA foreign_keys = ON;`）：

```sql
PRAGMA foreign_keys = ON;

-- 1. 插件主表 (跨源归并后的规范化实体)
CREATE TABLE plugins (
    id TEXT PRIMARY KEY,                        -- 规范化 ID: "gh/owner/repo" | "gh/owner/repo/subpath" | "npm/@scope/pkg" | "pypi/pkg"
    slug TEXT UNIQUE NOT NULL,                  -- URL 路由标识，如 "modelcontextprotocol/server-filesystem" 或 "npm/@scope/pkg"
    display_name TEXT NOT NULL,                 -- 展示标题（仓库名或包名）
    search_key TEXT NOT NULL,                   -- 确定性检索串（小写、去重、空格拼接、<=512字符），用于直接标题/包名匹配

    -- 代码仓库与 Monorepo 归属（纯包源可为空）
    owner TEXT,
    repo TEXT,
    subpath TEXT NOT NULL DEFAULT '',           -- Monorepo 子路径，单仓库插件为空字符串 ""
    github_repo_id INTEGER,                     -- GitHub 不可变数字 ID，防仓库改名/转移产生孤儿数据
    repo_url TEXT,
    homepage_url TEXT,
    description TEXT,                           -- 上游原生描述（AI 尚未就绪时的兜底展示）
    license TEXT,
    default_branch TEXT NOT NULL DEFAULT 'main',

    -- 活跃度与独立指标
    stars INTEGER NOT NULL DEFAULT 0,
    forks INTEGER NOT NULL DEFAULT 0,
    weekly_downloads INTEGER NOT NULL DEFAULT 0,-- npm / PyPI 聚合周下载量（与 GitHub stars 独立保留）
    orig_lang TEXT,                             -- 原文 README 语种: 'zh-CN' | 'en' | 'ja' | 'other'
    latest_version TEXT,                        -- 最新稳定规范化版本号（无稳定版时回退最新预发布版）
    latest_published_at INTEGER,                -- Unix 时间戳 (秒)
    last_commit_sha TEXT,
    pushed_at INTEGER,                          -- GitHub pushedAt，用于跳过仅因 Star 变动触发的无效同步

    -- 调度、租约与状态机
    priority INTEGER NOT NULL DEFAULT 10,       -- 100: 用户提交, 50: 高星(>=100), 10: 普通增量
    check_interval_sec INTEGER NOT NULL DEFAULT 7200, -- 活跃 2h，沉寂 86400s
    next_check_at INTEGER NOT NULL,
    sync_locked_until INTEGER NOT NULL DEFAULT 0, -- Cron 入队租约，防止队列积压时 15 分钟周期重复派发
    ai_status TEXT NOT NULL DEFAULT 'pending',  -- 'pending' | 'running' | 'ready' | 'failed'
    ai_runs_24h INTEGER NOT NULL DEFAULT 0,     -- 24 小时内自动 Agent 运行计数（防异常反复唤醒）
    ai_last_run_at INTEGER,
    last_ingested_at INTEGER,                   -- 最近一次本地 Ingest 时间戳（用于单插件冷却）
    last_error TEXT,
    status TEXT NOT NULL DEFAULT 'active',      -- 'active' | 'archived' | 'unreachable' | 'blocked'
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

-- 同一 GitHub 仓库的不同 subpath 允许对应多个插件；单仓库插件 subpath='' 保证唯一
CREATE UNIQUE INDEX idx_plugins_gh_repo_subpath
    ON plugins(github_repo_id, subpath)
    WHERE github_repo_id IS NOT NULL;

CREATE INDEX idx_plugins_search_key ON plugins(search_key COLLATE NOCASE);
CREATE INDEX idx_plugins_slug ON plugins(slug COLLATE NOCASE);
CREATE INDEX idx_plugins_display_name ON plugins(display_name COLLATE NOCASE);
CREATE INDEX idx_plugins_status_stars ON plugins(status, stars DESC);
CREATE INDEX idx_plugins_status_latest_pub ON plugins(status, latest_published_at DESC);
CREATE INDEX idx_plugins_scheduler ON plugins(status, priority DESC, next_check_at ASC);

-- 2. 多数据源映射表 (跨源归并与独立 ETag / 下载量维护)
CREATE TABLE plugin_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL,                  -- 'github' | 'npm' | 'pypi' | 'mcp-registry'
    external_id TEXT NOT NULL,                  -- 如 "owner/repo"、"owner/repo#src/git"（Monorepo 含子路径）、"@modelcontextprotocol/server-git"、"mcp-server-git"
    external_url TEXT NOT NULL,
    etag TEXT,                                  -- 该数据源专属 ETag（单一真相源，不再在 KV 重复存）
    weekly_downloads INTEGER NOT NULL DEFAULT 0,
    last_synced_at INTEGER,
    raw_meta_json TEXT,
    UNIQUE(source_type, external_id)
);

CREATE INDEX idx_sources_plugin_id ON plugin_sources(plugin_id);

-- 3. 插件版本快照表 (Version 级别，支撑 mvnrepository 风格版本矩阵与指定版本视图)
CREATE TABLE plugin_versions (
    id TEXT PRIMARY KEY,                        -- 格式: "{plugin_id}@{version}"
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    version TEXT NOT NULL,                      -- 规范化版本号（去除前缀 "v"，如 "1.2.0" 或 "1.2.0-rc.1"）
    semver_num INTEGER NOT NULL,                -- 64 位安全排序权重（见 3.2 编码规则）
    is_prerelease INTEGER NOT NULL DEFAULT 0,   -- 0: 正式版, 1: 预发布版 (alpha/beta/rc/sha)
    git_tag TEXT,
    commit_sha TEXT,                            -- 纯 npm/PyPI 源无对应提交时可为空
    published_at INTEGER NOT NULL,

    -- 归一化元数据快照
    runtime TEXT NOT NULL,                      -- 'node' | 'python' | 'binary' | 'mcp-http' | 'mcp-sse' | 'docker' | 'unknown'
    harness_compat TEXT,                        -- 兼容的 DeepSeek Harness 版本范围 (如 ">=0.4.0")
    package_verified INTEGER NOT NULL DEFAULT 0,-- 1: 已在 npm / PyPI 实测包存在且可执行
    install_snippets_json TEXT NOT NULL,        -- JSON: { cli?: string, npx?: string, uvx?: string, mcp_json?: string, git?: string }
    config_schema_json TEXT,                    -- JSON: [{ key, required, default, description }]
    dependencies_json TEXT,                     -- JSON: string[]
    release_notes TEXT,                         -- Release 更新日志 Markdown（支撑详情页更新日志区）
    raw_manifest_json TEXT,

    UNIQUE(plugin_id, version)
);

CREATE INDEX idx_versions_plugin_sort
    ON plugin_versions(plugin_id, semver_num DESC, published_at DESC);

-- 4. AI 独立百科内容与权限评估表
CREATE TABLE plugin_insights (
    plugin_id TEXT PRIMARY KEY REFERENCES plugins(id) ON DELETE CASCADE,
    context_hash TEXT NOT NULL,                 -- 核心输入指纹，未变则跳过重复生成
    audited_commit_sha TEXT,                    -- 本次分析对应的精确 Commit SHA / 版本指纹
    prompt_version TEXT NOT NULL,               -- 如 "v2.0"，升级 Prompt 后可定向重跑
    enrichment_source TEXT NOT NULL DEFAULT 'cloud-agent', -- 'cloud-agent' | 'local-agent'

    -- 标准化分类与标签
    category TEXT NOT NULL,                     -- 'coding' | 'database' | 'browser' | 'search' | 'filesystem' | 'productivity' | 'devops' | 'other'
    tags_json TEXT NOT NULL,                    -- JSON: string[] (最多 6 个技术标签)

    -- 多语种结构化原创摘要
    tldr_zh TEXT NOT NULL,                      -- 中文一句话定位 (<= 60字)
    tldr_en TEXT NOT NULL,                      -- 英文一句话定位
    tldr_ja TEXT,                               -- 日文一句话定位（用于 /ja/ 列表页展示）
    use_cases_json TEXT NOT NULL,               -- JSON: [{ title_zh, title_en, desc_zh, desc_en }] (2~4 个场景)
    capabilities_json TEXT NOT NULL,            -- JSON: [{ tool_name, desc_zh, desc_en }] (暴露的工具/能力清单)

    -- 权限边界与风险提示
    security_level TEXT NOT NULL,               -- 'low' | 'medium' | 'high'
    permissions_json TEXT NOT NULL,             -- JSON: string[] 如 ["network_outbound", "fs_read", "fs_write", "shell_exec"]
    security_note_zh TEXT NOT NULL,
    security_note_en TEXT NOT NULL,

    -- Tier 4 兜底推导回写字段
    inferred_runtime TEXT,
    inferred_install_json TEXT,

    updated_at INTEGER NOT NULL
);

CREATE INDEX idx_insights_category ON plugin_insights(category);

-- 5. 多语言 README 存储表 (去除冗余 'orig'，用 is_translated 区分原文与翻译)
CREATE TABLE plugin_readmes (
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    lang TEXT NOT NULL,                         -- 'zh-CN' | 'en' | 'ja'
    source_sha256 TEXT NOT NULL,                -- 原文 SHA256，用于按语言幂等增量更新
    content_md TEXT NOT NULL,
    is_translated INTEGER NOT NULL DEFAULT 0,   -- 0: 原文, 1: DeepSeek 翻译
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (plugin_id, lang)
);

-- 6. 发现种子源配置表 (支持后台动态维护 awesome-* 与社区 Registry)
CREATE TABLE discovery_seeds (
    id TEXT PRIMARY KEY,
    source_type TEXT NOT NULL,                  -- 'awesome-list' | 'mcp-registry' | 'github-topic' | 'npm-keyword' | 'pypi-keyword'
    target TEXT NOT NULL,                       -- 如 "punkpeye/awesome-mcp-servers" 或 "mcp-server"
    etag TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_fetched_at INTEGER,
    created_at INTEGER NOT NULL
);
```

### 3.1 `search_key` 确定性生成与标题匹配排序规则
* **生成函数 (`packages/core/src/search-key.ts`)**：
  1. 收集候选词数组：`[plugin.display_name, plugin.slug, plugin.owner && plugin.repo ? `${plugin.owner}/${plugin.repo}` : '', plugin.repo ?? '', ...sources.map(s => s.external_id)]`。
  2. 对每项执行 `.trim().toLowerCase()`，过滤空串并去重（保留插入顺序）。
  3. 用单个空格拼接，最终截断至最大 `512` 字符写入 `plugins.search_key`。
* **SQL 查询排序优先级 (`GET /api/search?q=...`)**：
  1. 将用户输入 `q` 去首尾空白并转小写，转义 SQL `LIKE` 通配符 `%`、`_`、`\`（使用 `ESCAPE '\'`）。
  2. 仅扫描 `status = 'active'`，按匹配精度分档排序，同档按 `stars DESC, weekly_downloads DESC`：
     * Rank 1：精确命中 `slug = ?` 或 `display_name = ?`（`COLLATE NOCASE`）
     * Rank 2：前缀命中 `slug LIKE ?%` 或 `display_name LIKE ?%` 或 `search_key LIKE ?%`
     * Rank 3：子串命中 `search_key LIKE %?%`

### 3.2 64 位 `semver_num` 安全编码规则 (`packages/core/src/semver.ts`)
* 版本号规范化：去除前导 `v` / `V`（如 `v1.2.0-rc.1` → `1.2.0-rc.1`）。
* 64 位整数权重公式（SQLite `INTEGER` 有符号上限约 `9.22e18`）：
  * 标准 SemVer `major.minor.patch[-prerelease]`（对 CalVer 如 `2026.4.15` 同样安全，不发生进位溢出）：
    ```ts
    // 各段上限钳位: major <= 999_999, minor <= 99_999, patch <= 99_999
    // semver_num = major * 1_000_000_000_000 + minor * 10_000_000 + patch * 100 + (isPrerelease ? 0 : 1)
    ```
  * 若存在多个预发布版（如 `1.2.0-alpha.1` 与 `1.2.0-rc.1`），`is_prerelease = 1` 且在同 `semver_num` 下按 `published_at DESC` 排序；正式版 `+1` 恒大于同版本预发布版。
  * 非标准版本号（如 `0.0.0-sha.a1b2c3d`）记 `semver_num = 0, is_prerelease = 1`。
  * 更新 `plugins.latest_version` 时优先取 `is_prerelease = 0` 的最高版本；若全为预发布版再取最新预发布版。

---

## 4. 核心子系统实现规范

### 4.1 多数据源发现与同步流水线 (`sync-queue`)

采用 **Strategy / Registry 模式**定义统一接口 `SourceAdapter`，所有外部请求均须携带规范 `User-Agent: dsh-plugin-store/2.0` 与超时控制（15s）：

1. **双 Cron 调度 (`apps/pipeline/src/scheduled.ts`)**：
   * `*/15 * * * *`（增量刷新）：查询 `status = 'active' AND next_check_at <= now AND sync_locked_until <= now`，按 `priority DESC, next_check_at ASC` 分批取出，**先在 D1 原子写入租约 `sync_locked_until = now + 1800`**，再推入 `sync-queue`，彻底杜绝积压导致的重复入队。
   * `0 */6 * * *`（多源发现）：读取 `discovery_seeds` 中 `enabled = 1` 的种子源，并发执行多源发现，过滤明显噪音（无文档空仓库、无独立改动的 Fork、archived 仓库），新发现条目写入 `plugins`（初始 `priority = stars >= 100 ? 50 : 10`）并推入 `sync-queue`。
2. **四大内置 `SourceAdapter` 实现规范**：
   * **GitHub Adapter**：
     * 强制使用 `Authorization: Bearer ${GITHUB_TOKEN}`，监控 `X-RateLimit-Remaining < 100` 时主动退避并延迟重试消息（`msg.retry({ delaySeconds })`）。
     * **主路径采用 GitHub GraphQL API**：单次查询获取仓库元信息（`databaseId` → `github_repo_id`、`pushedAt`、`stargazerCount`、`forkCount`、`licenseInfo`、`description`、`homepageUrl`、`defaultBranchRef.target.oid`）、最近 10 个 Releases（含 `description` 更新日志）与最近 10 个 **带真实提交/打标时间戳的 Tags**（彻底规避 REST `/tags` 无时间字段导致的 N+1 请求）。
     * **增量短路**：若 `pushedAt` 与 `last_commit_sha` 均未变化，仅更新 `stars`/`forks`/`next_check_at` 并直接结束，跳过目录树与文件拉取（解决热门仓库因 Star 变动导致 REST ETag 失效的问题）。
     * **目录树策略**：先拉非递归根目录树（`/git/trees/{sha}`，不带 `recursive=1`），避免大仓库响应截断；仅当确认存在 `subpath` 或入口子目录时定向拉取该子树。
     * **改名追踪**：通过 `github_repo_id` 匹配已有记录；若 `owner/repo` 发生变更，更新 `slug`/`repo_url` 并保留历史数据。
   * **npm Registry Adapter**：
     * 发现接口：`GET https://registry.npmjs.org/-/v1/search?text=keywords:{kw}`（支持 `mcp-server`、`deepseek-plugin`、`deepseek-harness`）。
     * 详情与版本：`GET https://registry.npmjs.org/{pkg}`（带 `If-None-Match`）获取 `dist-tags`、`versions`、`bin`、`repository.url`（含 `repository.directory` 自动映射 Monorepo `subpath`）；下载量查 `GET https://api.npmjs.org/downloads/point/last-week/{pkg}`。
     * 跨源关联：若 `repository.url` 指向 GitHub 仓库，自动与对应 `gh/{owner}/{repo}[/{subpath}]` 插件归并；否则以 `npm/{pkg}` 独立建档。
   * **PyPI Adapter**：
     * 查 `GET https://pypi.org/pypi/{pkg}/json` 获取 `info.version`、`releases`（含 `upload_time_iso_8601`）、`project_urls`（提取 GitHub 链接做跨源归并）及校验 `uvx` 可执行性。
   * **MCP Registry / Awesome Lists Adapter**：
     * 解析 `discovery_seeds` 中的社区 Registry JSON 或 `awesome-*` Markdown 列表，正则提取 `https://github.com/{owner}/{repo}` 与 npm/PyPI 链接入库。
3. **跨源字段冲突优先级矩阵（强约束）**：

| 数据维度 | 冲突裁决优先级 | 说明 |
| :--- | :--- | :--- |
| 源码地址、Stars、Forks、License、Commit SHA、Release Notes | **GitHub 最高** | 源码与社区活跃度以 GitHub 为准 |
| `package_verified`、`weekly_downloads`、`npx`/`uvx` 版本与可执行性 | **npm / PyPI 最高** | `weekly_downloads` 独立保存，不覆盖 GitHub `stars` |
| 兜底 `description`（AI 未完成前） | **GitHub > npm/PyPI > MCP Registry** | 避免包管理器简短描述覆盖 GitHub 完整说明 |
| `homepage_url` | **GitHub > npm/PyPI** | 仅当高优先级为空时回退 |
| 版本表 `plugin_versions` | **按规范化 `version` 合并** | 同一版本号同时保留 GitHub 的 `git_tag`/`commit_sha`/`release_notes` 与 npm/PyPI 验证过的安装指令 |

### 4.2 自适应元数据嗅探器 (`Adapter Pipeline`)
按以下严格顺序探测并归一化为 `NormalizedManifest`：
1. **Tier 1（显式插件声明）**：检测 `deepseek-plugin.json`、`plugin.json`、`manifest.json` / `manifest.yaml`（使用 Workers 兼容的 `yaml` 解析器）。**强约束**：命中通用文件名 `manifest.json` 时，必须验证包含插件特征字段（如 `tools`、`capabilities`、`harness`、`entrypoint` 或 `$schema` 指向插件规范），**严禁把 Chrome 扩展或 PWA `manifest.json` 误判为插件**。
2. **Tier 2（MCP 生态标准）**：检测 `mcp.json`、`smithery.yaml`、`server.json`。提取启动命令、`transport`（区分 `mcp-http` / `mcp-sse` / stdio）与 `env` 映射为 `mcp_json` 及 `config_schema`。
3. **Tier 3（语言包管理器校验推导）**：
   * `package.json`：仅当 `private !== true`、存在有效 `bin` 字段且经 npm Adapter 核验该包已在 npm Registry 存在时，才生成 `npx -y {name}@{version}` 并置 `package_verified = 1`；否则仅生成 `Git Source` 安装方式（杜绝 404 与未发布包名抢注风险）。
   * `pyproject.toml`（使用 `smol-toml` 解析）：仅当存在 `[project.scripts]` 且经 PyPI Adapter 核验存在时，才生成 `uvx {name}=={version}` 并置 `package_verified = 1`。
4. **Tier 4（兜底推导）**：若上述均不满足，保留 `runtime = 'unknown'` 与 `Git Source`，交由 `PluginEnricherDO` 从仓库 README 与源码中推导安装方式，并回写至 `plugin_insights.inferred_*` 及最新 `plugin_versions`（仅当其 `runtime = 'unknown'` 时补全）。

### 4.3 云端 `pi-durable` 自主探索 Agent (`enrich-queue` + `PluginEnricherDO`)

> **实验性依赖隔离约束**：`@earendil-works/pi-durable`（基于 Cloudflare Agents SDK `PiHarness` + SQLite-backed Durable Objects）目前处于 experimental 阶段，minor 版本可能存在接口调整。规范要求：
> 1. `package.json` 中**锁定精确版本号**；
> 2. 在 `apps/pipeline/src/agent/runner.ts` 中定义内部抽象接口 `EnrichmentRunner`，将 `pi-durable` 封装在单一 Adapter 实现内，业务工具集与落库逻辑与底层 harness 解耦。

1. **DO 实例化与生命周期治理**：
   * 按 `idFromName(pluginId)` 获取 `PluginEnricherDO`，天然充当同一插件的**单飞互斥锁**，防止并发覆盖。
   * 成功将百科与翻译结果写入 D1 后，**立即裁剪/清理 DO SQLite 中的长对话 transcript**（仅保留最近一次运行的元数据摘要），避免数千个休眠 DO 累积无效存储。
2. **只读 HTTP 工具集（暴露给 DeepSeek `deepseek-chat`）**：
   * `list_repo_dir(path)`：列出仓库指定目录文件（带子路径 `subpath` 基准偏移）。
   * `read_repo_file(path, start_line?, end_line?)`：按需读取完整 `README`、`package.json`/`pyproject.toml` 指向的真实入口源码及工具注册文件（不再硬截断 4,000 字符或瞎猜前 150 行）。
   * `get_package_registry_info(source_type, external_id)`：读取已归并的 npm/PyPI/MCP Registry 元数据。
   * `submit_plugin_insights(payload)`：经 **Zod** 严格校验字段类型与枚举后写入 `plugin_insights`（并在 Tier 4 场景回补最新 `plugin_versions`）。
   * `submit_readme_translation(lang, content_md)`：按语言幂等写入 `plugin_readmes`（若 `source_sha256` 已匹配则跳过重复调用）。
3. **长 README 多语言翻译策略**：
   * 自动识别原文语种（`zh-CN` / `en` / `ja`），原文直接以 `is_translated = 0` 入库，仅补齐缺失的目标语种。
   * 对超过 `12,000` 字符的 README 按二级 Markdown 标题（`## `）分段翻译再拼接，避免单轮输出超出 LLM `max_tokens` 被截断；强制保留代码块、CLI 命令、JSON 键名与相对路径链接原样输出。
4. **防死循环与调度护栏（面向稳定性）**：
   * **优先级调度**：`user_submit (100)` > `high_stars (50, stars >= 100)` > `normal (10)`；初次大批量冷启动时，高优先级立即进入 `enrich-queue`，低星存量可先以基础元数据上线，由定时任务错峰匀速派发至 `enrich-queue`。
   * **硬上限**：单次 Agent 运行最多 **`12` 次工具调用 / `15` 轮对话**；单次 HTTP 工具超时 `15s`，单轮 DeepSeek 请求超时 `60s`。
   * **防抖频次上限**：单插件 24 小时内自动 Agent 运行上限 `ai_runs_24h <= 3`（管理员或 `force: true` 除外），防止异常仓库导致 DO 反复崩溃唤醒。
   * **高保真保护**：若目标插件当前 `plugin_insights.enrichment_source = 'local-agent'` 且 `audited_commit_sha` 与本次同步的 `last_commit_sha` 相同，云端自动重跑直接跳过覆盖。

### 4.4 本地 Agent 高保真推送协议 (`POST /api/internal/ingest`)
为支持本地 Agent（拥有 `git clone`、本地沙盒运行 MCP Server 拉取真实 `tools/list` 等云端无法执行的动态能力）以及批量冷启动回填，暴露标准幂等写入接口：
* **鉴权**：`Authorization: Bearer ${ADMIN_TOKEN}`。
* **乐观锁（防旧数据覆盖新数据）**：请求体可携带 `expected_commit_sha` 或 `expected_updated_at`；若与 D1 现状冲突且未传 `force: true`，返回 `409 Conflict`。
* **单插件冷却**：检查 `plugins.last_ingested_at`，同一插件 `60s` 内重复写入（且未传 `force: true`）返回 `429 Too Many Requests`，防止本地脚本死循环误刷覆盖。
* **来源标记**：通过该接口写入的 `plugin_insights` 自动标记 `enrichment_source = 'local-agent'`，享受 4.3 的防云端降级覆盖保护。

### 4.5 Cloudflare Queues 运行时与容错规范
* **`sync-queue`**：`max_batch_size = 5`、`max_batch_timeout = 5`、`max_concurrency = 5`、`max_retries = 3`、`dead_letter_queue = "sync-dlq"`。
* **`enrich-queue`**：`max_batch_size = 1`（单条独立进入对应 `PluginEnricherDO`，避免批内互相拖累）、`max_concurrency = 5`、`max_retries = 3`、`dead_letter_queue = "enrich-dlq"`。
* **强约束**：Queue Consumer 必须对 `batch.messages` 逐条 `try/catch` 并显式调用 `msg.ack()` 或 `msg.retry({ delaySeconds })`；永久性错误（如 404/451/格式非法）记录 `last_error` 后 `msg.ack()`，禁止未捕获异常导致整批反复重试。

---

## 5. 前端页面、安全渲染、边缘缓存与 SEO 规范

前端追求极致的加载速度（Astro SSR 零重框架运行时，首屏 HTML `< 30KB`）与高信息密度：

### 5.1 路由矩阵（URL 路径前缀多语言：`/[lang]`，默认 `/` 为英文）
1. **首页 (`/`、`/zh/`、`/ja/`)**：
   * **顶部全局搜索栏**：实时防抖匹配标题 / `slug` / 包名（`GET /api/search?q=...`），支持快捷跳转搜索落地页。
   * **左侧边栏（Categories）**：展示各标准化分类及活跃插件计数。
   * **主内容区**：双栏列表——“近期版本更新 (New Releases)”与“热门插件 (Popular Plugins)”。当插件 `ai_status !== 'ready'` 时，优雅降级展示 `plugins.description` 并在 UI 显示轻提示。
2. **分类页 (`/[lang]/categories/[category]`) & 标签页 (`/[lang]/tags/[tag]`)**：支持分页与按 `stars` / `weekly_downloads` / `latest_published_at` 排序。
3. **搜索落地页 (`/[lang]/search?q=...`)**：支持 URL 分享与搜索引擎可访问，支持 `category`、`runtime` 组合筛选与分页。
4. **插件详情页 (`/[lang]/plugins/[...slug]`) & 指定版本页 (`/[lang]/plugins/[...slug]/v/[version]`)**：
   * **Breadcrumb 导航**：`Home > {Category} > {display_name}`。
   * **核心摘要头**：标题、License、GitHub Stars、npm/PyPI 周下载量（若存在）、来源链接徽章、安全等级徽章（展开权限提示并展示 `audited_commit_sha` 与分析来源 `Cloud Agent` / `Local Verified`）。
   * **AI 深度百科区**：随 URL 语种展示对应 `tldr`、典型使用场景卡片（Use Cases）、暴露能力/工具清单（Capabilities）与权限提示。
   * **多 Tab 一键安装代码框**：随当前选中版本动态渲染 `Harness CLI` / `NPX / UVX`（标注 `Verified` 状态） / `MCP JSON` / `Git Source`，带一键复制与 Commit SHA 展示。
   * **配置参数表（Configuration Schema）**：由 `config_schema_json` 渲染参数名、是否必填、默认值、说明。
   * **历史版本矩阵表（Versions Table）**：按 `semver_num DESC` 排列所有历史版本，点击版本号可切换至 `/v/[version]` 查看该版本的专属安装命令、依赖与更新日志。
   * **文档与更新日志区（Tabs）**：`README (English)` / `README (中文)` / `README (日本語)` / `Changelog`（取自 `plugin_versions.release_notes`），AI 翻译版顶部显示 `Translated by DeepSeek · View Original`。
5. **插件提交页 (`/[lang]/submit`)**：提供 GitHub URL / npm 包名 / PyPI 包名输入框 + Cloudflare Turnstile 校验组件 + 提交结果与排队状态反馈。
6. **动态 SVG 徽章 (`/badge/[...slug].svg`)**：返回 Shields.io 风格 SVG（显示最新稳定版本号），**强制 XML 字符转义**（`& < > " '`）防 SVG XSS，并依据字符宽度动态计算 `<rect>` 与 `<text>` 坐标防止长版本号溢出。
7. **SEO 与爬虫路由**：
   * `/sitemap.xml`（支持超过 5,000 条时自动分页为 Sitemap Index）与 `/robots.txt`。
   * 每个页面输出 `canonical`、多语言 `<link rel="alternate" hreflang="en|zh-CN|ja|x-default">`、OpenGraph 与 `SoftwareSourceCode` JSON-LD 结构化数据。

### 5.2 Markdown 安全渲染与相对路径重写 (`packages/core/src/markdown.ts`)
* **XSS 防护（强制）**：所有原始与翻译 README 在 SSR 渲染为 HTML 时，必须经过 `unified` + `remark-parse` + `remark-gfm` + `remark-rehype` + **`rehype-sanitize`**（严格白名单，剥离 `<script>`、`<iframe>`、`on*` 事件属性与 `javascript:` URL）。
* **GitHub 相对路径重写（强制）**：自定义 Rehype 插件，针对关联 GitHub 仓库的 README：
  * 相对图片路径（如 `./assets/demo.png`、`docs/img.svg`）自动重写为 `https://raw.githubusercontent.com/{owner}/{repo}/{default_branch}/{subpath?}/{path}`；
  * 相对超链接（如 `./docs/guide.md`）自动重写为 `https://github.com/{owner}/{repo}/blob/{default_branch}/{subpath?}/{path}`；锚点 `#...` 与绝对 `https://` 链接保持不变。

### 5.3 边缘缓存策略（Edge Cache）
> **部署前提**：Cloudflare `caches.default` 在 `*.workers.dev` 子域名下为 no-op，生产环境必须绑定自定义域名才能命中边缘缓存。

| 路由 | `Cache-Control` 响应头 | 说明 |
| :--- | :--- | :--- |
| 首页 / 分类页 / 标签页 | `public, s-maxage=300, stale-while-revalidate=600` | 高频读低写，5 分钟边缘刷新 |
| 插件详情页 / 版本页 | `public, s-maxage=600, stale-while-revalidate=1800` | 结合 URL 多语言前缀天然按语种隔离缓存 |
| 动态 SVG 徽章 | `public, s-maxage=3600, stale-while-revalidate=7200` | 供外部 GitHub README 高频嵌入 |
| `GET /api/search` / `GET /api/plugins/*` | `public, s-maxage=60, stale-while-revalidate=300` | 降低 D1 读行数 |
| `POST /api/submit` / `POST /api/internal/*` | `no-store` | 禁止缓存 |

---

## 6. API 契约与 Cloudflare 绑定清单

### 6.1 核心 HTTP API 契约

1. **`GET /api/search`**
   * Query：`q`（必填，1–100 字符）、`category?`、`runtime?`、`page=1`、`limit=20`（最大 50）。
   * Response `200`：`{ items: PluginSummary[], total: number, page: number, limit: number }`。
2. **`POST /api/submit`**
   * Body：`{ target: string, source_hint?: 'github' | 'npm' | 'pypi', turnstile_token: string }`。
   * 逻辑：服务端校验 Cloudflare Turnstile `siteverify` → 校验 URL/包名格式 → 基于 KV 执行 IP 限流与同目标 10 分钟去重冷却 → 写入/更新 `plugins`（`priority = 100`）并推入 `sync-queue`。
   * Response `202`：`{ status: 'queued', plugin_id: string, slug: string }`（重复冷却期返回 `200 { status: 'already_queued', slug }`）。
3. **`GET /api/plugins/[...slug]`**（供 `deepseek-harness` CLI 与第三方工具消费）
   * Response `200`：返回该插件规范化元数据、最新与历史版本安装指令、`config_schema`、`sources` 及 `insights`。
4. **`POST /api/internal/ingest`**（本地 Agent 与管理端专用）
   * Header：`Authorization: Bearer ${ADMIN_TOKEN}`。
   * Body（Zod 严格校验）：`{ plugin, sources?, versions?, insights?, readmes?, expected_commit_sha?, force?: boolean }`。
   * 行为：校验乐观锁（冲突返回 `409`）与 `60s` 冷却（超频返回 `429`）→ 事务落库 D1 → 重算 `search_key` → `enrichment_source = 'local-agent'`。
   * 管理子操作：`POST /api/internal/admin/block`（设置 `status = 'blocked'`）与 `POST /api/internal/admin/reenrich`（重置 `ai_runs_24h` 并以 `priority = 100` 强制入队）。

### 6.2 `wrangler.jsonc` Bindings 与 Secrets 清单

| 名称 | 类型 | 所属 Worker | 用途 |
| :--- | :--- | :--- | :--- |
| `DB` | D1 Database | `web`, `pipeline` | 主关系库 |
| `SYNC_QUEUE` | Queue Producer / Consumer | `web` (Prod), `pipeline` (Both) | 元数据采集同步队列 |
| `ENRICH_QUEUE` | Queue Producer / Consumer | `pipeline` (Both) | AI 深度解析队列 |
| `PLUGIN_ENRICHER_DO` | Durable Object (SQLite) | `pipeline` | `pi-durable` 持久化探索 Agent |
| `CACHE_KV` | KV Namespace | `web`, `pipeline` | 提交限流与辅助冷却状态 |
| `GITHUB_TOKEN` | Secret | `pipeline` | GitHub GraphQL/REST 认证 |
| `DEEPSEEK_API_KEY` | Secret | `pipeline` | DeepSeek API 密钥 |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Var / Secret | `web` | `/submit` 人机校验 |
| `ADMIN_TOKEN` | Secret | `web`, `pipeline` | `POST /api/internal/*` 鉴权 |

---

## 7. 分阶段开发里程碑与强制验收标准 (Milestones)

所有 Milestone 均须提供**离线 Mock Fixture 单元测试**（`vitest` + `wrangler dev --local` / Miniflare），本地验收不得依赖消耗真实 GitHub / DeepSeek 配额。

* **Milestone 1（Monorepo 脚手架、Schema 与标题检索）**
  * 初始化 `pnpm` Monorepo（`packages/core`, `packages/db`, `apps/web`, `apps/pipeline`）与两份 `wrangler.jsonc`。
  * 编写 Drizzle Schema 与 `migrations/0001_init.sql`，在本地 D1 执行迁移并验证外键与全部联合索引。
  * **DoD 强制验收**：`search_key` 确定性生成单测、精确/前缀/子串匹配排序 SQL 单测、`semver_num`（含 CalVer 与 `-alpha`/`-rc` 预发布版）单测 100% 通过。

* **Milestone 2（多数据源 Adapters 与跨源冲突归并）**
  * 实现 GitHub GraphQL、npm Registry、PyPI、MCP Registry / Awesome List 四个 `SourceAdapter` 及 Tier 1–4 元数据嗅探器（含 `manifest.json` 误判拦截与 npm/PyPI `package_verified` 校验）。
  * 实现双 Cron 调度与 `sync_locked_until` 防重入租约。
  * **DoD 强制验收**：构建离线 HTTP Mock Fixture，跑通**同一插件同时存在于 GitHub + npm + PyPI 的跨源冲突归并测试**（验证字段优先级矩阵、`weekly_downloads` 与 `stars` 独立保留、`search_key` 去重、版本按规范化版本号合并及 Monorepo `subpath` 拆分）。

* **Milestone 3（`pi-durable` 云端 Agent 与本地 Ingest 协议）**
  * 实现 `EnrichmentRunner` 抽象层与 `@earendil-works/pi-durable`（SQLite-backed `PluginEnricherDO`）适配器、只读 HTTP 工具集、长 README 按 `##` 分段翻译、Zod 输出校验与落库后 DO transcript 清理。
  * 实现 `POST /api/internal/ingest` 与管理端接口。
  * **DoD 强制验收**：Mock DeepSeek 多轮工具调用 Fixture 验证 `max_tool_calls = 12` 死循环中断、Tier 4 结果回写、`ai_runs_24h <= 3` 频次限制；集成测试覆盖 `ingest` 的 `401` 鉴权、`409` 乐观锁冲突、`429` 60s 冷却与 `local-agent` 防云端降级覆盖。

* **Milestone 4（Astro SSR 前端、安全渲染与公开 API）**
  * 实现全套多语言前缀路由（首页、分类、标签、搜索落地页、详情页、指定版本页 `/v/[version]`、提交页 `/submit`）、动态 SVG 徽章、`/api/search`、`/api/submit`（含 Turnstile 校验）与 `/api/plugins/[...slug]`。
  * **DoD 强制验收**：
    * **Markdown XSS 强制单测**：验证 `rehype-sanitize` 彻底剥离 `<script>`、`<img onerror=...>`、`javascript:` 链接；
    * **相对路径重写强制单测**：验证 `./assets/a.png` 重写为 `raw.githubusercontent.com`、`./docs/x.md` 重写为 `github.com/.../blob/...`；
    * **SVG 徽章单测**：验证恶意版本字符串被 XML 转义且长版本号宽度自适应；首屏 HTML 体积 `< 30KB`。

* **Milestone 5（Edge Cache、SEO、DLQ 与端到端部署验收）**
  * 完成 `/sitemap.xml`、`/robots.txt`、`hreflang`、`canonical` 与 `SoftwareSourceCode` JSON-LD。
  * 配置各路由 `Cache-Control` 响应头与 `sync-dlq` / `enrich-dlq` 告警观测。
  * **DoD 强制验收**：使用 `wrangler d1 migrations apply --remote` 与自定义域名部署验证边缘缓存命中（`CF-Cache-Status: HIT`）、多语言缓存无串页、本地 Agent 推送全链路与端到端页面渲染正常。
