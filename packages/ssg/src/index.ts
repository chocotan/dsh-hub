import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP_CLIENT_SCRIPT } from './client-scripts.js';
import { createSiteUrlHelper, type SsgConfig } from './config.js';
import { loadCatalogFromSqlite } from './data-loader.js';
import { serializeCompactCatalog } from './emit/catalog-json.js';
import {
  buildDshIndexJson,
  buildLatestNewsJson,
  buildLlmsTxt,
  buildNewsRssFeedXml,
  buildNewsSitemapXml,
  buildRobotsTxt,
  buildRssFeedXml,
  buildSitemapXml,
} from './emit/feeds.js';
import { renderCategoryPage } from './render/category.js';
import { preRenderPluginMarkdown, renderPluginDetailPage } from './render/detail.js';
import { GUIDE_CHAPTERS, renderGuideChapterPage, renderGuideHubPage } from './render/guide.js';
import { renderHomePage } from './render/home.js';
import { renderLayout } from './render/layout.js';
import {
  matchRelatedPluginsForArticle,
  renderDailyArchivePage,
  renderDailyDigestPage,
  renderNewsArticlePage,
  renderNewsHubPage,
} from './render/news.js';
import { renderSearchPage } from './render/search.js';
import { renderSubmitPage } from './render/submit.js';
import { collectThemePlugins, renderThemesPage } from './render/themes.js';
import { renderTrustPage } from './render/trust.js';
import { APP_STYLESHEET } from './styles.js';
import type { BuildSummary } from './types.js';

function shortHash(content: string): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 10);
}

function getArg(flag: string, argv = process.argv): string {
  const idx = argv.indexOf(flag);
  if (idx !== -1 && argv[idx + 1] && !argv[idx + 1]!.startsWith('--')) {
    return argv[idx + 1]!.trim();
  }
  return '';
}

function resolveDefaultDbPath(): string {
  const explicit = getArg('--db') || (process.env.DSH_SQLITE_PATH ?? '').trim();
  if (explicit) return resolve(explicit);

  const snapshotDb = resolve('data/catalog.sqlite');
  if (existsSync(snapshotDb)) return snapshotDb;

  const wranglerDir = resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
  if (existsSync(wranglerDir)) {
    const files = readdirSync(wranglerDir)
      .filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')
      .sort();
    if (files.length > 0) return join(wranglerDir, files[0]!);
  }
  throw new Error('No SQLite database found. Pass --db <path> or unpack snapshot to data/catalog.sqlite.');
}

function resolveDefaultConfig(): SsgConfig {
  const githubRepo = (getArg('--github-repo') || process.env.GITHUB_REPO || process.env.GITHUB_REPOSITORY || '').trim();
  const customDomain = (getArg('--custom-domain') || process.env.CUSTOM_DOMAIN || '').trim();

  let siteUrl = (getArg('--site-url') || process.env.SITE_URL || '').trim();
  if (!siteUrl) {
    if (customDomain) {
      siteUrl = `https://${customDomain}`;
    } else if (githubRepo && githubRepo.includes('/')) {
      const [owner, repo] = githubRepo.split('/');
      siteUrl =
        repo?.toLowerCase() === `${owner?.toLowerCase()}.github.io`
          ? `https://${owner}.github.io`
          : `https://${owner}.github.io/${repo}`;
    } else {
      siteUrl = 'https://dsh-plugin-store.github.io';
    }
  }

  const explicitBasePath = getArg('--base-path') || process.env.BASE_PATH;
  const helper = createSiteUrlHelper(siteUrl, explicitBasePath || undefined);

  return {
    siteUrl: helper.siteUrl,
    origin: helper.origin,
    basePath: helper.basePath,
    githubRepo,
    customDomain,
    pvuvSiteId: (process.env.PVUV_SITE_ID ?? '').trim(),
    pvuvScriptUrl: (process.env.PVUV_SCRIPT_URL ?? '').trim(),
    pvuvIngestUrl: (process.env.PVUV_INGEST_URL ?? '').trim(),
    outDir: resolve(getArg('--out') || 'dist'),
    dbPath: resolveDefaultDbPath(),
    publicAssetsDir: resolve(getArg('--public-dir') || 'apps/web/public'),
  };
}

