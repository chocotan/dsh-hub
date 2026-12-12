import Database from 'better-sqlite3';
import {
  DSH_PRIMARY_CATEGORIES,
  isDshPrimaryCategory,
  isIndexablePlugin,
  OVERVIEW_PROMPT_VERSION,
  type Capability,
  type Category,
  type ConfigSchemaItem,
  type ReadmeLang,
  type Runtime,
} from '@dsh/core';
import type {
  CategoryStat,
  SsgCatalogData,
  SsgInsightRecord,
  SsgPluginRecord,
  SsgReadmeRecord,
  SsgSourceRecord,
  SsgVersionRecord,
} from './types.js';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface RawPluginRow {
  id: string;
  slug: string;
  display_name: string;
  search_key: string;
  owner: string | null;
  repo: string | null;
  subpath: string | null;
  repo_url: string | null;
  description: string | null;
  license: string | null;
  default_branch: string | null;
  stars: number | null;
  forks: number | null;
  weekly_downloads: number | null;
  latest_version: string | null;
  latest_published_at: number | null;
  ai_status: string | null;
  created_at: number | null;
  updated_at: number | null;
}

interface RawSourceRow {
  plugin_id: string;
  source_type: string;
  external_id: string;
  external_url: string;
}

interface RawInsightRow {
  plugin_id: string;
  prompt_version: string | null;
  category: string | null;
  tags_json: string | null;
  tldr_zh: string | null;
  tldr_en: string | null;
  tldr_ja: string | null;
  overview_zh: string | null;
  overview_en: string | null;
  overview_ja: string | null;
  capabilities_json: string | null;
  updated_at: number | null;
}

interface RawReadmeRow {
  plugin_id: string;
  lang: string;
  content_md: string;
  is_translated: number;
  updated_at: number;
}

interface RawVersionRow {
  plugin_id: string;
  version: string;
  semver_num: number;
  is_prerelease: number;
  published_at: number | null;
  runtime: string | null;
  harness_compat: string | null;
  package_verified: number;
  install_snippets_json: string | null;
  config_schema_json: string | null;
  release_notes: string | null;
}

/**
 * Loads the complete active plugin catalog from a single SQLite file in 5 bulk queries
 * (<200ms for 15,500+ plugins), ordered deterministically by stars DESC, weekly_downloads DESC.
 */
