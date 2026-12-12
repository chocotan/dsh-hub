import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const plugins = sqliteTable(
  'plugins',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    displayName: text('display_name').notNull(),
    searchKey: text('search_key').notNull(),

    owner: text('owner'),
    repo: text('repo'),
    subpath: text('subpath').notNull().default(''),
    githubRepoId: integer('github_repo_id'),
    repoUrl: text('repo_url'),
    homepageUrl: text('homepage_url'),
    description: text('description'),
    license: text('license'),
    defaultBranch: text('default_branch').notNull().default('main'),

    stars: integer('stars').notNull().default(0),
    forks: integer('forks').notNull().default(0),
    weeklyDownloads: integer('weekly_downloads').notNull().default(0),
    origLang: text('orig_lang'),
    latestVersion: text('latest_version'),
    latestPublishedAt: integer('latest_published_at'),
    lastCommitSha: text('last_commit_sha'),
    pushedAt: integer('pushed_at'),

    priority: integer('priority').notNull().default(10),
    checkIntervalSec: integer('check_interval_sec').notNull().default(7200),
    nextCheckAt: integer('next_check_at').notNull(),
    syncLockedUntil: integer('sync_locked_until').notNull().default(0),
    aiStatus: text('ai_status').notNull().default('pending'),
    aiRuns24h: integer('ai_runs_24h').notNull().default(0),
    aiLastRunAt: integer('ai_last_run_at'),
    lastIngestedAt: integer('last_ingested_at'),
    lastError: text('last_error'),
    status: text('status').notNull().default('active'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_plugins_gh_repo_subpath')
      .on(table.githubRepoId, table.subpath)
      .where(sql`${table.githubRepoId} IS NOT NULL`),
    index('idx_plugins_search_key').on(table.searchKey),
    index('idx_plugins_slug').on(table.slug),
    index('idx_plugins_display_name').on(table.displayName),
    index('idx_plugins_status_stars').on(table.status, table.stars),
    index('idx_plugins_status_latest_pub').on(table.status, table.latestPublishedAt),
    index('idx_plugins_scheduler').on(table.status, table.priority, table.nextCheckAt),
  ],
);

export const pluginSources = sqliteTable(
  'plugin_sources',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    pluginId: text('plugin_id')
      .notNull()
      .references(() => plugins.id, { onDelete: 'cascade' }),
    sourceType: text('source_type').notNull(),
    externalId: text('external_id').notNull(),
    externalUrl: text('external_url').notNull(),
    etag: text('etag'),
    weeklyDownloads: integer('weekly_downloads').notNull().default(0),
    lastSyncedAt: integer('last_synced_at'),
    rawMetaJson: text('raw_meta_json'),
  },
  (table) => [
    uniqueIndex('idx_sources_type_external').on(table.sourceType, table.externalId),
    index('idx_sources_plugin_id').on(table.pluginId),
  ],
);

export const pluginVersions = sqliteTable(
  'plugin_versions',
  {
    id: text('id').primaryKey(),
    pluginId: text('plugin_id')
      .notNull()
      .references(() => plugins.id, { onDelete: 'cascade' }),
    version: text('version').notNull(),
    semverNum: integer('semver_num').notNull(),
    isPrerelease: integer('is_prerelease').notNull().default(0),
    gitTag: text('git_tag'),
    commitSha: text('commit_sha'),
    publishedAt: integer('published_at').notNull(),

    runtime: text('runtime').notNull(),
    harnessCompat: text('harness_compat'),
    packageVerified: integer('package_verified').notNull().default(0),
    installSnippetsJson: text('install_snippets_json').notNull(),
    configSchemaJson: text('config_schema_json'),
    dependenciesJson: text('dependencies_json'),
    releaseNotes: text('release_notes'),
    rawManifestJson: text('raw_manifest_json'),
  },
  (table) => [
    uniqueIndex('idx_versions_plugin_version').on(table.pluginId, table.version),
    index('idx_versions_plugin_sort').on(table.pluginId, table.semverNum, table.publishedAt),
  ],
);

export const pluginInsights = sqliteTable(
  'plugin_insights',
  {
    pluginId: text('plugin_id')
      .primaryKey()
      .references(() => plugins.id, { onDelete: 'cascade' }),
    contextHash: text('context_hash').notNull(),
    auditedCommitSha: text('audited_commit_sha'),
    promptVersion: text('prompt_version').notNull(),
    enrichmentSource: text('enrichment_source').notNull().default('cloud-agent'),

    category: text('category').notNull(),
    tagsJson: text('tags_json').notNull(),

    tldrZh: text('tldr_zh').notNull(),
    tldrEn: text('tldr_en').notNull(),
    tldrJa: text('tldr_ja'),
    overviewZh: text('overview_zh'),
    overviewEn: text('overview_en'),
    overviewJa: text('overview_ja'),
    useCasesJson: text('use_cases_json').notNull(),
    capabilitiesJson: text('capabilities_json').notNull(),

    securityLevel: text('security_level').notNull(),
    permissionsJson: text('permissions_json').notNull(),
    securityNoteZh: text('security_note_zh').notNull(),
    securityNoteEn: text('security_note_en').notNull(),

    inferredRuntime: text('inferred_runtime'),
    inferredInstallJson: text('inferred_install_json'),

    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [index('idx_insights_category').on(table.category)],
);

export const pluginReadmes = sqliteTable(
  'plugin_readmes',
  {
    pluginId: text('plugin_id')
      .notNull()
      .references(() => plugins.id, { onDelete: 'cascade' }),
    lang: text('lang').notNull(),
    sourceSha256: text('source_sha256').notNull(),
    contentMd: text('content_md').notNull(),
    isTranslated: integer('is_translated').notNull().default(0),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.pluginId, table.lang] })],
);

export const discoverySeeds = sqliteTable('discovery_seeds', {
  id: text('id').primaryKey(),
  sourceType: text('source_type').notNull(),
  target: text('target').notNull(),
  etag: text('etag'),
  enabled: integer('enabled').notNull().default(1),
  lastFetchedAt: integer('last_fetched_at'),
  createdAt: integer('created_at').notNull(),
});

export type PluginRow = typeof plugins.$inferSelect;
export type PluginSourceRow = typeof pluginSources.$inferSelect;
export type PluginVersionRow = typeof pluginVersions.$inferSelect;
export type PluginInsightRow = typeof pluginInsights.$inferSelect;
export type PluginReadmeRow = typeof pluginReadmes.$inferSelect;
export type DiscoverySeedRow = typeof discoverySeeds.$inferSelect;
