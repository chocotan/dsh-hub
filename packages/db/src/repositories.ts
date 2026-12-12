import {
  buildSearchKey,
  escapeLikePattern,
  normalizeSearchQuery,
  parseVersion,
  pickLatestVersion,
  PRIORITY,
  type AiStatus,
  type Category,
  type Capability,
  type ConfigSchemaItem,
  type EnrichmentSource,
  type IngestRequest,
  type InstallSnippets,
  type MergedPluginSnapshot,
  type PluginInsightsPayload,
  type PluginSummary,
  type ReadmeLang,
  type Runtime,
  type SearchQuery,
  type SecurityLevel,
  type UseCase,
} from '@dsh/core';
import { and, desc, eq, lte, sql } from 'drizzle-orm';
import { createDb } from './client.js';
import {
  discoverySeeds,
  pluginInsights,
  pluginReadmes,
  plugins,
  pluginSources,
  pluginVersions,
  type DiscoverySeedRow,
  type PluginInsightRow,
  type PluginReadmeRow,
  type PluginRow,
  type PluginSourceRow,
  type PluginVersionRow,
} from './schema.js';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface SearchResult {
  items: PluginSummary[];
  total: number;
  page: number;
  limit: number;
}

interface RawSummaryRow {
  id: string;
  slug: string;
  display_name: string;
  owner: string | null;
  repo: string | null;
  subpath: string;
  default_branch: string;
  description: string | null;
  license: string | null;
  stars: number;
  forks: number;
  weekly_downloads: number;
  latest_version: string | null;
  latest_published_at: number | null;
  created_at: number;
  ai_status: string;
  category: string | null;
  tags_json: string | null;
  tldr_zh: string | null;
  tldr_en: string | null;
  tldr_ja: string | null;
  security_level: string | null;
  permissions_json: string | null;
  runtime: string | null;
  npm_package_name: string | null;
  install_snippets_json: string | null;
  repo_url: string | null;
  harness_compat: string | null;
  has_overview: number | null;
}

function mapRawSummary(row: RawSummaryRow): PluginSummary {
  const snippets = safeJsonParse<InstallSnippets>(row.install_snippets_json, {});
  return {
    id: row.id,
    slug: row.slug,
    display_name: row.display_name,
    owner: row.owner,
    repo: row.repo,
    subpath: row.subpath,
    default_branch: row.default_branch || 'main',
    description: row.description,
    license: row.license,
    stars: Number(row.stars ?? 0),
    forks: Number(row.forks ?? 0),
    weekly_downloads: Number(row.weekly_downloads ?? 0),
    latest_version: row.latest_version,
    latest_published_at: row.latest_published_at != null ? Number(row.latest_published_at) : null,
    created_at: Number(row.created_at ?? 0),
    ai_status: (row.ai_status || 'pending') as AiStatus,
    category: (row.category ?? null) as Category | null,
    tags: safeJsonParse<string[]>(row.tags_json, []),
    tldr_zh: row.tldr_zh,
    tldr_en: row.tldr_en,
    tldr_ja: row.tldr_ja,
    security_level: (row.security_level ?? null) as SecurityLevel | null,
    permissions: safeJsonParse<string[]>(row.permissions_json, []),
    runtime: (row.runtime ?? null) as Runtime | null,
    npm_package_name: row.npm_package_name ?? null,
    cli_command: snippets.cli ?? null,
    repo_url: row.repo_url ?? null,
    harness_compat: row.harness_compat ?? null,
    has_overview: Boolean(row.has_overview),
  };
}

const SUMMARY_SELECT = `
  p.id, p.slug, p.display_name, p.owner, p.repo, p.subpath, p.default_branch, p.repo_url,
  p.description, p.license, p.stars, p.forks, p.weekly_downloads,
  p.latest_version, p.latest_published_at, p.created_at, p.ai_status,
  i.category, i.tags_json, i.tldr_zh, i.tldr_en, i.tldr_ja,
  CASE WHEN i.overview_zh IS NOT NULL OR i.overview_en IS NOT NULL THEN 1 ELSE 0 END AS has_overview,
  i.security_level, i.permissions_json,
  (SELECT v.runtime FROM plugin_versions v WHERE v.plugin_id = p.id ORDER BY v.semver_num DESC, v.published_at DESC LIMIT 1) AS runtime,
  (SELECT v.harness_compat FROM plugin_versions v WHERE v.plugin_id = p.id ORDER BY v.semver_num DESC, v.published_at DESC LIMIT 1) AS harness_compat,
  (SELECT v.install_snippets_json FROM plugin_versions v WHERE v.plugin_id = p.id ORDER BY v.semver_num DESC, v.published_at DESC LIMIT 1) AS install_snippets_json,
  (SELECT ps.external_id FROM plugin_sources ps WHERE ps.plugin_id = p.id AND ps.source_type = 'npm' LIMIT 1) AS npm_package_name
`;

/**
 * Title/slug/package-name search per SPEC.md §3.1:
 * Rank 1: exact slug/display_name; Rank 2: prefix slug/display_name/search_key; Rank 3: substring search_key.
 */