export async function buildStaticSite(config: SsgConfig): Promise<BuildSummary> {
  const startedAt = Date.now();
  const urls = createSiteUrlHelper(config.siteUrl, config.basePath);

  console.log(`[ssg] Loading catalog from ${config.dbPath}...`);
  const catalog = loadCatalogFromSqlite(config.dbPath);
  console.log(
    `[ssg] Loaded ${catalog.totalActive.toLocaleString()} active plugins (${catalog.indexableCount.toLocaleString()} indexable, ${catalog.editorialOverviewCount} v3-editorial) in ${Date.now() - startedAt}ms`,
  );

  // Clean output directory cleanly
  if (existsSync(config.outDir)) {
    rmSync(config.outDir, { recursive: true, force: true });
  }
  mkdirSync(config.outDir, { recursive: true });

  const createdDirs = new Set<string>([config.outDir]);
  let filesWritten = 0;
  let totalBytes = 0;

  const emitFile = (relPath: string, content: string) => {
    const cleanRel = relPath.replace(/^\/+/, '');
    const fullPath = join(config.outDir, cleanRel);
    const dir = dirname(fullPath);
    if (!createdDirs.has(dir)) {
      mkdirSync(dir, { recursive: true });
      createdDirs.add(dir);
    }
    writeFileSync(fullPath, content, 'utf8');
    filesWritten++;
    totalBytes += Buffer.byteLength(content, 'utf8');
  };

  // 1. Copy public static assets (favicon.svg, og-en.png, og-zh.png)
  if (existsSync(config.publicAssetsDir)) {
    for (const fname of readdirSync(config.publicAssetsDir)) {
      const src = join(config.publicAssetsDir, fname);
      const dst = join(config.outDir, fname);
      copyFileSync(src, dst);
      filesWritten++;
    }
  }

  // 2. Emit hashed external CSS & JS
  const cssFile = `/assets/app.${shortHash(APP_STYLESHEET)}.css`;
  const jsFile = `/assets/app.${shortHash(APP_CLIENT_SCRIPT)}.js`;
  emitFile(cssFile, APP_STYLESHEET);
  emitFile(jsFile, APP_CLIENT_SCRIPT);
  const cssHref = urls.withBase(cssFile);
  const jsHref = urls.withBase(jsFile);

  // 3. Emit compact client search JSONs (global EN/ZH + lightweight Top-1000 fast index + per-category)
  const catalogEnJson = serializeCompactCatalog(catalog.plugins, 'en');
  const catalogZhJson = serializeCompactCatalog(catalog.plugins, 'zh');
  const catalogTopEnJson = serializeCompactCatalog(catalog.plugins.slice(0, 1000), 'en');
  const catalogTopZhJson = serializeCompactCatalog(catalog.plugins.slice(0, 1000), 'zh');
  const catalogEnHash = shortHash(catalogEnJson);
  const catalogZhHash = shortHash(catalogZhJson);
  const catalogTopEnHash = shortHash(catalogTopEnJson);
  const catalogTopZhHash = shortHash(catalogTopZhJson);
  emitFile('/data/catalog.en.json', catalogEnJson);
  emitFile('/data/catalog.zh.json', catalogZhJson);
  emitFile('/data/catalog-top.en.json', catalogTopEnJson);
  emitFile('/data/catalog-top.zh.json', catalogTopZhJson);
  const catalogHrefFor = (loc: 'en' | 'zh') =>
    loc === 'zh'
      ? `${urls.withBase('/data/catalog.zh.json')}?v=${catalogZhHash}`
      : `${urls.withBase('/data/catalog.en.json')}?v=${catalogEnHash}`;
  const fastCatalogHrefFor = (loc: 'en' | 'zh') =>
    loc === 'zh'
      ? `${urls.withBase('/data/catalog-top.zh.json')}?v=${catalogTopZhHash}`
      : `${urls.withBase('/data/catalog-top.en.json')}?v=${catalogTopEnHash}`;

  const catJsonHrefMap = new Map<string, string>();
  for (const stat of catalog.categories) {
    const list = catalog.byCategory.get(stat.category) ?? [];
    for (const loc of ['en', 'zh'] as const) {
      const json = serializeCompactCatalog(list, loc);
      const rel = `/data/cat/${stat.category}.${loc}.json`;
      emitFile(rel, json);
      catJsonHrefMap.set(`${stat.category}:${loc}`, `${urls.withBase(rel)}?v=${shortHash(json)}`);
    }
  }

  // Dedicated Themes catalog JSON (all `theme` category + theme/skin-tagged plugins)
  const themePlugins = collectThemePlugins(catalog);
  const themesJsonHrefMap = new Map<'en' | 'zh', string>();
  for (const loc of ['en', 'zh'] as const) {
    const json = serializeCompactCatalog(themePlugins, loc);
    const rel = `/data/themes.${loc}.json`;
    emitFile(rel, json);
    themesJsonHrefMap.set(loc, `${urls.withBase(rel)}?v=${shortHash(json)}`);
  }

  // 4. Emit Home, Search, Submit, Category pages (ZH default at root /, EN at /en/)
  for (const locale of ['zh', 'en'] as const) {
    const prefix = locale === 'zh' ? '' : `${locale}/`;
    const catHref = catalogHrefFor(locale);

    emitFile(
      `${prefix}index.html`,
      renderHomePage({
        locale,
        catalog,
        urls,
        config,
        cssHref,
        jsHref,
        catalogJsonHref: catHref,
        fastCatalogJsonHref: fastCatalogHrefFor(locale),
        themeCount: themePlugins.length,
      }),
    );

    for (const trustKind of ['about', 'privacy', 'terms'] as const) {
      emitFile(
        `${prefix}${trustKind}/index.html`,
        renderTrustPage({
          kind: trustKind,
          locale,
          totalPlugins: catalog.totalActive,
          urls,
          config,
          cssHref,
          jsHref,
        }),
      );
    }

    emitFile(
      `${prefix}themes/index.html`,
      renderThemesPage({
        locale,
        themes: themePlugins,
        urls,
        config,
        cssHref,
        jsHref,
        themesJsonHref: themesJsonHrefMap.get(locale) ?? catHref,
      }),
    );

    emitFile(
      `${prefix}search/index.html`,
      renderSearchPage({
        locale,
        urls,
        config,
        cssHref,
        jsHref,
        catalogJsonHref: catHref,
      }),
    );

    emitFile(
      `${prefix}submit/index.html`,
      renderSubmitPage({
        locale,
        urls,
        config,
        cssHref,
        jsHref,
      }),
    );

    emitFile(
      `${prefix}guide/index.html`,
      renderGuideHubPage({
        locale,
        urls,
        config,
        cssHref,
        jsHref,
      }),
    );

    for (const chapter of GUIDE_CHAPTERS) {
      emitFile(
        `${prefix}guide/${chapter.slug}/index.html`,
        await renderGuideChapterPage({
          locale,
          chapter,
          catalog,
          urls,
          config,
          cssHref,
          jsHref,
        }),
      );
    }

    emitFile(`${prefix}feed.xml`, buildRssFeedXml(catalog, urls, locale));

    for (const stat of catalog.categories) {
      const list = catalog.byCategory.get(stat.category) ?? [];
      const catDataLoc = locale === 'zh' ? 'zh' : 'en';
      emitFile(
        `${prefix}categories/${stat.category}/index.html`,
        renderCategoryPage({
          locale,
          category: stat.category,
          plugins: list,
          urls,
          config,
          cssHref,
          jsHref,
          catCatalogJsonHref: catJsonHrefMap.get(`${stat.category}:${catDataLoc}`) ?? catHref,
        }),
      );
    }
  }

  // 5. Emit all plugin detail pages (ZH at /plugins/..., EN at /en/plugins/...) with pre-rendered markdown reuse
  for (const plugin of catalog.plugins) {
    // Reject unsafe path segments defensively
    if (!plugin.slug || plugin.slug.includes('..')) continue;
    const mdCache = await preRenderPluginMarkdown(plugin);
    const siblings = (catalog.byCategory.get(plugin.category) ?? [])
      .filter((p) => p.id !== plugin.id)
      .slice(0, 6);
    for (const locale of ['zh', 'en'] as const) {
      const prefix = locale === 'zh' ? '' : `${locale}/`;
      const html = renderPluginDetailPage({
        locale,
        plugin,
        mdCache,
        relatedPlugins: siblings,
        urls,
        config,
        cssHref,
        jsHref,
      });
      emitFile(`${prefix}plugins/${plugin.slug}/index.html`, html);
    }
  }

  // 5b. Emit AI News Hub, Standalone News Articles, Daily Digest Issues & News RSS (ZH at /news/..., EN at /en/news/...)
  const digestByDate = new Map(catalog.newsDigests.map((d) => [d.digestDate, d]));
  const articlesByDate = new Map<string, typeof catalog.newsArticles>();
  for (const a of catalog.newsArticles) {
    let arr = articlesByDate.get(a.digestDate);
    if (!arr) {
      arr = [];
      articlesByDate.set(a.digestDate, arr);
    }
    arr.push(a);
  }

  for (const locale of ['zh', 'en'] as const) {
    const prefix = locale === 'zh' ? '' : `${locale}/`;
    emitFile(
      `${prefix}news/index.html`,
      renderNewsHubPage({
        locale,
        articles: catalog.newsArticles,
        digests: catalog.newsDigests,
        urls,
        config,
        cssHref,
        jsHref,
      }),
    );
    emitFile(
      `${prefix}news/daily/index.html`,
      renderDailyArchivePage({
        locale,
        digests: catalog.newsDigests,
        urls,
        config,
        cssHref,
        jsHref,
      }),
    );
    emitFile(`${prefix}news/feed.xml`, buildNewsRssFeedXml(catalog, urls, locale));

    for (let i = 0; i < catalog.newsDigests.length; i++) {
      const digest = catalog.newsDigests[i]!;
      const nextDigest = i > 0 ? catalog.newsDigests[i - 1]! : null;
      const prevDigest = i + 1 < catalog.newsDigests.length ? catalog.newsDigests[i + 1]! : null;
      emitFile(
        `${prefix}news/daily/${digest.digestDate}/index.html`,
        renderDailyDigestPage({
          locale,
          digest,
          prevDigest,
          nextDigest,
          urls,
          config,
          cssHref,
          jsHref,
        }),
      );
    }

    for (const article of catalog.newsArticles) {
      if (!article.slug || article.slug.includes('..') || article.slug.includes('/')) continue;
      const html = await renderNewsArticlePage({
        locale,
        article,
        digest: digestByDate.get(article.digestDate) ?? null,
        sameDayArticles: articlesByDate.get(article.digestDate) ?? [],
        recommendedPlugins: matchRelatedPluginsForArticle(article, catalog.plugins, 4),
        urls,
        config,
        cssHref,
        jsHref,
      });
      emitFile(`${prefix}news/${article.digestDate}/${article.slug}/index.html`, html);
    }
  }
  // 5c. Legacy `/zh/...` compatibility redirects -> clean Chinese default root `/`
  const makeRedirectHtml = (targetPath: string) => {
    const dest = urls.withBase(targetPath);
    const abs = urls.absoluteUrl(targetPath);
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><meta name="robots" content="noindex, follow" /><link rel="canonical" href="${abs}" /><meta http-equiv="refresh" content="0; url=${dest}" /><script>location.replace(${JSON.stringify(dest)}+location.search+location.hash);</script><title>Redirecting…</title></head><body><a href="${dest}">前往中文页面 →</a></body></html>`;
  };
  for (const legacy of ['/', '/themes/', '/guide/', '/news/', '/news/daily/', '/search/', '/submit/']) {
    const outRel = legacy === '/' ? 'zh/index.html' : `zh${legacy}index.html`;
    emitFile(outRel, makeRedirectHtml(legacy));
  }
  emitFile('/data/news-latest.json', buildLatestNewsJson(catalog, urls));

  // Emit self-update manifest for `dsh-store-plugin` clients (zero GitHub API rate limit)
  let storePluginVersion = '0.2.4';
  try {
    const pkgPath = resolve('packages/dsh-plugin/package.json');
    if (existsSync(pkgPath)) {
      const parsed = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string };
      if (parsed.version) storePluginVersion = parsed.version;
    }
  } catch {
    // keep default
  }
  emitFile(
    '/data/plugin-latest.json',
    JSON.stringify(
      {
        name: 'dsh-store-plugin',
        version: storePluginVersion,
        releasedAt: catalog.generatedAtIso,
        tgzUrl:
          'https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz',
        npmName: 'dsh-store-plugin',
        notesZh: '兼容 DSH 0.3.0 路由鉴权（支持 WebServer 预注入 peer 与 connection.authentication 子服务），彻底修复 DSH 0.3.x 下鉴权报 403 问题。',
        notesEn: 'Full DSH 0.3.0 authentication compatibility (honors WebServer-admitted peer and subscribes to connection.authentication), fixing 403 host auth check errors.',
      },
      null,
      2,
    ) + '\n',
  );

  // 6. Emit ecosystem & SEO files (index.json, sitemap.xml, news-sitemap.xml, robots.txt, llms.txt, 404.html, .nojekyll, CNAME)
  emitFile('/index.json', buildDshIndexJson(catalog, urls));
  emitFile('/sitemap.xml', buildSitemapXml(catalog, urls));
  emitFile('/news-sitemap.xml', buildNewsSitemapXml(catalog, urls));
  emitFile('/robots.txt', buildRobotsTxt(urls));
  emitFile('/llms.txt', buildLlmsTxt(catalog, urls));
  emitFile('/.nojekyll', '');
  if (config.customDomain) {
    emitFile('/CNAME', `${config.customDomain}\n`);
  }

  // Friendly 404 page (also seamlessly redirects legacy `/zh/...` deep links to clean root Chinese URLs)
  emitFile(
    '/404.html',
    renderLayout({
      locale: 'zh',
      title: '页面未找到',
      description: '请求的插件或页面不存在。',
      pathWithoutLocale: '/404.html',
      noindex: true,
      cssHref,
      jsHref,
      urls,
      config,
      bodyHtml: `<script>(()=>{const p=location.pathname;if(p==='/zh'||p.startsWith('/zh/')||p==='/ja'||p.startsWith('/ja/')){location.replace((p.slice(3)||'/')+location.search+location.hash);}})();</script>
<div class="panel" style="padding:48px 28px;text-align:center;">
  <h1 style="margin:0 0 12px;font-size:28px;">404 — 页面未找到</h1>
  <p class="sec-text" style="margin:0 0 22px;">该链接可能已迁移或尚未收录。</p>
  <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
    <a class="btn-primary" href="${urls.localizedPath('zh', '/')}">返回首页</a>
    <a class="pill" style="padding:10px 18px;" href="${urls.localizedPath('en', '/')}">English Home</a>
  </div>
</div>`,
    }),
  );

  const durationMs = Date.now() - startedAt;
  const summary: BuildSummary = {
    totalPlugins: catalog.totalActive,
    indexablePlugins: catalog.indexableCount,
    editorialOverviews: catalog.editorialOverviewCount,
    filesWritten,
    totalBytes,
    durationMs,
    cssFile,
    catalogEnBytes: Buffer.byteLength(catalogEnJson, 'utf8'),
    catalogZhBytes: Buffer.byteLength(catalogZhJson, 'utf8'),
  };

  console.log(
    `[ssg] Build complete in ${(durationMs / 1000).toFixed(2)}s | files=${filesWritten.toLocaleString()} | size=${(totalBytes / 1048576).toFixed(2)} MB | siteUrl=${urls.siteUrl}`,
  );
  console.log(
    `[ssg] Catalog JSON: en=${(summary.catalogEnBytes / 1048576).toFixed(2)} MB, zh=${(summary.catalogZhBytes / 1048576).toFixed(2)} MB`,
  );

  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const cfg = resolveDefaultConfig();
  buildStaticSite(cfg).catch((err) => {
    console.error('[ssg] Build FAILED:', err);
    process.exit(1);
  });
}
