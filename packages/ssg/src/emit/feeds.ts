import { DSH_PRIMARY_CATEGORIES, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { GUIDE_CHAPTERS, guidePath } from '../render/guide.js';
import { articlePath, digestPath } from '../render/news.js';
import { pickLocalizedTldr } from '../render/table.js';
import type { SsgCatalogData } from '../types.js';

/**
 * Emits DSH 0.2.1+ Format-1 `/index.json` catalog (compatible with `dsh plugin` and `packages/dsh-plugin`).
 */
export function buildDshIndexJson(catalog: SsgCatalogData, urls: SiteUrlHelper): string {
  const enDict = getDictionary('en');
  const zhDict = getDictionary('zh');
  const categoriesMeta: Record<string, { title: { en: string; zh: string } }> = {};
  for (const cat of [...DSH_PRIMARY_CATEGORIES, 'other'] as const) {
    categoriesMeta[cat] = {
      title: {
        en: enDict.categoryLabels[cat] ?? cat,
        zh: zhDict.categoryLabels[cat] ?? cat,
      },
    };
  }

  const plugins = catalog.plugins
    .filter((p) => Boolean(p.npmPackageName && p.latestVersion))
    .slice(0, 2000)
    .map((p) => ({
      name: p.npmPackageName!,
      title: p.displayName,
      description: {
        en: p.insights?.tldrEn || p.description || '',
        zh: p.insights?.tldrZh || p.description || '',
      },
      homepage: urls.absoluteLocalizedUrl('zh', `/plugins/${p.slug}/`),
      ...(p.repoUrl ? { repository: { url: p.repoUrl } } : {}),
      metadata: {
        category: p.category,
        keywords: p.insights?.tags ?? [],
        labels: [],
        sortKeys: {},
      },
      versions: [
        {
          version: p.latestVersion!,
          publishTimestamp: p.latestPublishedAt ?? Math.floor(Date.now() / 1000),
          source: { type: 'npm' },
          engines: p.versions[0]?.harnessCompat ? { dsh: p.versions[0].harnessCompat } : {},
        },
      ],
    }));

  return (
    JSON.stringify({
      format: 1,
      title: {
        en: 'DSH Plugin Registry',
        zh: 'DSH 插件注册表',
      },
      description: {
        en: 'Community DeepSeek Harness (dsh) plugins discovered from npm and GitHub.',
        zh: '聚合 npm 官方库与 GitHub 的 DeepSeek Harness (dsh) 插件注册表。',
      },
      metadata: {
        categories: categoriesMeta,
        labels: {},
        sortKeys: {},
      },
      plugins,
    }) + '\n'
  );
}

/**
 * Emits `/sitemap.xml` gated by `isIndexablePlugin` so Google crawl budget concentrates
 * on high-signal plugins (~1,264+ × 2 locales + homepages + 23 categories).
 */
export function buildSitemapXml(catalog: SsgCatalogData, urls: SiteUrlHelper): string {
  const today = catalog.generatedAtIso.slice(0, 10);
  const entries: string[] = [];

  const pushUrl = (
    loc: string,
    alternates: Array<{ hreflang: string; href: string }>,
    lastmod: string,
    changefreq: string,
    priority: string,
  ) => {
    const altXml = alternates
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${escHtml(a.href)}" />`)
      .join('\n');
    entries.push(`  <url>
    <loc>${escHtml(loc)}</loc>
${altXml}
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`);
  };

  // Homepages (ZH default at /, EN at /en/)
  const homeAlts = urls.buildHreflangLinks('/', ['zh', 'en']);
  for (const loc of ['zh', 'en'] as const) {
    pushUrl(urls.absoluteLocalizedUrl(loc, '/'), homeAlts, today, 'daily', '1.0');
  }

  // Dedicated DSH Theme Store (/themes/, /en/themes/)
  const themesAlts = urls.buildHreflangLinks('/themes/', ['zh', 'en']);
  for (const loc of ['zh', 'en'] as const) {
    pushUrl(urls.absoluteLocalizedUrl(loc, '/themes/'), themesAlts, today, 'daily', '0.92');
  }

  // DeepSeek Harness Practical Guide Hub & Evergreen Chapters (ZH, EN)
  const guideHubAlts = urls.buildHreflangLinks('/guide/', ['zh', 'en']);
  for (const loc of ['zh', 'en'] as const) {
    pushUrl(urls.absoluteLocalizedUrl(loc, '/guide/'), guideHubAlts, today, 'weekly', '0.9');
  }
  for (const ch of GUIDE_CHAPTERS) {
    const gp = guidePath(ch.slug);
    const alts = urls.buildHreflangLinks(gp, ['zh', 'en']);
    for (const loc of ['zh', 'en'] as const) {
      pushUrl(urls.absoluteLocalizedUrl(loc, gp), alts, today, 'weekly', '0.88');
    }
  }

  // Category pages (ZH, EN) — skip `theme` because dedicated `/themes/` is its canonical hub
  for (const cat of catalog.categories) {
    if (cat.category === 'theme') continue;
    const p = `/categories/${cat.category}/`;
    const alts = urls.buildHreflangLinks(p, ['zh', 'en']);
    for (const loc of ['zh', 'en'] as const) {
      pushUrl(urls.absoluteLocalizedUrl(loc, p), alts, today, 'daily', '0.85');
    }
  }

  // AI News Hub, Daily Digest Archive, Daily Issues & Standalone News Articles (ZH, EN)
  const newsHubAlts = urls.buildHreflangLinks('/news/', ['zh', 'en']);
  const dailyIdxAlts = urls.buildHreflangLinks('/news/daily/', ['zh', 'en']);
  for (const loc of ['zh', 'en'] as const) {
    pushUrl(urls.absoluteLocalizedUrl(loc, '/news/'), newsHubAlts, today, 'daily', '0.9');
    pushUrl(urls.absoluteLocalizedUrl(loc, '/news/daily/'), dailyIdxAlts, today, 'daily', '0.85');
  }
  for (const d of catalog.newsDigests) {
    const p = digestPath(d.digestDate);
    const alts = urls.buildHreflangLinks(p, ['zh', 'en']);
    for (const loc of ['zh', 'en'] as const) {
      pushUrl(urls.absoluteLocalizedUrl(loc, p), alts, d.digestDate, 'weekly', '0.85');
    }
  }
  for (const a of catalog.newsArticles) {
    const p = articlePath(a);
    const alts = urls.buildHreflangLinks(p, ['zh', 'en']);
    for (const loc of ['zh', 'en'] as const) {
      pushUrl(urls.absoluteLocalizedUrl(loc, p), alts, a.digestDate, 'weekly', '0.8');
    }
  }

  // Indexable high-signal plugins with substantive baked content (ZH, EN)
  for (const p of catalog.plugins) {
    if (!p.isIndexable) continue;
    const encoded = p.slug
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    const path = `/plugins/${encoded}/`;
    const alts = urls.buildHreflangLinks(path, ['zh', 'en']);
    const lastmod = p.updatedAt ? new Date(p.updatedAt * 1000).toISOString().slice(0, 10) : today;
    const prio = p.hasEditorialOverview ? '0.8' : '0.7';
    for (const loc of ['zh', 'en'] as const) {
      pushUrl(urls.absoluteLocalizedUrl(loc, path), alts, lastmod, 'weekly', prio);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
}

export function buildRobotsTxt(urls: SiteUrlHelper): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /search/',
    'Disallow: /en/search/',
    '',
    `Sitemap: ${urls.absoluteUrl('/sitemap.xml')}`,
    `Sitemap: ${urls.absoluteUrl('/news-sitemap.xml')}`,
    '',
  ].join('\n');
}

/**
 * Emits Google News Sitemap (`/news-sitemap.xml`) following Google's official News Sitemap spec:
 * includes standalone AI news articles from the latest 48 hours (or latest digest date if >48h),
 * with `zh-cn` and `en` `<news:publication>` metadata for rapid Search/Discover indexing.
 */
export function buildNewsSitemapXml(catalog: SsgCatalogData, urls: SiteUrlHelper): string {
  const nowMs = Date.parse(catalog.generatedAtIso) || Date.now();
  const cutoffSec = Math.floor(nowMs / 1000) - 48 * 3600;

  let recent = catalog.newsArticles.filter((a) => (a.publishedAt || a.createdAt || 0) >= cutoffSec);
  if (recent.length === 0 && catalog.newsArticles.length > 0) {
    const latestDate = catalog.newsArticles[0]!.digestDate;
    recent = catalog.newsArticles.filter((a) => a.digestDate === latestDate);
  }

  const entries: string[] = [];
  for (const a of recent.slice(0, 200)) {
    const p = articlePath(a);
    const pubSec = a.publishedAt || a.createdAt || Math.floor(nowMs / 1000);
    const pubIso = new Date(pubSec * 1000).toISOString();

    for (const loc of ['zh', 'en'] as const) {
      const langCode = loc === 'zh' ? 'zh-cn' : 'en';
      const title = loc === 'zh' ? a.titleZh : a.titleEn;
      entries.push(`  <url>
    <loc>${escHtml(urls.absoluteLocalizedUrl(loc, p))}</loc>
    <news:news>
      <news:publication>
        <news:name>DeepSeek Guide</news:name>
        <news:language>${langCode}</news:language>
      </news:publication>
      <news:publication_date>${escHtml(pubIso)}</news:publication_date>
      <news:title>${escHtml(title)}</news:title>
    </news:news>
  </url>`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${entries.join('\n')}
</urlset>
`;
}

export function buildLlmsTxt(catalog: SsgCatalogData, urls: SiteUrlHelper): string {
  const top25 = catalog.plugins.slice(0, 25);
  return [
    '# DeepSeek Guide — DSH Plugin Registry & Daily AI Digest',
    '',
    `> Open static plugin directory and daily AI news publication indexing ${catalog.totalActive.toLocaleString()} verified DeepSeek Harness (dsh.bundle) plugins from npm and GitHub.`,
    '',
    '## Key Endpoints',
    `- Chinese Storefront (中文, Default): ${urls.absoluteLocalizedUrl('zh', '/')}`,
    `- English Storefront (EN): ${urls.absoluteLocalizedUrl('en', '/')}`,
    `- DSH Themes & Skins Store (ZH / EN): ${urls.absoluteLocalizedUrl('zh', '/themes/')} , ${urls.absoluteLocalizedUrl('en', '/themes/')}`,
    `- DeepSeek Harness Practical Guide (ZH / EN): ${urls.absoluteLocalizedUrl('zh', '/guide/')} , ${urls.absoluteLocalizedUrl('en', '/guide/')}`,
    `- AI News Hub (EN / ZH): ${urls.absoluteLocalizedUrl('en', '/news/')} , ${urls.absoluteLocalizedUrl('zh', '/news/')}`,
    `- AI Daily Digest Archive (EN / ZH): ${urls.absoluteLocalizedUrl('en', '/news/daily/')} , ${urls.absoluteLocalizedUrl('zh', '/news/daily/')}`,
    `- AI News RSS (EN / ZH): ${urls.absoluteLocalizedUrl('en', '/news/feed.xml')} , ${urls.absoluteLocalizedUrl('zh', '/news/feed.xml')}`,
    `- DSH 0.2.1+ Format-1 Index Source: ${urls.absoluteUrl('/index.json')}`,
    `- Client Search Catalog (EN / ZH): ${urls.absoluteUrl('/data/catalog.en.json')} , ${urls.absoluteUrl('/data/catalog.zh.json')}`,
    `- RSS Feed (EN / ZH): ${urls.absoluteLocalizedUrl('en', '/feed.xml')} , ${urls.absoluteLocalizedUrl('zh', '/feed.xml')}`,
    `- XML Sitemap: ${urls.absoluteUrl('/sitemap.xml')}`,
    `- Google News Sitemap (48h): ${urls.absoluteUrl('/news-sitemap.xml')}`,
    '',
    '## Install Syntax',
    '- From npm (prebuilt, recommended): `dsh plugin --profile web add <npm-package>`',
    '- From GitHub repository: `dsh plugin --profile web add github:<owner>/<repo>`',
    '- From GitHub monorepo subpath: `dsh plugin --profile web add "github:<owner>/<repo>#path:/<subpath>"`',
    '',
    '## Canonical Categories (23)',
    ...DSH_PRIMARY_CATEGORIES.map(
      (c) => `- ${c}: ${urls.absoluteLocalizedUrl('en', `/categories/${c}/`)} (${urls.absoluteLocalizedUrl('zh', `/categories/${c}/`)})`,
    ),
    '',
    '## Top Indexed Plugins',
    ...top25.map(
      (p) =>
        `- [${p.displayName}](${urls.absoluteLocalizedUrl('en', `/plugins/${p.slug}/`)}) (★ ${p.stars}, ${p.npmPackageName ? `npm: ${p.npmPackageName}` : 'GitHub'}): ${p.insights?.tldrEn || p.description || ''}`,
    ),
    '',
  ].join('\n');
}

export function buildRssFeedXml(catalog: SsgCatalogData, urls: SiteUrlHelper, locale: UiLocale): string {
  const dict = getDictionary(locale);
  const recent = [...catalog.plugins]
    .sort((a, b) => (b.latestPublishedAt ?? b.createdAt) - (a.latestPublishedAt ?? a.createdAt))
    .slice(0, 50);

  const itemsXml = recent
    .map((p) => {
      const link = urls.absoluteLocalizedUrl(locale, `/plugins/${p.slug}/`);
      const pubDate = new Date((p.latestPublishedAt ?? p.updatedAt ?? Math.floor(Date.now() / 1000)) * 1000).toUTCString();
      const desc = pickLocalizedTldr(p, locale) || p.displayName;
      return `  <item>
    <title>${escHtml(p.displayName)}${p.latestVersion ? ` v${escHtml(p.latestVersion)}` : ''}</title>
    <link>${escHtml(link)}</link>
    <guid isPermaLink="true">${escHtml(link)}</guid>
    <pubDate>${pubDate}</pubDate>
    <description>${escHtml(desc)}</description>
  </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${escHtml(dict.siteName)}</title>
  <link>${escHtml(urls.absoluteLocalizedUrl(locale, '/'))}</link>
  <description>${escHtml(dict.heroSubtitle)}</description>
  <lastBuildDate>${new Date(catalog.generatedAtIso).toUTCString()}</lastBuildDate>
${itemsXml}
</channel>
</rss>
`;
}

export function buildNewsRssFeedXml(catalog: SsgCatalogData, urls: SiteUrlHelper, locale: 'en' | 'zh'): string {
  const isZh = locale === 'zh';
  const itemsXml = catalog.newsArticles
    .slice(0, 60)
    .map((a) => {
      const link = urls.absoluteLocalizedUrl(locale, articlePath(a));
      const pubDate = new Date((a.publishedAt || a.createdAt || Math.floor(Date.now() / 1000)) * 1000).toUTCString();
      const title = isZh ? a.titleZh : a.titleEn;
      const desc = isZh ? a.excerptZh : a.excerptEn;
      return `  <item>
    <title>${escHtml(title)}</title>
    <link>${escHtml(link)}</link>
    <guid isPermaLink="true">${escHtml(link)}</guid>
    <pubDate>${pubDate}</pubDate>
    <category>${escHtml(a.category)}</category>
    <description>${escHtml(desc)}</description>
  </item>`;
    })
    .join('\n');

  const channelTitle = isZh
    ? 'DeepSeek Guide · 每日 AI 热点新闻与日报'
    : 'DeepSeek Guide · Daily AI News & Digest';
  const channelDesc = isZh
    ? '每日 10–20 篇 AI 热点深度报道与独立 AI 日报特刊。'
    : '10–20 curated in-depth AI news stories & daily digest issues.';

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${escHtml(channelTitle)}</title>
  <link>${escHtml(urls.absoluteLocalizedUrl(locale, '/news/'))}</link>
  <description>${escHtml(channelDesc)}</description>
  <lastBuildDate>${new Date(catalog.generatedAtIso).toUTCString()}</lastBuildDate>
${itemsXml}
</channel>
</rss>
`;
}

export function buildLatestNewsJson(catalog: SsgCatalogData, urls: SiteUrlHelper): string {
  const latest = catalog.newsDigests[0] ?? null;
  return (
    JSON.stringify(
      {
        generatedAt: catalog.generatedAtIso,
        latestDigest: latest
          ? {
              digestDate: latest.digestDate,
              issueNumber: latest.issueNumber,
              titleZh: latest.titleZh,
              titleEn: latest.titleEn,
              introZh: latest.introZh,
              introEn: latest.introEn,
              trendsZh: latest.trendsZh,
              trendsEn: latest.trendsEn,
              urlZh: urls.absoluteLocalizedUrl('zh', digestPath(latest.digestDate)),
              urlEn: urls.absoluteLocalizedUrl('en', digestPath(latest.digestDate)),
              articleCount: latest.articles.length,
            }
          : null,
        articles: catalog.newsArticles.slice(0, 30).map((a) => ({
          id: a.id,
          digestDate: a.digestDate,
          slug: a.slug,
          rank: a.rank,
          category: a.category,
          titleZh: a.titleZh,
          titleEn: a.titleEn,
          takeawayZh: a.takeawayZh,
          takeawayEn: a.takeawayEn,
          tags: a.tags,
          sourceName: a.sourceName,
          sourceUrl: a.sourceUrl,
          urlZh: urls.absoluteLocalizedUrl('zh', articlePath(a)),
          urlEn: urls.absoluteLocalizedUrl('en', articlePath(a)),
        })),
      },
      null,
      2,
    ) + '\n'
  );
}