export async function searchPlugins(d1: D1Database, query: SearchQuery): Promise<SearchResult> {
  const qNorm = normalizeSearchQuery(query.q);
  const qEscaped = escapeLikePattern(qNorm);
  const prefixPattern = `${qEscaped}%`;
  const containsPattern = `%${qEscaped}%`;

  const whereParts = [`p.status = 'active'`, `p.search_key LIKE ? ESCAPE '\\' COLLATE NOCASE`];
  const filterParams: unknown[] = [containsPattern];

  if (query.category) {
    whereParts.push(`i.category = ?`);
    filterParams.push(query.category);
  }
  if (query.runtime) {
    whereParts.push(
      `EXISTS (SELECT 1 FROM plugin_versions pv WHERE pv.plugin_id = p.id AND pv.runtime = ?)`,
    );
    filterParams.push(query.runtime);
  }

  const whereClause = whereParts.join(' AND ');
  const countRow = await d1
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE ${whereClause}`,
    )
    .bind(...filterParams)
    .first<{ cnt: number }>();

  const total = Number(countRow?.cnt ?? 0);
  const offset = (query.page - 1) * query.limit;

  const listResult = await d1
    .prepare(
      `SELECT ${SUMMARY_SELECT},
        CASE
          WHEN p.slug = ? COLLATE NOCASE OR p.display_name = ? COLLATE NOCASE THEN 1
          WHEN p.slug LIKE ? ESCAPE '\\' COLLATE NOCASE
            OR p.display_name LIKE ? ESCAPE '\\' COLLATE NOCASE
            OR p.search_key LIKE ? ESCAPE '\\' COLLATE NOCASE THEN 2
          ELSE 3
        END AS match_rank
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE ${whereClause}
       ORDER BY match_rank ASC, p.stars DESC, p.weekly_downloads DESC, p.updated_at DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(
      qNorm,
      qNorm,
      prefixPattern,
      prefixPattern,
      prefixPattern,
      ...filterParams,
      query.limit,
      offset,
    )
    .all<RawSummaryRow>();

  return {
    items: (listResult.results ?? []).map(mapRawSummary),
    total,
    page: query.page,
    limit: query.limit,
  };
}

export interface CategoryCount {
  category: Category;
  count: number;
}

export interface HomepageFilterOptions {
  tab?: 'popular' | 'new' | 'downloads' | 'name';
  npmOnly?: boolean;
  recent7d?: boolean;
  page?: number;
  limit?: number;
  now?: number;
  /** Optional pre-cached category counts to avoid re-scanning 15k+ rows */
  cachedCategories?: CategoryCount[];
}

export interface HomepageData {
  categories: CategoryCount[];
  items: PluginSummary[];
  newReleases: PluginSummary[];
  popularPlugins: PluginSummary[];
  mostDownloaded: PluginSummary[];
  totalActive: number;
  filteredTotal: number;
  page: number;
  limit: number;
}

export async function getCategoryCounts(d1: D1Database): Promise<CategoryCount[]> {
  const catRes = await d1
    .prepare(
      `SELECT COALESCE(i.category, 'other') AS category, COUNT(*) AS count
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active'
       GROUP BY COALESCE(i.category, 'other')
       ORDER BY count DESC`,
    )
    .all<{ category: Category; count: number }>();

  return (catRes.results ?? []).map((r) => ({
    category: r.category,
    count: Number(r.count),
  }));
}

export async function getHomepageData(
  d1: D1Database,
  options: HomepageFilterOptions | number = {},
): Promise<HomepageData> {
  const opts: HomepageFilterOptions =
    typeof options === 'number' ? { limit: options } : options;
  const listLimit = Math.min(100, Math.max(1, opts.limit ?? 50));
  const page = Math.max(1, opts.page ?? 1);
  const offset = (page - 1) * listLimit;
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const tab = opts.tab ?? 'popular';

  const whereParts = [`p.status = 'active'`];
  const whereBinds: unknown[] = [];
  if (opts.npmOnly) {
    whereParts.push(
      `EXISTS (SELECT 1 FROM plugin_sources ps WHERE ps.plugin_id = p.id AND ps.source_type = 'npm')`,
    );
  }
  if (opts.recent7d) {
    whereParts.push(`(p.created_at >= ? OR p.latest_published_at >= ?)`);
    const cutoff = now - 7 * 86_400;
    whereBinds.push(cutoff, cutoff);
  }
  const whereClause = whereParts.join(' AND ');
  const hasFilters = Boolean(opts.npmOnly || opts.recent7d);

  // Align ORDER BY with idx_plugins_status_stars & idx_plugins_status_latest_pub so SQLite
  // stops at LIMIT instead of scanning and sorting all 15k+ rows.
  const orderSql =
    tab === 'downloads'
      ? 'p.weekly_downloads DESC'
      : tab === 'new'
        ? 'p.latest_published_at DESC'
        : tab === 'name'
          ? 'p.display_name COLLATE NOCASE ASC'
          : 'p.stars DESC';

  const [categories, itemsRes, filteredCountRow] = await Promise.all([
    opts.cachedCategories ? Promise.resolve(opts.cachedCategories) : getCategoryCounts(d1),
    d1
      .prepare(
        `SELECT ${SUMMARY_SELECT}
         FROM plugins p
         LEFT JOIN plugin_insights i ON i.plugin_id = p.id
         WHERE ${whereClause}
         ORDER BY ${orderSql}
         LIMIT ? OFFSET ?`,
      )
      .bind(...whereBinds, listLimit, offset)
      .all<RawSummaryRow>(),
    hasFilters
      ? d1
          .prepare(`SELECT COUNT(*) AS cnt FROM plugins p WHERE ${whereClause}`)
          .bind(...whereBinds)
          .first<{ cnt: number }>()
      : Promise.resolve(null),
  ]);

  const totalActive = categories.reduce((sum, c) => sum + c.count, 0);
  const filteredTotal = hasFilters ? Number(filteredCountRow?.cnt ?? 0) : totalActive;
  const items = (itemsRes.results ?? []).map(mapRawSummary);

  return {
    categories,
    items,
    newReleases: items,
    popularPlugins: items,
    mostDownloaded: items,
    totalActive,
    filteredTotal,
    page,
    limit: listLimit,
  };
}

export interface CatalogQueryOptions {
  q?: string;
  category?: Category;
  npmOnly?: boolean;
  sort?: 'popular' | 'downloads' | 'new' | 'name';
  page?: number;
  limit?: number;
  cachedCategories?: CategoryCount[];
}

export interface CatalogResult extends SearchResult {
  categories: CategoryCount[];
}

