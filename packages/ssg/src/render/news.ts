import { renderSafeMarkdown, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildOgImageUrl } from '../seo.js';
import type { AiNewsCategory, SsgNewsArticle, SsgNewsDigest } from '../types.js';
import { renderLayout } from './layout.js';

export const NEWS_CATEGORY_ORDER: readonly AiNewsCategory[] = [
  'llm',
  'av-multimodal',
  'ai-company',
  'industry',
];

export function getNewsCategoryLabel(cat: AiNewsCategory, locale: UiLocale): string {
  if (locale === 'zh') {
    const zh: Record<AiNewsCategory, string> = {
      llm: 'LLM 大模型',
      'av-multimodal': '音视频与多模态',
      'ai-company': 'AI 公司与资本',
      industry: 'AI 业界与生态',
    };
    return zh[cat];
  }
  const en: Record<AiNewsCategory, string> = {
    llm: 'LLMs & Models',
    'av-multimodal': 'Audio, Video & Multimodal',
    'ai-company': 'AI Companies & Funding',
    industry: 'AI Industry & Ecosystem',
  };
  return en[cat];
}

export function articlePath(article: Pick<SsgNewsArticle, 'digestDate' | 'slug'>): string {
  return `/news/${article.digestDate}/${encodeURIComponent(article.slug)}/`;
}

export function digestPath(digestDate: string): string {
  return `/news/daily/${digestDate}/`;
}

function estimateReadMinutes(text: string, locale: UiLocale): number {
  const len = text.trim().length;
  if (locale === 'zh') return Math.max(1, Math.round(len / 420));
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 220));
}

/**
 * 1. AI News Hub (`/zh/news/` & `/news/`):
 *    - Featured Latest Daily AI Digest banner
 *    - Filterable feed of all standalone deeply rewritten articles
 */
