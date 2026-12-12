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
  AiNewsCategory,
  CategoryStat,
  SsgCatalogData,
  SsgInsightRecord,
  SsgNewsArticle,
  SsgNewsDigest,
  SsgNewsImage,
  SsgNewsSourceRef,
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
      const hasBakedReadme = Object.values(readmes).some(
        (r) => Boolean(r && r.contentMd.trim().length > 300),
      );
      const isIndexable = isIndexablePlugin({
        stars,
        weeklyDownloads,
        hasEditorialOverview,
        hasBakedReadme,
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

    // Load standalone AI news articles & daily digest issues if tables exist
    const newsArticles: SsgNewsArticle[] = [];
    const newsDigests: SsgNewsDigest[] = [];
    const hasNewsTables = Boolean(
      db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'ai_news_articles'`).get(),
    );
    if (hasNewsTables) {
      interface RawArticleRow {
        id: string;
        digest_date: string;
        slug: string;
        rank: number;
        category: string;
        title_zh: string;
        title_en: string;
        excerpt_zh: string;
        excerpt_en: string;
        takeaway_zh: string;
        takeaway_en: string;
        content_zh_md: string;
        content_en_md: string;
        tags_json: string;
        source_name: string;
        source_url: string;
        related_sources_json: string;
        cover_image_url?: string | null;
        images_json?: string | null;
        heat_score: number;
        published_at: number;
        created_at: number;
        updated_at: number;
      }
      const validNewsCats = new Set<AiNewsCategory>(['llm', 'av-multimodal', 'ai-company', 'industry']);
      const byDate = new Map<string, SsgNewsArticle[]>();
      for (const r of db
        .prepare(`SELECT * FROM ai_news_articles ORDER BY digest_date DESC, rank ASC`)
        .all() as RawArticleRow[]) {
        const cat: AiNewsCategory = validNewsCats.has(r.category as AiNewsCategory)
          ? (r.category as AiNewsCategory)
          : 'industry';
        const article: SsgNewsArticle = {
          id: r.id,
          digestDate: r.digest_date,
          slug: r.slug,
          rank: r.rank,
          category: cat,
          titleZh: r.title_zh,
          titleEn: r.title_en,
          excerptZh: r.excerpt_zh,
          excerptEn: r.excerpt_en,
          takeawayZh: r.takeaway_zh,
          takeawayEn: r.takeaway_en,
          contentZhMd: r.content_zh_md,
          contentEnMd: r.content_en_md,
          tags: safeJsonParse<string[]>(r.tags_json, []),
          sourceName: r.source_name,
          sourceUrl: r.source_url,
          relatedSources: safeJsonParse<SsgNewsSourceRef[]>(r.related_sources_json, []),
          coverImageUrl: r.cover_image_url?.trim() || null,
          images: safeJsonParse<SsgNewsImage[]>(r.images_json, []).filter(
            (img): img is SsgNewsImage => Boolean(img && typeof img.url === 'string' && /^https?:\/\//i.test(img.url)),
          ),
          heatScore: r.heat_score ?? 50,
          publishedAt: r.published_at ?? r.created_at ?? 0,
          createdAt: r.created_at ?? 0,
          updatedAt: r.updated_at ?? 0,
        };
        newsArticles.push(article);
        let list = byDate.get(article.digestDate);
        if (!list) {
          list = [];
          byDate.set(article.digestDate, list);
        }
        list.push(article);
      }

      const hasDigests = Boolean(
        db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'ai_news_digests'`).get(),
      );
      if (hasDigests) {
        interface RawDigestRow {
          digest_date: string;
          issue_number: number;
          title_zh: string;
          title_en: string;
          intro_zh: string;
          intro_en: string;
          trends_zh_json: string;
          trends_en_json: string;
          article_ids_json: string;
          article_count: number;
          created_at: number;
          updated_at: number;
        }
        for (const r of db
          .prepare(`SELECT * FROM ai_news_digests ORDER BY digest_date DESC`)
          .all() as RawDigestRow[]) {
          const articlesForDate = byDate.get(r.digest_date) ?? [];
          newsDigests.push({
            digestDate: r.digest_date,
            issueNumber: r.issue_number,
            titleZh: r.title_zh,
            titleEn: r.title_en,
            introZh: r.intro_zh,
            introEn: r.intro_en,
            trendsZh: safeJsonParse<string[]>(r.trends_zh_json, []),
            trendsEn: safeJsonParse<string[]>(r.trends_en_json, []),
            articleIds: safeJsonParse<string[]>(r.article_ids_json, []),
            articleCount: r.article_count || articlesForDate.length,
            articles: articlesForDate,
            createdAt: r.created_at ?? 0,
            updatedAt: r.updated_at ?? 0,
          });
        }
      }
    }

    return {
      plugins,
      categories,
      byCategory,
      totalActive: plugins.length,
      indexableCount,
      editorialOverviewCount,
      newsArticles,
      newsDigests,
      generatedAtIso: new Date().toISOString(),
    };
  } finally {
    db.close();
  }
}