export async function listCatalogPlugins(
  d1: D1Database,
  options: CatalogQueryOptions = {},
): Promise<CatalogResult> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const offset = (page - 1) * limit;
  const sort = options.sort ?? 'popular';

  const whereParts = [`p.status = 'active'`];
  const filterParams: unknown[] = [];

  const qRaw = options.q?.trim() ?? '';
  const qNorm = qRaw ? normalizeSearchQuery(qRaw) : '';
  if (qNorm) {
    const qEscaped = escapeLikePattern(qNorm);
    whereParts.push(`p.search_key LIKE ? ESCAPE '\\' COLLATE NOCASE`);
    filterParams.push(`%${qEscaped}%`);
  }
  if (options.category) {
    whereParts.push(`COALESCE(i.category, 'other') = ?`);
    filterParams.push(options.category);
  }
  if (options.npmOnly) {
    whereParts.push(
      `EXISTS (SELECT 1 FROM plugin_sources ps WHERE ps.plugin_id = p.id AND ps.source_type = 'npm')`,
    );
  }

  const whereClause = whereParts.join(' AND ');
  const orderSql =
    sort === 'downloads'
      ? 'p.weekly_downloads DESC'
      : sort === 'new'
        ? 'p.latest_published_at DESC'
        : sort === 'name'
          ? 'p.display_name COLLATE NOCASE ASC'
          : 'p.stars DESC';

  const needsFilterCount = Boolean(qNorm || options.npmOnly);
  const countSql = options.category
    ? `SELECT COUNT(*) AS cnt FROM plugins p LEFT JOIN plugin_insights i ON i.plugin_id = p.id WHERE ${whereClause}`
    : `SELECT COUNT(*) AS cnt FROM plugins p WHERE ${whereClause}`;

  const [categories, countRow, itemsRes] = await Promise.all([
    options.cachedCategories ? Promise.resolve(options.cachedCategories) : getCategoryCounts(d1),
    needsFilterCount
      ? d1
          .prepare(countSql)
          .bind(...filterParams)
          .first<{ cnt: number }>()
      : Promise.resolve(null),
    d1
      .prepare(
        `SELECT ${SUMMARY_SELECT}
         FROM plugins p
         LEFT JOIN plugin_insights i ON i.plugin_id = p.id
         WHERE ${whereClause}
         ORDER BY ${orderSql}
         LIMIT ? OFFSET ?`,
      )
      .bind(...filterParams, limit, offset)
      .all<RawSummaryRow>(),
  ]);

  let total: number;
  if (needsFilterCount) {
    total = Number(countRow?.cnt ?? 0);
  } else if (options.category) {
    total = categories.find((c) => c.category === options.category)?.count ?? 0;
  } else {
    total = categories.reduce((sum, c) => sum + c.count, 0);
  }

  return {
    items: (itemsRes.results ?? []).map(mapRawSummary),
    total,
    page,
    limit,
    categories,
  };
}

export async function listPluginsByCategory(
  d1: D1Database,
  category: Category,
  page = 1,
  limit = 20,
  sort: 'stars' | 'downloads' | 'recent' = 'stars',
): Promise<SearchResult> {
  const orderSql =
    sort === 'downloads'
      ? 'p.weekly_downloads DESC, p.stars DESC'
      : sort === 'recent'
        ? 'p.latest_published_at DESC, p.updated_at DESC'
        : 'p.stars DESC, p.weekly_downloads DESC';

  const catFilter =
    category === 'other'
      ? `(i.category = 'other' OR i.category IS NULL)`
      : `i.category = ?`;
  const bindArgs = category === 'other' ? [] : [category];

  const countRow = await d1
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active' AND ${catFilter}`,
    )
    .bind(...bindArgs)
    .first<{ cnt: number }>();

  const offset = (page - 1) * limit;
  const rows = await d1
    .prepare(
      `SELECT ${SUMMARY_SELECT}
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active' AND ${catFilter}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`,
    )
    .bind(...bindArgs, limit, offset)
    .all<RawSummaryRow>();

  return {
    items: (rows.results ?? []).map(mapRawSummary),
    total: Number(countRow?.cnt ?? 0),
    page,
    limit,
  };
}

export async function listPluginsByTag(
  d1: D1Database,
  tag: string,
  page = 1,
  limit = 20,
): Promise<SearchResult> {
  const normalizedTag = tag.trim().toLowerCase();
  const countRow = await d1
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM plugins p
       INNER JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active'
         AND EXISTS (SELECT 1 FROM json_each(i.tags_json) je WHERE LOWER(je.value) = ?)`,
    )
    .bind(normalizedTag)
    .first<{ cnt: number }>();

  const offset = (page - 1) * limit;
  const rows = await d1
    .prepare(
      `SELECT ${SUMMARY_SELECT}
       FROM plugins p
       INNER JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active'
         AND EXISTS (SELECT 1 FROM json_each(i.tags_json) je WHERE LOWER(je.value) = ?)
       ORDER BY p.stars DESC, p.weekly_downloads DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(normalizedTag, limit, offset)
    .all<RawSummaryRow>();

  return {
    items: (rows.results ?? []).map(mapRawSummary),
    total: Number(countRow?.cnt ?? 0),
    page,
    limit,
  };
}

export interface HydratedVersion {
  id: string;
  version: string;
  semverNum: number;
  isPrerelease: boolean;
  gitTag: string | null;
  commitSha: string | null;
  publishedAt: number;
  runtime: Runtime;
  harnessCompat: string | null;
  packageVerified: boolean;
  installSnippets: InstallSnippets;
  configSchema: ConfigSchemaItem[];
  dependencies: string[];
  releaseNotes: string | null;
}

export interface HydratedInsights {
  contextHash: string;
  auditedCommitSha: string | null;
  promptVersion: string;
  enrichmentSource: EnrichmentSource;
  category: Category;
  tags: string[];
  tldrZh: string;
  tldrEn: string;
  tldrJa: string | null;
  overviewZh: string | null;
  overviewEn: string | null;
  overviewJa: string | null;
  useCases: UseCase[];
  capabilities: Capability[];
  securityLevel: SecurityLevel;
  permissions: string[];
  securityNoteZh: string;
  securityNoteEn: string;
  inferredRuntime: Runtime | null;
  inferredInstall: InstallSnippets | null;
  updatedAt: number;
}

export interface PluginDetail {
  plugin: PluginRow;
  sources: PluginSourceRow[];
  versions: HydratedVersion[];
  selectedVersion: HydratedVersion | null;
  insights: HydratedInsights | null;
  readmes: Record<ReadmeLang, PluginReadmeRow | undefined>;
}