export function renderNewsHubPage(params: {
  locale: UiLocale;
  articles: readonly SsgNewsArticle[];
  digests: readonly SsgNewsDigest[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, articles, digests, urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);
  const isZh = locale === 'zh';
  const latestDigest = digests[0] ?? null;

  const catCounts: Record<AiNewsCategory, number> = {
    llm: 0,
    'av-multimodal': 0,
    'ai-company': 0,
    industry: 0,
  };
  for (const a of articles) catCounts[a.category]++;

  const fullTitle = isZh
    ? '每日 AI 热点新闻与深度解读 — LLM 大模型、音视频多模态与行业动态 | DeepSeek Guide'
    : 'Daily AI News & Deep Analysis — LLMs, Video/Audio Models & AI Industry | DeepSeek Guide';
  const description = isZh
    ? '每日精选 10–20 篇深度洗稿的全球 AI 热点独立报道，覆盖 LLM 大模型、音视频多模态模型、AI 公司融资与业界趋势，并附每日一期 AI 日报汇总。'
    : '10–20 deeply rewritten standalone AI news articles every day covering LLMs, audio/video multimodal models, AI companies, and industry trends, paired with a Daily AI Digest.';

  const digestBannerHtml = latestDigest
    ? `<section class="panel digest-spotlight">
  <div class="digest-spotlight-top">
    <span class="pill pill-accent mono">${isZh ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `AI Daily Digest · Issue #${latestDigest.issueNumber}`}</span>
    <span class="mono muted">${escHtml(latestDigest.digestDate)} · ${latestDigest.articleCount} ${isZh ? '篇深度报道' : 'articles'}</span>
  </div>
  <h2><a href="${escHtml(urls.localizedPath(locale, digestPath(latestDigest.digestDate)))}">${escHtml(isZh ? latestDigest.titleZh : latestDigest.titleEn)}</a></h2>
  <p class="sec-text">${escHtml(isZh ? latestDigest.introZh : latestDigest.introEn)}</p>
  <div class="digest-spotlight-actions">
    <a class="btn-primary digest-cta" href="${escHtml(urls.localizedPath(locale, digestPath(latestDigest.digestDate)))}">${isZh ? `阅读第 ${latestDigest.issueNumber} 期 AI 日报 →` : `Read Issue #${latestDigest.issueNumber} Digest →`}</a>
    <a class="pill" style="padding:8px 14px;" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${isZh ? `全部往期日报 (${digests.length})` : `All Daily Issues (${digests.length})`}</a>
    <a class="pill" style="padding:8px 14px;" href="${escHtml(urls.localizedPath(locale, '/news/feed.xml'))}">RSS</a>
  </div>
</section>`
    : '';

  const cardsHtml =
    articles.length === 0
      ? `<div class="empty-state muted">${isZh ? '暂无 AI 新闻文章。' : 'No AI news articles yet.'}</div>`
      : `<div class="news-grid" data-news-list>
${articles
  .map((a) => {
    const href = urls.localizedPath(locale, articlePath(a));
    const title = isZh ? a.titleZh : a.titleEn;
    const excerpt = isZh ? a.excerptZh : a.excerptEn;
    const takeaway = isZh ? a.takeawayZh : a.takeawayEn;
    const catLabel = getNewsCategoryLabel(a.category, locale);
    return `<article class="panel news-card" data-news-cat="${a.category}">
  <div class="news-card-meta mono">
    <span class="pill pill-accent">${escHtml(catLabel)}</span>
    <span class="muted">${escHtml(a.digestDate)} · ${escHtml(a.sourceName)}</span>
  </div>
  <h3 class="news-card-title"><a href="${escHtml(href)}">${escHtml(title)}</a></h3>
  <p class="news-card-excerpt sec-text">${escHtml(excerpt)}</p>
  <div class="news-card-takeaway"><strong>${isZh ? '核心看点：' : 'Key takeaway: '}</strong>${escHtml(takeaway)}</div>
  <div class="news-card-foot">
    <div class="tag-row">${a.tags
      .slice(0, 4)
      .map((t) => `<span class="pill">#${escHtml(t)}</span>`)
      .join('')}</div>
    <a class="link mono" style="font-size:12.5px;white-space:nowrap;" href="${escHtml(href)}">${isZh ? '阅读全文 →' : 'Read article →'}</a>
  </div>
</article>`;
  })
  .join('\n')}
</div>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: isZh ? 'AI 热点新闻' : 'AI News',
    description,
    url: urls.absoluteLocalizedUrl(locale, '/news/'),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: Math.min(articles.length, 30),
      itemListElement: articles.slice(0, 30).map((a, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: isZh ? a.titleZh : a.titleEn,
        url: urls.absoluteLocalizedUrl(locale, articlePath(a)),
      })),
    },
  };

  const bodyHtml = `
<nav class="page-breadcrumb mono" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(dict.aiNews)}</span>
</nav>

<div class="page-header">
  <div>
    <h1>${isZh ? 'AI 热点新闻' : 'AI News'} <span class="pill pill-accent" style="vertical-align:middle;margin-left:8px;">${articles.length}</span></h1>
    <p>${escHtml(description)}</p>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
    <a class="pill" style="padding:6px 12px;" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${escHtml(dict.aiDailyDigest)} (${digests.length})</a>
    <a class="pill" style="padding:6px 12px;" href="${escHtml(urls.localizedPath(locale, '/news/feed.xml'))}">News RSS</a>
  </div>
</div>

${digestBannerHtml}

<div data-news-filter-root>
  <div class="cat-strip" style="margin-bottom:20px;" aria-label="News categories">
    <button type="button" class="cat-pill active" data-news-filter="all">
      <span>${escHtml(dict.allLabel)}</span>
      <span class="mono muted">${articles.length}</span>
    </button>
    ${NEWS_CATEGORY_ORDER.map(
      (cat) => `<button type="button" class="cat-pill" data-news-filter="${cat}">
      <span>${escHtml(getNewsCategoryLabel(cat, locale))}</span>
      <span class="mono muted">${catCounts[cat]}</span>
    </button>`,
    ).join('\n')}
  </div>

  ${cardsHtml}
</div>`;

  return renderLayout({
    locale,
    title: dict.aiNews,
    fullTitle,
    description,
    keywords: isZh
      ? 'AI新闻,大模型新闻,LLM资讯,音视频模型,AI日报,DeepSeek,OpenAI,Anthropic'
      : 'AI news,LLM news,multimodal AI,AI video models,AI daily digest,DeepSeek,OpenAI',
    pathWithoutLocale: '/news/',
    hreflangLocales: ['en', 'zh'],
    jsonLd,
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}

/**
 * 2. Standalone Deeply Rewritten News Article Page (`/zh/news/YYYY-MM-DD/<slug>/` & `/news/YYYY-MM-DD/<slug>/`)
 */
export async function renderNewsArticlePage(params: {
  locale: UiLocale;
  article: SsgNewsArticle;
  digest: SsgNewsDigest | null;
  sameDayArticles: readonly SsgNewsArticle[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): Promise<string> {
  const { locale, article, digest, sameDayArticles, urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);
  const isZh = locale === 'zh';
  const title = isZh ? article.titleZh : article.titleEn;
  const excerpt = isZh ? article.excerptZh : article.excerptEn;
  const takeaway = isZh ? article.takeawayZh : article.takeawayEn;
  const contentMd = isZh ? article.contentZhMd : article.contentEnMd;
  const contentHtml = await renderSafeMarkdown(contentMd);
  const catLabel = getNewsCategoryLabel(article.category, locale);
  const readMins = estimateReadMinutes(contentMd, locale);
  const relPath = articlePath(article);
  const canonicalUrl = urls.absoluteLocalizedUrl(locale, relPath);
  const ogImg = buildOgImageUrl(urls, locale);

  const publishedIso = new Date((article.publishedAt || article.createdAt) * 1000).toISOString();
  const modifiedIso = new Date((article.updatedAt || article.createdAt) * 1000).toISOString();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'NewsArticle',
        headline: title,
        description: excerpt,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        image: [ogImg],
        datePublished: publishedIso,
        dateModified: modifiedIso,
        inLanguage: isZh ? 'zh-CN' : 'en',
        articleSection: catLabel,
        keywords: article.tags.join(', '),
        author: {
          '@type': 'Organization',
          name: 'DeepSeek Guide Editorial',
          url: urls.siteUrl,
        },
        publisher: {
          '@type': 'Organization',
          name: dict.siteName,
          url: urls.siteUrl,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: dict.siteName, item: urls.absoluteLocalizedUrl(locale, '/') },
          { '@type': 'ListItem', position: 2, name: dict.aiNews, item: urls.absoluteLocalizedUrl(locale, '/news/') },
          { '@type': 'ListItem', position: 3, name: title, item: canonicalUrl },
        ],
      },
    ],
  };

  const peers = sameDayArticles.filter((a) => a.id !== article.id).slice(0, 6);

  const bodyHtml = `
<article class="news-article-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${escHtml(article.digestDate)}</span>
  </nav>

  <header class="plate panel">
    <div class="plate-top">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="pill pill-accent">${escHtml(catLabel)}</span>
        <span class="mono muted" style="font-size:12px;">${escHtml(article.digestDate)} · ${readMins} ${isZh ? '分钟阅读' : 'min read'}</span>
      </div>
      ${
        digest
          ? `<a class="ext-link mono" href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${isZh ? `收录于 AI 日报 #${digest.issueNumber} →` : `Featured in Digest #${digest.issueNumber} →`}</a>`
          : ''
      }
    </div>

    <h1 class="news-article-h1">${escHtml(title)}</h1>
    <p class="plate-desc">${escHtml(excerpt)}</p>

    <div class="takeaway-box">
      <div class="takeaway-label mono">${isZh ? '核心看点' : 'KEY TAKEAWAY'}</div>
      <p>${escHtml(takeaway)}</p>
    </div>

    ${
      article.tags.length > 0
        ? `<div class="tag-row" style="margin-top:14px;">${article.tags
            .map((t) => `<span class="pill">#${escHtml(t)}</span>`)
            .join('')}</div>`
        : ''
    }
  </header>

  <div class="panel news-article-body">
    <div class="prose">${contentHtml}</div>

    <footer class="news-sources-box">
      <div class="mono muted" style="font-size:11.5px;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px;">
        ${isZh ? '原文信源与参考报道' : 'Primary Source & References'}
      </div>
      <div class="source-links-row">
        <a class="ext-link mono" href="${escHtml(article.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(article.sourceName)} ↗</a>
        ${article.relatedSources
          .map(
            (s) =>
              `<a class="ext-link mono" href="${escHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escHtml(s.name)} ↗</a>`,
          )
          .join('')}
      </div>
    </footer>
  </div>

  ${
    peers.length > 0
      ? `<section class="section-block" style="margin-top:32px;">
    <div class="section-label mono muted">${isZh ? `${article.digestDate} 同日其他热点报道` : `More AI News from ${article.digestDate}`}</div>
    <div class="related-news-grid">
      ${peers
        .map((p) => {
          const pHref = urls.localizedPath(locale, articlePath(p));
          return `<a class="panel related-news-item" href="${escHtml(pHref)}">
        <span class="pill" style="margin-bottom:8px;">${escHtml(getNewsCategoryLabel(p.category, locale))}</span>
        <div class="related-news-title">${escHtml(isZh ? p.titleZh : p.titleEn)}</div>
        <div class="muted" style="font-size:12.5px;margin-top:6px;">${escHtml((isZh ? p.takeawayZh : p.takeawayEn).slice(0, 90))}</div>
      </a>`;
        })
        .join('\n')}
    </div>
  </section>`
      : ''
  }
</article>`;

  return renderLayout({
    locale,
    title,
    fullTitle: isZh ? `${title} — AI 热点新闻 | DeepSeek Guide` : `${title} — AI News | DeepSeek Guide`,
    description: excerpt,
    keywords: [catLabel, ...article.tags, 'AI News', 'DeepSeek Guide'].join(','),
    pathWithoutLocale: relPath,
    hreflangLocales: ['en', 'zh'],
    jsonLd,
    ogImage: ogImg,
    ogType: 'article',
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}

/**
 * 3. Standalone Daily AI Digest Issue Page (`/zh/news/daily/YYYY-MM-DD/` & `/news/daily/YYYY-MM-DD/`)
 */
export function renderDailyDigestPage(params: {
  locale: UiLocale;
  digest: SsgNewsDigest;
  prevDigest: SsgNewsDigest | null;
  nextDigest: SsgNewsDigest | null;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, digest, prevDigest, nextDigest, urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);
  const isZh = locale === 'zh';
  const title = isZh ? digest.titleZh : digest.titleEn;
  const intro = isZh ? digest.introZh : digest.introEn;
  const trends = isZh ? digest.trendsZh : digest.trendsEn;
  const relPath = digestPath(digest.digestDate);
  const canonicalUrl = urls.absoluteLocalizedUrl(locale, relPath);

  const grouped = new Map<AiNewsCategory, SsgNewsArticle[]>();
  for (const cat of NEWS_CATEGORY_ORDER) grouped.set(cat, []);
  for (const a of digest.articles) {
    grouped.get(a.category)?.push(a);
  }

  const sectionsHtml = NEWS_CATEGORY_ORDER.map((cat) => {
    const list = grouped.get(cat) ?? [];
    if (list.length === 0) return '';
    return `<section class="digest-section" data-news-cat="${cat}" id="cat-${cat}">
  <h2 class="digest-section-title">
    <span>${escHtml(getNewsCategoryLabel(cat, locale))}</span>
    <span class="pill mono">${list.length}</span>
  </h2>
  <div class="digest-items-list">
    ${list
      .map((a) => {
        const href = urls.localizedPath(locale, articlePath(a));
        return `<article class="panel digest-entry" data-news-cat="${a.category}">
      <div class="digest-entry-head">
        <span class="digest-rank mono">#${String(a.rank).padStart(2, '0')}</span>
        <div class="digest-entry-main">
          <h3><a href="${escHtml(href)}">${escHtml(isZh ? a.titleZh : a.titleEn)}</a></h3>
          <p class="sec-text" style="margin:6px 0 10px;">${escHtml(isZh ? a.excerptZh : a.excerptEn)}</p>
          <div class="news-card-takeaway" style="margin-bottom:10px;"><strong>${isZh ? '核心看点：' : 'Takeaway: '}</strong>${escHtml(isZh ? a.takeawayZh : a.takeawayEn)}</div>
          <div class="digest-entry-links mono">
            <a class="link" style="font-weight:600;" href="${escHtml(href)}">${isZh ? '阅读深度洗稿全文 →' : 'Read full deep article →'}</a>
            <span class="muted">·</span>
            <a class="muted" href="${escHtml(a.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(a.sourceName)} ↗</a>
          </div>
        </div>
      </div>
    </article>`;
      })
      .join('\n')}
  </div>
</section>`;
  }).join('\n');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: intro,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    datePublished: `${digest.digestDate}T00:00:00+08:00`,
    dateModified: new Date((digest.updatedAt || digest.createdAt) * 1000).toISOString(),
    inLanguage: isZh ? 'zh-CN' : 'en',
    image: [buildOgImageUrl(urls, locale)],
    author: { '@type': 'Organization', name: 'DeepSeek Guide Editorial', url: urls.siteUrl },
  };

  const bodyHtml = `
<nav class="page-breadcrumb mono" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
  <span class="sep">/</span>
  <a href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${escHtml(dict.aiDailyDigest)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(digest.digestDate)}</span>
</nav>

<header class="plate panel digest-cover">
  <div class="plate-top">
    <span class="kicker mono">${isZh ? `AI 日报 · 第 ${digest.issueNumber} 期` : `AI DAILY DIGEST · ISSUE #${digest.issueNumber}`}</span>
    <span class="mono muted">${escHtml(digest.digestDate)} · ${digest.articles.length} ${isZh ? '篇深度报道' : 'stories'}</span>
  </div>
  <h1 class="news-article-h1">${escHtml(title)}</h1>
  <p class="plate-desc">${escHtml(intro)}</p>

  ${
    trends.length > 0
      ? `<div class="trends-box">
    <div class="takeaway-label mono">${isZh ? '今日 3 大趋势速览' : "TODAY'S 3 KEY TRENDS"}</div>
    <ul>
      ${trends.map((t) => `<li>${escHtml(t)}</li>`).join('')}
    </ul>
  </div>`
      : ''
  }
</header>

<div data-news-filter-root>
  <div class="cat-strip" style="margin-bottom:22px;">
    <button type="button" class="cat-pill active" data-news-filter="all">
      <span>${escHtml(dict.allLabel)}</span>
      <span class="mono muted">${digest.articles.length}</span>
    </button>
    ${NEWS_CATEGORY_ORDER.filter((c) => (grouped.get(c)?.length ?? 0) > 0)
      .map(
        (cat) => `<button type="button" class="cat-pill" data-news-filter="${cat}">
      <span>${escHtml(getNewsCategoryLabel(cat, locale))}</span>
      <span class="mono muted">${grouped.get(cat)?.length ?? 0}</span>
    </button>`,
      )
      .join('\n')}
  </div>

  ${sectionsHtml}
</div>

<nav class="digest-nav-footer mono" aria-label="Issue navigation">
  ${
    prevDigest
      ? `<a class="pill" style="padding:8px 14px;" href="${escHtml(urls.localizedPath(locale, digestPath(prevDigest.digestDate)))}">← ${isZh ? `上一期 #${prevDigest.issueNumber} (${prevDigest.digestDate})` : `Prev #${prevDigest.issueNumber}`}</a>`
      : '<span></span>'
  }
  <a class="pill" style="padding:8px 14px;" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${isZh ? '往期 AI 日报总览' : 'All Daily Issues'}</a>
  ${
    nextDigest
      ? `<a class="pill" style="padding:8px 14px;" href="${escHtml(urls.localizedPath(locale, digestPath(nextDigest.digestDate)))}">${isZh ? `下一期 #${nextDigest.issueNumber} (${nextDigest.digestDate})` : `Next #${nextDigest.issueNumber}`} →</a>`
      : '<span></span>'
  }
</nav>`;

  return renderLayout({
    locale,
    title,
    fullTitle: isZh ? `${title} | DeepSeek Guide AI 日报` : `${title} | DeepSeek Guide AI Daily Digest`,
    description: intro,
    keywords: isZh ? `AI日报,AI早报,${digest.digestDate},大模型新闻,音视频模型,AI业界` : `AI daily digest,AI newsletter,${digest.digestDate},LLM news`,
    pathWithoutLocale: relPath,
    hreflangLocales: ['en', 'zh'],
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

/**
 * 4. Daily AI Digest Archive Index (`/zh/news/daily/` & `/news/daily/`)
 */
export function renderDailyArchivePage(params: {
  locale: UiLocale;
  digests: readonly SsgNewsDigest[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, digests, urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);
  const isZh = locale === 'zh';

  const bodyHtml = `
<nav class="page-breadcrumb mono" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(dict.aiDailyDigest)}</span>
</nav>

