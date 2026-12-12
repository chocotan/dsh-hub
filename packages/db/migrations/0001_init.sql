PRAGMA foreign_keys = ON;

-- 1. 插件主表 (跨源归并后的规范化实体)
CREATE TABLE plugins (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    search_key TEXT NOT NULL,

    owner TEXT,
    repo TEXT,
    subpath TEXT NOT NULL DEFAULT '',
    github_repo_id INTEGER,
    repo_url TEXT,
    homepage_url TEXT,
    description TEXT,
    license TEXT,
    default_branch TEXT NOT NULL DEFAULT 'main',

    stars INTEGER NOT NULL DEFAULT 0,
    forks INTEGER NOT NULL DEFAULT 0,
    weekly_downloads INTEGER NOT NULL DEFAULT 0,
    orig_lang TEXT,
    latest_version TEXT,
    latest_published_at INTEGER,
    last_commit_sha TEXT,
    pushed_at INTEGER,

    priority INTEGER NOT NULL DEFAULT 10,
    check_interval_sec INTEGER NOT NULL DEFAULT 7200,
    next_check_at INTEGER NOT NULL,
    sync_locked_until INTEGER NOT NULL DEFAULT 0,
    ai_status TEXT NOT NULL DEFAULT 'pending',
    ai_runs_24h INTEGER NOT NULL DEFAULT 0,
    ai_last_run_at INTEGER,
    last_ingested_at INTEGER,
    last_error TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX idx_plugins_gh_repo_subpath
    ON plugins(github_repo_id, subpath)
    WHERE github_repo_id IS NOT NULL;

CREATE INDEX idx_plugins_search_key ON plugins(search_key COLLATE NOCASE);
CREATE INDEX idx_plugins_slug ON plugins(slug COLLATE NOCASE);
CREATE INDEX idx_plugins_display_name ON plugins(display_name COLLATE NOCASE);
CREATE INDEX idx_plugins_status_stars ON plugins(status, stars DESC);
CREATE INDEX idx_plugins_status_latest_pub ON plugins(status, latest_published_at DESC);
CREATE INDEX idx_plugins_scheduler ON plugins(status, priority DESC, next_check_at ASC);

-- 2. 多数据源映射表
CREATE TABLE plugin_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL,
    external_id TEXT NOT NULL,
    external_url TEXT NOT NULL,
    etag TEXT,
    weekly_downloads INTEGER NOT NULL DEFAULT 0,
    last_synced_at INTEGER,
    raw_meta_json TEXT,
    UNIQUE(source_type, external_id)
);

CREATE INDEX idx_sources_plugin_id ON plugin_sources(plugin_id);

-- 3. 插件版本快照表
CREATE TABLE plugin_versions (
    id TEXT PRIMARY KEY,
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    version TEXT NOT NULL,
    semver_num INTEGER NOT NULL,
    is_prerelease INTEGER NOT NULL DEFAULT 0,
    git_tag TEXT,
    commit_sha TEXT,
    published_at INTEGER NOT NULL,

    runtime TEXT NOT NULL,
    harness_compat TEXT,
    package_verified INTEGER NOT NULL DEFAULT 0,
    install_snippets_json TEXT NOT NULL,
    config_schema_json TEXT,
    dependencies_json TEXT,
    release_notes TEXT,
    raw_manifest_json TEXT,

    UNIQUE(plugin_id, version)
);

CREATE INDEX idx_versions_plugin_sort
    ON plugin_versions(plugin_id, semver_num DESC, published_at DESC);

-- 4. AI 独立百科内容与权限评估表
CREATE TABLE plugin_insights (
    plugin_id TEXT PRIMARY KEY REFERENCES plugins(id) ON DELETE CASCADE,
    context_hash TEXT NOT NULL,
    audited_commit_sha TEXT,
    prompt_version TEXT NOT NULL,
    enrichment_source TEXT NOT NULL DEFAULT 'cloud-agent',

    category TEXT NOT NULL,
    tags_json TEXT NOT NULL,

    tldr_zh TEXT NOT NULL,
    tldr_en TEXT NOT NULL,
    tldr_ja TEXT,
    use_cases_json TEXT NOT NULL,
    capabilities_json TEXT NOT NULL,

    security_level TEXT NOT NULL,
    permissions_json TEXT NOT NULL,
    security_note_zh TEXT NOT NULL,
    security_note_en TEXT NOT NULL,

    inferred_runtime TEXT,
    inferred_install_json TEXT,

    updated_at INTEGER NOT NULL
);

CREATE INDEX idx_insights_category ON plugin_insights(category);

-- 5. 多语言 README 存储表
CREATE TABLE plugin_readmes (
    plugin_id TEXT NOT NULL REFERENCES plugins(id) ON DELETE CASCADE,
    lang TEXT NOT NULL,
    source_sha256 TEXT NOT NULL,
    content_md TEXT NOT NULL,
    is_translated INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (plugin_id, lang)
);

-- 6. 发现种子源配置表
CREATE TABLE discovery_seeds (
    id TEXT PRIMARY KEY,
    source_type TEXT NOT NULL,
    target TEXT NOT NULL,
    etag TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_fetched_at INTEGER,
    created_at INTEGER NOT NULL
);