function hydrateVersion(row: PluginVersionRow): HydratedVersion {
  return {
    id: row.id,
    version: row.version,
    semverNum: row.semverNum,
    isPrerelease: row.isPrerelease === 1,
    gitTag: row.gitTag,
    commitSha: row.commitSha,
    publishedAt: row.publishedAt,
    runtime: row.runtime as Runtime,
    harnessCompat: row.harnessCompat,
    packageVerified: row.packageVerified === 1,
    installSnippets: safeJsonParse<InstallSnippets>(row.installSnippetsJson, {}),
    configSchema: safeJsonParse<ConfigSchemaItem[]>(row.configSchemaJson, []),
    dependencies: safeJsonParse<string[]>(row.dependenciesJson, []),
    releaseNotes: row.releaseNotes,
  };
}

function hydrateInsights(row: PluginInsightRow): HydratedInsights {
  return {
    contextHash: row.contextHash,
    auditedCommitSha: row.auditedCommitSha,
    promptVersion: row.promptVersion,
    enrichmentSource: row.enrichmentSource as EnrichmentSource,
    category: row.category as Category,
    tags: safeJsonParse<string[]>(row.tagsJson, []),
    tldrZh: row.tldrZh,
    tldrEn: row.tldrEn,
    tldrJa: row.tldrJa,
    overviewZh: row.overviewZh ?? null,
    overviewEn: row.overviewEn ?? null,
    overviewJa: row.overviewJa ?? null,
    useCases: safeJsonParse<UseCase[]>(row.useCasesJson, []),
    capabilities: safeJsonParse<Capability[]>(row.capabilitiesJson, []),
    securityLevel: row.securityLevel as SecurityLevel,
    permissions: safeJsonParse<string[]>(row.permissionsJson, []),
    securityNoteZh: row.securityNoteZh,
    securityNoteEn: row.securityNoteEn,
    inferredRuntime: (row.inferredRuntime ?? null) as Runtime | null,
    inferredInstall: row.inferredInstallJson
      ? safeJsonParse<InstallSnippets | null>(row.inferredInstallJson, null)
      : null,
    updatedAt: row.updatedAt,
  };
}

export async function getPluginDetailBySlug(
  d1: D1Database,
  slug: string,
  requestedVersion?: string,
): Promise<PluginDetail | null> {
  const db = createDb(d1);
  let plugin = await db
    .select()
    .from(plugins)
    .where(and(sql`LOWER(${plugins.slug}) = LOWER(${slug})`, sql`${plugins.status} != 'blocked'`))
    .get();

  if (!plugin) {
    const src = await db
      .select({ pluginId: pluginSources.pluginId })
      .from(pluginSources)
      .where(and(eq(pluginSources.sourceType, 'npm'), sql`LOWER(${pluginSources.externalId}) = LOWER(${slug})`))
      .get();
    if (src) {
      plugin = await db
        .select()
        .from(plugins)
        .where(and(eq(plugins.id, src.pluginId), sql`${plugins.status} != 'blocked'`))
        .get();
    }
  }

  if (!plugin) return null;

  const [sourceRows, versionRows, insightRow, readmeRows] = await Promise.all([
    db.select().from(pluginSources).where(eq(pluginSources.pluginId, plugin.id)).all(),
    db
      .select()
      .from(pluginVersions)
      .where(eq(pluginVersions.pluginId, plugin.id))
      .orderBy(desc(pluginVersions.semverNum), desc(pluginVersions.publishedAt))
      .all(),
    db.select().from(pluginInsights).where(eq(pluginInsights.pluginId, plugin.id)).get(),
    db.select().from(pluginReadmes).where(eq(pluginReadmes.pluginId, plugin.id)).all(),
  ]);

  const hydratedVersions = versionRows.map(hydrateVersion);
  let selectedVersion: HydratedVersion | null = null;
  if (requestedVersion) {
    selectedVersion =
      hydratedVersions.find((v) => v.version === requestedVersion) ?? null;
  } else {
    selectedVersion =
      hydratedVersions.find((v) => v.version === plugin.latestVersion) ??
      hydratedVersions[0] ??
      null;
  }

  const readmes: Record<ReadmeLang, PluginReadmeRow | undefined> = {
    'zh-CN': undefined,
    en: undefined,
    ja: undefined,
  };
  for (const r of readmeRows) {
    if (r.lang === 'zh-CN' || r.lang === 'en' || r.lang === 'ja') {
      readmes[r.lang] = r;
    }
  }

  return {
    plugin,
    sources: sourceRows,
    versions: hydratedVersions,
    selectedVersion,
    insights: insightRow ? hydrateInsights(insightRow) : null,
    readmes,
  };
}