<div class="page-header">
  <div>
    <h1>${escHtml(dict.aiDailyDigest)} <span class="pill pill-accent" style="vertical-align:middle;margin-left:8px;">${digests.length}</span></h1>
    <p>${isZh ? '每日汇总当日 10–20 篇深度洗稿 AI 热点，按期永久归档。' : 'Every daily issue summarizing 10–20 standalone deeply rewritten AI news stories.'}</p>
  </div>
  <a class="pill" style="padding:6px 12px;" href="${escHtml(urls.localizedPath(locale, '/news/feed.xml'))}">RSS</a>
</div>

${
  digests.length === 0
    ? `<div class="empty-state muted">${isZh ? '暂无往期日报。' : 'No daily digests yet.'}</div>`
    : `<div class="digest-archive-list">
${digests
  .map((d) => {
    const href = urls.localizedPath(locale, digestPath(d.digestDate));
    return `<article class="panel digest-spotlight" style="margin-bottom:16px;">
  <div class="digest-spotlight-top">
    <span class="pill pill-accent mono">${isZh ? `第 ${d.issueNumber} 期` : `Issue #${d.issueNumber}`}</span>
    <span class="mono muted">${escHtml(d.digestDate)} · ${d.articles.length} ${isZh ? '篇报道' : 'stories'}</span>
  </div>
  <h2 style="margin:8px 0;"><a href="${escHtml(href)}">${escHtml(isZh ? d.titleZh : d.titleEn)}</a></h2>
  <p class="sec-text" style="margin:0 0 12px;">${escHtml(isZh ? d.introZh : d.introEn)}</p>
  <a class="link mono" style="font-size:13px;font-weight:600;" href="${escHtml(href)}">${isZh ? '阅读本期完整日报 →' : 'Open full issue →'}</a>
</article>`;
  })
  .join('\n')}
</div>`
}`;

  return renderLayout({
    locale,
    title: dict.aiDailyDigest,
    fullTitle: isZh ? 'AI 日报往期归档 — 每日 AI 热点特刊 | DeepSeek Guide' : 'AI Daily Digest Archive | DeepSeek Guide',
    description: isZh ? '查看 DeepSeek Guide 全部往期 AI 日报特刊与每日趋势洞察。' : 'Browse all past issues of the DeepSeek Guide AI Daily Digest.',
    pathWithoutLocale: '/news/daily/',
    hreflangLocales: ['en', 'zh'],
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