export function loadCatalogFromSqlite(dbPath: string): SsgCatalogData {
  const db = new Database(dbPath, { readonly: true });
  try {
    const rawPlugins = db
      .prepare(
        `SELECT id, slug, display_name, search_key, owner, repo, subpath, repo_url,
                description, license, default_branch, stars, forks, weekly_downloads,
                latest_version, latest_published_at, ai_status, created_at, updated_at
         FROM plugins
         WHERE status = 'active'
         ORDER BY stars DESC, weekly_downloads DESC, COALESCE(latest_published_at, updated_at) DESC, slug ASC`,
      )
      .all() as RawPluginRow[];

    const sourcesByPlugin = new Map<string, SsgSourceRecord[]>();
    for (const row of db
      .prepare(`SELECT plugin_id, source_type, external_id, external_url FROM plugin_sources`)
      .all() as RawSourceRow[]) {
      let arr = sourcesByPlugin.get(row.plugin_id);
      if (!arr) {
        arr = [];
        sourcesByPlugin.set(row.plugin_id, arr);
      }
      arr.push({
        sourceType: row.source_type,
        externalId: row.external_id,
        externalUrl: row.external_url,
      });
    }

    const insightByPlugin = new Map<string, SsgInsightRecord>();
    for (const row of db
      .prepare(
        `SELECT plugin_id, prompt_version, category, tags_json,
                tldr_zh, tldr_en, tldr_ja, overview_zh, overview_en, overview_ja,
                capabilities_json, updated_at
         FROM plugin_insights`,
      )
      .all() as RawInsightRow[]) {
      const cat = (row.category && isDshPrimaryCategory(row.category) ? row.category : (row.category as Category | null)) ?? 'other';
      insightByPlugin.set(row.plugin_id, {
        promptVersion: row.prompt_version ?? '',
        category: cat,
        tags: safeJsonParse<string[]>(row.tags_json, []),
        tldrZh: row.tldr_zh ?? '',
        tldrEn: row.tldr_en ?? '',
        tldrJa: row.tldr_ja ?? null,
        overviewZh: row.overview_zh?.trim() ? row.overview_zh : null,
        overviewEn: row.overview_en?.trim() ? row.overview_en : null,
        overviewJa: row.overview_ja?.trim() ? row.overview_ja : null,
        capabilities: safeJsonParse<Capability[]>(row.capabilities_json, []),
        updatedAt: row.updated_at ?? 0,
      });
    }

    const readmesByPlugin = new Map<string, Partial<Record<ReadmeLang, SsgReadmeRecord>>>();
    for (const row of db
      .prepare(`SELECT plugin_id, lang, content_md, is_translated, updated_at FROM plugin_readmes`)
      .all() as RawReadmeRow[]) {
      if (!row.content_md || !row.content_md.trim()) continue;
      if (row.lang !== 'en' && row.lang !== 'zh-CN' && row.lang !== 'ja') continue;
      let map = readmesByPlugin.get(row.plugin_id);
      if (!map) {
        map = {};
        readmesByPlugin.set(row.plugin_id, map);
      }
      map[row.lang] = {
        lang: row.lang,
        contentMd: row.content_md,
        isTranslated: row.is_translated === 1,
        updatedAt: row.updated_at,
      };
    }

    const versionsByPlugin = new Map<string, SsgVersionRecord[]>();
    for (const row of db
      .prepare(
        `SELECT plugin_id, version, semver_num, is_prerelease, published_at,
                runtime, harness_compat, package_verified,
                install_snippets_json, config_schema_json, release_notes
         FROM plugin_versions
         ORDER BY semver_num DESC, published_at DESC`,
      )
      .all() as RawVersionRow[]) {
      let arr = versionsByPlugin.get(row.plugin_id);
      if (!arr) {
        arr = [];
        versionsByPlugin.set(row.plugin_id, arr);
      }
      if (arr.length >= 12) continue;
      arr.push({
        version: row.version,
        semverNum: row.semver_num,
        isPrerelease: row.is_prerelease === 1,
        publishedAt: row.published_at ?? null,
        runtime: (row.runtime as Runtime | null) ?? 'node',
        harnessCompat: row.harness_compat ?? null,
        packageVerified: row.package_verified === 1,
        installSnippets: safeJsonParse<Record<string, string>>(row.install_snippets_json, {}),
        configSchema: safeJsonParse<ConfigSchemaItem[]>(row.config_schema_json, []),
        releaseNotes: row.release_notes?.trim() ? row.release_notes : null,
      });
    }

    const byCategory = new Map<Category, SsgPluginRecord[]>();
    for (const c of DSH_PRIMARY_CATEGORIES) {
      byCategory.set(c, []);
    }

    const plugins: SsgPluginRecord[] = [];
    let indexableCount = 0;
    let editorialOverviewCount = 0;

    for (const row of rawPlugins) {
      const sources = sourcesByPlugin.get(row.id) ?? [];
      const insights = insightByPlugin.get(row.id) ?? null;
      const readmes = readmesByPlugin.get(row.id) ?? {};
      const versions = versionsByPlugin.get(row.id) ?? [];

      const npmSrc = sources.find((s) => s.sourceType === 'npm');
      const ghSrc = sources.find((s) => s.sourceType === 'github');
      const category: Category = insights?.category ?? 'other';
      const stars = row.stars ?? 0;
      const weeklyDownloads = row.weekly_downloads ?? 0;
      const hasEditorialOverview = Boolean(
        insights &&
          insights.promptVersion === OVERVIEW_PROMPT_VERSION &&
          (insights.overviewZh || insights.overviewEn),
      );
      const isIndexable = isIndexablePlugin({
        stars,
        weeklyDownloads,
        hasEditorialOverview,
      });

      if (isIndexable) indexableCount++;
      if (hasEditorialOverview) editorialOverviewCount++;

      const rec: SsgPluginRecord = {
        id: row.id,
        slug: row.slug,
        displayName: row.display_name,
        searchKey: row.search_key,
        owner: row.owner ?? null,
        repo: row.repo ?? null,
        subpath: row.subpath ?? '',
        repoUrl: row.repo_url ?? ghSrc?.externalUrl ?? null,
        description: row.description ?? null,
        license: row.license ?? null,
        defaultBranch: row.default_branch || 'main',
        stars,
        forks: row.forks ?? 0,
        weeklyDownloads,
        latestVersion: row.latest_version ?? versions[0]?.version ?? null,
        latestPublishedAt: row.latest_published_at ?? versions[0]?.publishedAt ?? null,
        aiStatus: row.ai_status ?? 'ready',
        createdAt: row.created_at ?? 0,
        updatedAt: row.updated_at ?? 0,
        npmPackageName: npmSrc?.externalId ?? null,
        npmUrl: npmSrc?.externalUrl ?? null,
        githubUrl: ghSrc?.externalUrl ?? row.repo_url ?? null,
        category,
        hasEditorialOverview,
        isIndexable,
        sources,
        versions,
        insights,
        readmes,
      };

      plugins.push(rec);
      let catArr = byCategory.get(category);
      if (!catArr) {
        catArr = [];
        byCategory.set(category, catArr);
      }
      catArr.push(rec);
    }

    const categories: CategoryStat[] = [];
    for (const c of DSH_PRIMARY_CATEGORIES) {
      const count = byCategory.get(c)?.length ?? 0;
      if (count > 0) categories.push({ category: c, count });
    }
    for (const [c, list] of byCategory.entries()) {
      if (!isDshPrimaryCategory(c) && list.length > 0) {
        categories.push({ category: c, count: list.length });
      }
    }
    categories.sort((a, b) => b.count - a.count);

    return {
      plugins,
      categories,
      byCategory,
      totalActive: plugins.length,
      indexableCount,
      editorialOverviewCount,
      generatedAtIso: new Date().toISOString(),
    };
  } finally {
    db.close();
  }
}