export async function upsertMergedPlugin(
  d1: D1Database,
  merged: MergedPluginSnapshot,
  options: { now?: number; priority?: number } = {},
): Promise<{ pluginId: string; isNew: boolean; commitChanged: boolean }> {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const db = createDb(d1);

  // Locate existing by id or immutable (github_repo_id, subpath)
  let existing = await db.select().from(plugins).where(eq(plugins.id, merged.id)).get();
  if (!existing && merged.githubRepoId != null) {
    existing = await db
      .select()
      .from(plugins)
      .where(
        and(
          eq(plugins.githubRepoId, merged.githubRepoId),
          eq(plugins.subpath, merged.subpath),
        ),
      )
      .get();
  }

  const pluginId = existing?.id ?? merged.id;
  const isNew = !existing;
  const commitChanged =
    isNew ||
    Boolean(merged.lastCommitSha && merged.lastCommitSha !== existing?.lastCommitSha) ||
    Boolean(merged.latestVersion && merged.latestVersion !== existing?.latestVersion);

  const computedPriority =
    options.priority ??
    Math.max(
      existing?.priority ?? PRIORITY.NORMAL,
      merged.stars >= 100 ? PRIORITY.HIGH_STARS : PRIORITY.NORMAL,
    );

  const checkInterval =
    merged.pushedAt && now - merged.pushedAt > 30 * 86400 ? 86400 : 7200;

  const stmts: D1PreparedStatement[] = [];

  if (existing) {
    stmts.push(
      d1
        .prepare(
          `UPDATE plugins SET
            slug = ?, display_name = ?, search_key = ?,
            owner = ?, repo = ?, subpath = ?, github_repo_id = COALESCE(?, github_repo_id),
            repo_url = COALESCE(?, repo_url), homepage_url = COALESCE(?, homepage_url),
            description = COALESCE(?, description), license = COALESCE(?, license),
            default_branch = ?, stars = ?, forks = ?, weekly_downloads = ?,
            orig_lang = COALESCE(?, orig_lang),
            latest_version = COALESCE(?, latest_version),
            latest_published_at = COALESCE(?, latest_published_at),
            last_commit_sha = COALESCE(?, last_commit_sha),
            pushed_at = COALESCE(?, pushed_at),
            priority = ?, check_interval_sec = ?, next_check_at = ?,
            sync_locked_until = 0, last_error = NULL, status = ?, updated_at = ?
           WHERE id = ?`,
        )
        .bind(
          merged.slug,
          merged.displayName,
          merged.searchKey,
          merged.owner,
          merged.repo,
          merged.subpath,
          merged.githubRepoId,
          merged.repoUrl,
          merged.homepageUrl,
          merged.description,
          merged.license,
          merged.defaultBranch,
          merged.stars,
          merged.forks,
          merged.weeklyDownloads,
          merged.origLang,
          merged.latestVersion,
          merged.latestPublishedAt,
          merged.lastCommitSha,
          merged.pushedAt,
          computedPriority,
          checkInterval,
          now + checkInterval,
          existing.status === 'blocked' ? 'blocked' : merged.status,
          now,
          pluginId,
        ),
    );
  } else {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugins (
            id, slug, display_name, search_key,
            owner, repo, subpath, github_repo_id, repo_url, homepage_url,
            description, license, default_branch,
            stars, forks, weekly_downloads, orig_lang,
            latest_version, latest_published_at, last_commit_sha, pushed_at,
            priority, check_interval_sec, next_check_at, sync_locked_until,
            ai_status, ai_runs_24h, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', 0, ?, ?, ?)`,
        )
        .bind(
          pluginId,
          merged.slug,
          merged.displayName,
          merged.searchKey,
          merged.owner,
          merged.repo,
          merged.subpath,
          merged.githubRepoId,
          merged.repoUrl,
          merged.homepageUrl,
          merged.description,
          merged.license,
          merged.defaultBranch,
          merged.stars,
          merged.forks,
          merged.weeklyDownloads,
          merged.origLang,
          merged.latestVersion,
          merged.latestPublishedAt,
          merged.lastCommitSha,
          merged.pushedAt,
          computedPriority,
          checkInterval,
          now + checkInterval,
          merged.status,
          now,
          now,
        ),
    );
  }

  for (const src of merged.sources) {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugin_sources (plugin_id, source_type, external_id, external_url, etag, weekly_downloads, last_synced_at, raw_meta_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(source_type, external_id) DO UPDATE SET
             plugin_id = excluded.plugin_id,
             external_url = excluded.external_url,
             etag = COALESCE(excluded.etag, plugin_sources.etag),
             weekly_downloads = excluded.weekly_downloads,
             last_synced_at = excluded.last_synced_at,
             raw_meta_json = COALESCE(excluded.raw_meta_json, plugin_sources.raw_meta_json)`,
        )
        .bind(
          pluginId,
          src.sourceType,
          src.externalId,
          src.externalUrl,
          src.etag,
          src.weeklyDownloads,
          now,
          src.rawMetaJson,
        ),
    );
  }

  for (const v of merged.versions) {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugin_versions (
            id, plugin_id, version, semver_num, is_prerelease,
            git_tag, commit_sha, published_at, runtime, harness_compat,
            package_verified, install_snippets_json, config_schema_json,
            dependencies_json, release_notes, raw_manifest_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(plugin_id, version) DO UPDATE SET
            semver_num = excluded.semver_num,
            is_prerelease = excluded.is_prerelease,
            git_tag = COALESCE(excluded.git_tag, plugin_versions.git_tag),
            commit_sha = COALESCE(excluded.commit_sha, plugin_versions.commit_sha),
            published_at = MAX(excluded.published_at, plugin_versions.published_at),
            runtime = CASE WHEN excluded.runtime != 'unknown' THEN excluded.runtime ELSE plugin_versions.runtime END,
            harness_compat = COALESCE(excluded.harness_compat, plugin_versions.harness_compat),
            package_verified = MAX(excluded.package_verified, plugin_versions.package_verified),
            install_snippets_json = excluded.install_snippets_json,
            config_schema_json = COALESCE(excluded.config_schema_json, plugin_versions.config_schema_json),
            dependencies_json = COALESCE(excluded.dependencies_json, plugin_versions.dependencies_json),
            release_notes = COALESCE(excluded.release_notes, plugin_versions.release_notes),
            raw_manifest_json = COALESCE(excluded.raw_manifest_json, plugin_versions.raw_manifest_json)`,
        )
        .bind(
          `${pluginId}@${v.version}`,
          pluginId,
          v.version,
          v.semverNum,
          v.isPrerelease ? 1 : 0,
          v.gitTag,
          v.commitSha,
          v.publishedAt,
          v.runtime,
          v.harnessCompat,
          v.packageVerified ? 1 : 0,
          JSON.stringify(v.installSnippets),
          v.configSchema ? JSON.stringify(v.configSchema) : null,
          v.dependencies ? JSON.stringify(v.dependencies) : null,
          v.releaseNotes,
          v.rawManifestJson,
        ),
    );
  }

  await d1.batch(stmts);
  return { pluginId, isNew, commitChanged };
}

export async function savePluginInsights(
  d1: D1Database,
  params: {
    pluginId: string;
    contextHash: string;
    auditedCommitSha: string | null;
    promptVersion: string;
    enrichmentSource: EnrichmentSource;
    payload: PluginInsightsPayload;
    now?: number;
  },
): Promise<void> {
  const now = params.now ?? Math.floor(Date.now() / 1000);
  const p = params.payload;
  const stmts: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO plugin_insights (
          plugin_id, context_hash, audited_commit_sha, prompt_version, enrichment_source,
          category, tags_json, tldr_zh, tldr_en, tldr_ja,
          overview_zh, overview_en, overview_ja,
          use_cases_json, capabilities_json,
          security_level, permissions_json, security_note_zh, security_note_en,
          inferred_runtime, inferred_install_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(plugin_id) DO UPDATE SET
          context_hash = excluded.context_hash,
          audited_commit_sha = excluded.audited_commit_sha,
          prompt_version = excluded.prompt_version,
          enrichment_source = excluded.enrichment_source,
          category = excluded.category,
          tags_json = excluded.tags_json,
          tldr_zh = excluded.tldr_zh,
          tldr_en = excluded.tldr_en,
          tldr_ja = excluded.tldr_ja,
          overview_zh = COALESCE(excluded.overview_zh, plugin_insights.overview_zh),
          overview_en = COALESCE(excluded.overview_en, plugin_insights.overview_en),
          overview_ja = COALESCE(excluded.overview_ja, plugin_insights.overview_ja),
          use_cases_json = excluded.use_cases_json,
          capabilities_json = excluded.capabilities_json,
          security_level = excluded.security_level,
          permissions_json = excluded.permissions_json,
          security_note_zh = excluded.security_note_zh,
          security_note_en = excluded.security_note_en,
          inferred_runtime = excluded.inferred_runtime,
          inferred_install_json = excluded.inferred_install_json,
          updated_at = excluded.updated_at`,
      )
      .bind(
        params.pluginId,
        params.contextHash,
        params.auditedCommitSha,
        params.promptVersion,
        params.enrichmentSource,
        p.category,
        JSON.stringify(p.tags),
        p.tldr_zh,
        p.tldr_en,
        p.tldr_ja ?? null,
        p.overview_zh ?? null,
        p.overview_en ?? null,
        p.overview_ja ?? null,
        JSON.stringify(p.use_cases),
        JSON.stringify(p.capabilities),
        p.security_level,
        JSON.stringify(p.permissions),
        p.security_note_zh,
        p.security_note_en,
        p.inferred_runtime ?? null,
        p.inferred_install ? JSON.stringify(p.inferred_install) : null,
        now,
      ),
    d1
      .prepare(`UPDATE plugins SET ai_status = 'ready', updated_at = ? WHERE id = ?`)
      .bind(now, params.pluginId),
  ];

  // Close Tier 4 fallback loop: backfill latest plugin_versions row when runtime = 'unknown'
  if (p.inferred_runtime || p.inferred_install) {
    const latestRow = await d1
      .prepare(
        `SELECT id, runtime, install_snippets_json
         FROM plugin_versions
         WHERE plugin_id = ?
         ORDER BY semver_num DESC, published_at DESC
         LIMIT 1`,
      )
      .bind(params.pluginId)
      .first<{ id: string; runtime: string; install_snippets_json: string }>();

    if (latestRow && latestRow.runtime === 'unknown') {
      const existingSnippets = safeJsonParse<InstallSnippets>(
        latestRow.install_snippets_json,
        {},
      );
      const mergedSnippets: InstallSnippets = {
        ...existingSnippets,
        ...(p.inferred_install ?? {}),
      };
      stmts.push(
        d1
          .prepare(
            `UPDATE plugin_versions SET runtime = ?, install_snippets_json = ? WHERE id = ?`,
          )
          .bind(
            p.inferred_runtime ?? latestRow.runtime,
            JSON.stringify(mergedSnippets),
            latestRow.id,
          ),
      );
    }
  }

  await d1.batch(stmts);
}

export async function savePluginReadme(
  d1: D1Database,
  params: {
    pluginId: string;
    lang: ReadmeLang;
    sourceSha256: string;
    contentMd: string;
    isTranslated: boolean;
    now?: number;
  },
): Promise<void> {
  const now = params.now ?? Math.floor(Date.now() / 1000);
  await d1
    .prepare(
      `INSERT INTO plugin_readmes (plugin_id, lang, source_sha256, content_md, is_translated, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(plugin_id, lang) DO UPDATE SET
         source_sha256 = excluded.source_sha256,
         content_md = excluded.content_md,
         is_translated = excluded.is_translated,
         updated_at = excluded.updated_at`,
    )
    .bind(
      params.pluginId,
      params.lang,
      params.sourceSha256,
      params.contentMd,
      params.isTranslated ? 1 : 0,
      now,
    )
    .run();
}

export type IngestResult =
  | { ok: true; pluginId: string; slug: string; updatedAt: number }
  | { ok: false; status: 409 | 429; error: string; retryAfterSec?: number };

export const INGEST_COOLDOWN_SEC = 60;

/**
 * Handles POST /api/internal/ingest per SPEC.md §4.4 & §6.1:
 * optimistic lock (409), 60s per-plugin cooldown (429), local-agent source tag, deterministic search_key.
 */
export async function ingestPluginSnapshot(
  d1: D1Database,
  payload: IngestRequest,
  now = Math.floor(Date.now() / 1000),
): Promise<IngestResult> {
  const db = createDb(d1);
  const existing = await db
    .select()
    .from(plugins)
    .where(eq(plugins.id, payload.plugin.id))
    .get();

  if (existing && !payload.force) {
    if (
      payload.expected_commit_sha !== undefined &&
      existing.lastCommitSha !== payload.expected_commit_sha
    ) {
      return {
        ok: false,
        status: 409,
        error: `Optimistic lock conflict: expected commit_sha "${payload.expected_commit_sha}" but found "${existing.lastCommitSha ?? ''}"`,
      };
    }

    if (
      payload.expected_updated_at !== undefined &&
      existing.updatedAt !== payload.expected_updated_at
    ) {
      return {
        ok: false,
        status: 409,
        error: `Optimistic lock conflict: expected updated_at ${payload.expected_updated_at} but found ${existing.updatedAt}`,
      };
    }

    if (existing.lastIngestedAt && now - existing.lastIngestedAt < INGEST_COOLDOWN_SEC) {
      const retryAfterSec = INGEST_COOLDOWN_SEC - (now - existing.lastIngestedAt);
      return {
        ok: false,
        status: 429,
        error: `Per-plugin ingest cooldown active; retry after ${retryAfterSec}s`,
        retryAfterSec,
      };
    }
  }

  const existingSources = existing
    ? await db
        .select()
        .from(pluginSources)
        .where(eq(pluginSources.pluginId, existing.id))
        .all()
    : [];

  const allExternalIds = [
    ...existingSources.map((s) => s.externalId),
    ...(payload.sources ?? []).map((s) => s.external_id),
  ];

  const searchKey = buildSearchKey({
    displayName: payload.plugin.display_name,
    slug: payload.plugin.slug,
    owner: payload.plugin.owner,
    repo: payload.plugin.repo,
    externalIds: allExternalIds,
  });

  const parsedVersions = (payload.versions ?? []).map((v) => {
    const parsed = parseVersion(v.version);
    return {
      ...v,
      version: parsed.normalized,
      semverNum: parsed.semverNum,
      isPrerelease: parsed.isPrerelease,
    };
  });

  const latestFromPayload = pickLatestVersion(
    parsedVersions.map((v) => ({
      version: v.version,
      semverNum: v.semverNum,
      isPrerelease: v.isPrerelease,
      publishedAt: v.published_at,
    })),
  );

  const latestVersion =
    payload.plugin.latest_version ?? latestFromPayload?.version ?? existing?.latestVersion ?? null;
  const latestPublishedAt =
    payload.plugin.latest_published_at ??
    latestFromPayload?.publishedAt ??
    existing?.latestPublishedAt ??
    null;

  const aiStatus: AiStatus = payload.insights
    ? 'ready'
    : ((existing?.aiStatus as AiStatus | undefined) ?? 'pending');

  const stmts: D1PreparedStatement[] = [];

  if (existing) {
    stmts.push(
      d1
        .prepare(
          `UPDATE plugins SET
            slug = ?, display_name = ?, search_key = ?,
            owner = ?, repo = ?, subpath = ?, github_repo_id = COALESCE(?, github_repo_id),
            repo_url = COALESCE(?, repo_url), homepage_url = COALESCE(?, homepage_url),
            description = COALESCE(?, description), license = COALESCE(?, license),
            default_branch = ?, stars = ?, forks = ?, weekly_downloads = ?,
            orig_lang = COALESCE(?, orig_lang),
            latest_version = ?, latest_published_at = ?,
            last_commit_sha = COALESCE(?, last_commit_sha),
            pushed_at = COALESCE(?, pushed_at),
            priority = COALESCE(?, priority),
            ai_status = ?, last_ingested_at = ?, status = ?, updated_at = ?
           WHERE id = ?`,
        )
        .bind(
          payload.plugin.slug,
          payload.plugin.display_name,
          searchKey,
          payload.plugin.owner ?? null,
          payload.plugin.repo ?? null,
          payload.plugin.subpath,
          payload.plugin.github_repo_id ?? null,
          payload.plugin.repo_url ?? null,
          payload.plugin.homepage_url ?? null,
          payload.plugin.description ?? null,
          payload.plugin.license ?? null,
          payload.plugin.default_branch,
          payload.plugin.stars,
          payload.plugin.forks,
          payload.plugin.weekly_downloads,
          payload.plugin.orig_lang ?? null,
          latestVersion,
          latestPublishedAt,
          payload.plugin.last_commit_sha ?? null,
          payload.plugin.pushed_at ?? null,
          payload.plugin.priority ?? null,
          aiStatus,
          now,
          payload.plugin.status,
          now,
          existing.id,
        ),
    );
  } else {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugins (
            id, slug, display_name, search_key,
            owner, repo, subpath, github_repo_id, repo_url, homepage_url,
            description, license, default_branch,
            stars, forks, weekly_downloads, orig_lang,
            latest_version, latest_published_at, last_commit_sha, pushed_at,
            priority, check_interval_sec, next_check_at, sync_locked_until,
            ai_status, ai_runs_24h, last_ingested_at, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 7200, ?, 0, ?, 0, ?, ?, ?, ?)`,
        )
        .bind(
          payload.plugin.id,
          payload.plugin.slug,
          payload.plugin.display_name,
          searchKey,
          payload.plugin.owner ?? null,
          payload.plugin.repo ?? null,
          payload.plugin.subpath,
          payload.plugin.github_repo_id ?? null,
          payload.plugin.repo_url ?? null,
          payload.plugin.homepage_url ?? null,
          payload.plugin.description ?? null,
          payload.plugin.license ?? null,
          payload.plugin.default_branch,
          payload.plugin.stars,
          payload.plugin.forks,
          payload.plugin.weekly_downloads,
          payload.plugin.orig_lang ?? null,
          latestVersion,
          latestPublishedAt,
          payload.plugin.last_commit_sha ?? null,
          payload.plugin.pushed_at ?? null,
          payload.plugin.priority ?? (payload.plugin.stars >= 100 ? PRIORITY.HIGH_STARS : PRIORITY.NORMAL),
          now + 7200,
          aiStatus,
          now,
          payload.plugin.status,
          now,
          now,
        ),
    );
  }

  for (const src of payload.sources ?? []) {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugin_sources (plugin_id, source_type, external_id, external_url, etag, weekly_downloads, last_synced_at, raw_meta_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(source_type, external_id) DO UPDATE SET
             plugin_id = excluded.plugin_id,
             external_url = excluded.external_url,
             etag = COALESCE(excluded.etag, plugin_sources.etag),
             weekly_downloads = excluded.weekly_downloads,
             last_synced_at = excluded.last_synced_at,
             raw_meta_json = COALESCE(excluded.raw_meta_json, plugin_sources.raw_meta_json)`,
        )
        .bind(
          payload.plugin.id,
          src.source_type,
          src.external_id,
          src.external_url,
          src.etag ?? null,
          src.weekly_downloads,
          now,
          src.raw_meta_json ?? null,
        ),
    );
  }

  for (const v of parsedVersions) {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugin_versions (
            id, plugin_id, version, semver_num, is_prerelease,
            git_tag, commit_sha, published_at, runtime, harness_compat,
            package_verified, install_snippets_json, config_schema_json,
            dependencies_json, release_notes, raw_manifest_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(plugin_id, version) DO UPDATE SET
            semver_num = excluded.semver_num,
            is_prerelease = excluded.is_prerelease,
            git_tag = COALESCE(excluded.git_tag, plugin_versions.git_tag),
            commit_sha = COALESCE(excluded.commit_sha, plugin_versions.commit_sha),
            published_at = excluded.published_at,
            runtime = excluded.runtime,
            harness_compat = COALESCE(excluded.harness_compat, plugin_versions.harness_compat),
            package_verified = MAX(excluded.package_verified, plugin_versions.package_verified),
            install_snippets_json = excluded.install_snippets_json,
            config_schema_json = COALESCE(excluded.config_schema_json, plugin_versions.config_schema_json),
            dependencies_json = COALESCE(excluded.dependencies_json, plugin_versions.dependencies_json),
            release_notes = COALESCE(excluded.release_notes, plugin_versions.release_notes),
            raw_manifest_json = COALESCE(excluded.raw_manifest_json, plugin_versions.raw_manifest_json)`,
        )
        .bind(
          `${payload.plugin.id}@${v.version}`,
          payload.plugin.id,
          v.version,
          v.semverNum,
          v.isPrerelease ? 1 : 0,
          v.git_tag ?? null,
          v.commit_sha ?? null,
          v.published_at,
          v.runtime,
          v.harness_compat ?? null,
          v.package_verified ? 1 : 0,
          JSON.stringify(v.install_snippets),
          v.config_schema ? JSON.stringify(v.config_schema) : null,
          v.dependencies ? JSON.stringify(v.dependencies) : null,
          v.release_notes ?? null,
          v.raw_manifest_json ?? null,
        ),
    );
  }

  for (const r of payload.readmes ?? []) {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO plugin_readmes (plugin_id, lang, source_sha256, content_md, is_translated, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(plugin_id, lang) DO UPDATE SET
             source_sha256 = excluded.source_sha256,
             content_md = excluded.content_md,
             is_translated = excluded.is_translated,
             updated_at = excluded.updated_at`,
        )
        .bind(
          payload.plugin.id,
          r.lang,
          r.source_sha256,
          r.content_md,
          r.is_translated ? 1 : 0,
          now,
        ),
    );
  }

  await d1.batch(stmts);

  if (payload.insights) {
    await savePluginInsights(d1, {
      pluginId: payload.plugin.id,
      contextHash: payload.insights.context_hash,
      auditedCommitSha:
        payload.insights.audited_commit_sha ?? payload.plugin.last_commit_sha ?? null,
      promptVersion: payload.insights.prompt_version,
      enrichmentSource: 'local-agent',
      payload: payload.insights,
      now,
    });
  }

  return {
    ok: true,
    pluginId: payload.plugin.id,
    slug: payload.plugin.slug,
    updatedAt: now,
  };
}

export async function claimDuePluginsForSync(
  d1: D1Database,
  options: { now?: number; limit?: number; leaseSec?: number } = {},
): Promise<Array<{ plugin: PluginRow; sources: PluginSourceRow[] }>> {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const limit = options.limit ?? 25;
  const leaseSec = options.leaseSec ?? 1800;
  const db = createDb(d1);

  const dueRows = await db
    .select()
    .from(plugins)
    .where(
      and(
        eq(plugins.status, 'active'),
        lte(plugins.nextCheckAt, now),
        lte(plugins.syncLockedUntil, now),
      ),
    )
    .orderBy(desc(plugins.priority), plugins.nextCheckAt)
    .limit(limit)
    .all();

  if (dueRows.length === 0) return [];

  const lockUntil = now + leaseSec;
  await d1.batch(
    dueRows.map((p) =>
      d1
        .prepare(`UPDATE plugins SET sync_locked_until = ? WHERE id = ?`)
        .bind(lockUntil, p.id),
    ),
  );

  const results: Array<{ plugin: PluginRow; sources: PluginSourceRow[] }> = [];
  for (const p of dueRows) {
    const srcs = await db
      .select()
      .from(pluginSources)
      .where(eq(pluginSources.pluginId, p.id))
      .all();
    results.push({ plugin: { ...p, syncLockedUntil: lockUntil }, sources: srcs });
  }
  return results;
}

export async function listEnabledSeeds(d1: D1Database): Promise<DiscoverySeedRow[]> {
  const db = createDb(d1);
  return db.select().from(discoverySeeds).where(eq(discoverySeeds.enabled, 1)).all();
}

export async function countActivePlugins(d1: D1Database): Promise<number> {
  const row = await d1
    .prepare(`SELECT COUNT(*) AS cnt FROM plugins WHERE status = 'active'`)
    .first<{ cnt: number }>();
  return Number(row?.cnt ?? 0);
}

export async function listRecentFeedEntries(
  d1: D1Database,
  limit = 50,
): Promise<PluginSummary[]> {
  const res = await d1
    .prepare(
      `SELECT ${SUMMARY_SELECT}
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active'
       ORDER BY p.latest_published_at DESC
       LIMIT ?`,
    )
    .bind(limit)
    .all<RawSummaryRow>();
  return (res.results ?? []).map(mapRawSummary);
}

export async function listSitemapEntries(
  d1: D1Database,
  limit = 5000,
  offset = 0,
): Promise<Array<{ slug: string; updatedAt: number }>> {
  const res = await d1
    .prepare(
      `SELECT slug, updated_at FROM plugins
       WHERE status = 'active'
       ORDER BY stars DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(limit, offset)
    .all<{ slug: string; updated_at: number }>();

  return (res.results ?? []).map((r) => ({
    slug: r.slug,
    updatedAt: Number(r.updated_at),
  }));
}
