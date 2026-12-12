import { renderSafeMarkdown, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildOgImageUrl } from '../seo.js';
import type { AiNewsCategory, SsgNewsArticle, SsgNewsDigest } from '../types.js';
import { renderLayout } from './layout.js';
import {
  enhanceArticleHeadingsAndToc,
  injectInlineArticleImages,
  renderArticleCoverFigure,
  renderDigestCoverFigure,
} from './news-visuals.js';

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
 *    - Top split: Featured Daily AI Digest box + Frameless Top Wire
 *    - Below: Frameless monochrome editorial story rows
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
    ? '每日精选 10–20 篇全球 AI 热点深度解读，覆盖 LLM 大模型、音视频多模态模型、AI 公司融资与业界趋势，并附每日一期 AI 日报汇总。'
    : '10–20 curated in-depth AI news articles every day covering LLMs, audio/video multimodal models, AI companies, and industry trends, paired with a Daily AI Digest.';

  const wireItems = articles.slice(0, 4);
  const topSplitHtml = latestDigest
    ? `<section class="news-top-split">
  <div>
    <div class="micro-label">
      <span>${isZh ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `DAILY AI DIGEST · ISSUE #${latestDigest.issueNumber}`}</span>
      <span>${escHtml(latestDigest.digestDate)} · ${latestDigest.articleCount} ${isZh ? '篇深度报道' : 'stories'}</span>
    </div>
    <div class="digest-spotlight">
      <h2><a href="${escHtml(urls.localizedPath(locale, digestPath(latestDigest.digestDate)))}">${escHtml(isZh ? latestDigest.titleZh : latestDigest.titleEn)}</a></h2>
      <p>${escHtml(isZh ? latestDigest.introZh : latestDigest.introEn)}</p>
      <div class="digest-spotlight-actions">
        <a class="btn-primary" href="${escHtml(urls.localizedPath(locale, digestPath(latestDigest.digestDate)))}">${isZh ? `阅读第 ${latestDigest.issueNumber} 期 AI 日报 →` : `Read Issue #${latestDigest.issueNumber} Digest →`}</a>
        <a class="mono muted" style="font-size:12.5px;" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${isZh ? `往期归档 (${digests.length})` : `Archive (${digests.length})`}</a>
      </div>
    </div>
  </div>

  <div>
    <div class="micro-label"><span>${isZh ? '今日热点快览' : "TODAY'S WIRE"}</span><span>TOP ${wireItems.length}</span></div>
    ${wireItems
      .map((a) => {
        const href = urls.localizedPath(locale, articlePath(a));
        return `<article class="wire-item">
      <div class="wire-meta"><span>${escHtml(getNewsCategoryLabel(a.category, locale))}</span><span>${escHtml(a.sourceName)}</span></div>
      <h3 class="wire-title"><a href="${escHtml(href)}">${escHtml(isZh ? a.titleZh : a.titleEn)}</a></h3>
    </article>`;
      })
      .join('\n')}
  </div>
</section>`
    : '';

  const listHtml =
    articles.length === 0
      ? `<div class="empty-state muted">${isZh ? '暂无 AI 新闻文章。' : 'No AI news articles yet.'}</div>`
      : `<div class="stories-list" data-news-list>
${articles
  .map((a) => {
    const href = urls.localizedPath(locale, articlePath(a));
    const title = isZh ? a.titleZh : a.titleEn;
    const excerpt = isZh ? a.excerptZh : a.excerptEn;
    const catLabel = getNewsCategoryLabel(a.category, locale);
    const readMins = estimateReadMinutes(isZh ? a.contentZhMd : a.contentEnMd, locale);
    return `<article class="story-row${a.coverImageUrl ? ' has-thumb' : ''}" data-news-cat="${a.category}">
  <div class="story-cat">${escHtml(catLabel)}</div>
  <div class="story-main">
    <h3><a href="${escHtml(href)}">${escHtml(title)}</a></h3>
    <p>${escHtml(excerpt)}</p>
    <div class="story-meta-inline mono muted">${escHtml(a.sourceName)} · ${readMins}m</div>
  </div>
  ${
    a.coverImageUrl
      ? `<a class="story-thumb-link" href="${escHtml(href)}" aria-hidden="true" tabindex="-1"><img class="story-thumb" src="${escHtml(a.coverImageUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement&&this.parentElement.remove()" /></a>`
      : `<div class="story-src">${escHtml(a.sourceName)} · ${readMins}m</div>`
  }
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
<div data-news-filter-root>
  <div class="page-header">
    <div>
      <h1>${isZh ? 'AI 热点新闻' : 'AI News'}<span class="badge-count">(${articles.length})</span></h1>
      <p>${escHtml(description)}</p>
    </div>
    <div class="news-cats" aria-label="News categories">
      <button type="button" class="news-cat-btn active" data-news-filter="all">${escHtml(dict.allLabel)} (${articles.length})</button>
      ${NEWS_CATEGORY_ORDER.map(
        (cat) =>
          `<button type="button" class="news-cat-btn" data-news-filter="${cat}">${escHtml(getNewsCategoryLabel(cat, locale))} (${catCounts[cat]})</button>`,
      ).join('\n')}
      <a class="ext-link mono" style="padding:3px 9px;" href="${escHtml(urls.localizedPath(locale, '/news/feed.xml'))}">RSS</a>
    </div>
  </div>

  ${topSplitHtml}

  <div class="micro-label"><span>${isZh ? '全部深度报道' : 'ALL STORIES'}</span><span>${latestDigest ? escHtml(latestDigest.digestDate) : ''}</span></div>
  ${listHtml}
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
 * 2. Standalone News Article Page (`/zh/news/YYYY-MM-DD/<slug>/` & `/news/YYYY-MM-DD/<slug>/`)
 *    - 70/30 layout matching Plugin Detail pages (Article Column + Rich Sticky Sidebar)
 *    - Deterministic monochrome technical editorial cover graphic + auto-generated TOC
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
  const rawContentHtml = await renderSafeMarkdown(contentMd);
  const { html: headedHtml, toc } = enhanceArticleHeadingsAndToc(rawContentHtml);
  const contentHtml = injectInlineArticleImages({
    html: headedHtml,
    images: article.images,
    sourceName: article.sourceName,
    sourceUrl: article.sourceUrl,
    locale,
  });
  const catLabel = getNewsCategoryLabel(article.category, locale);
  const readMins = estimateReadMinutes(contentMd, locale);
  const relPath = articlePath(article);
  const canonicalUrl = urls.absoluteLocalizedUrl(locale, relPath);
  const ogImg = article.coverImageUrl || buildOgImageUrl(urls, locale);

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

  const peers = sameDayArticles.filter((a) => a.id !== article.id).slice(0, 5);
  const coverFigureHtml = renderArticleCoverFigure({
    article,
    categoryLabel: catLabel,
    locale,
    issueNumber: digest?.issueNumber ?? null,
  });

  const bodyHtml = `
<div class="detail-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${escHtml(article.digestDate)}</span>
  </nav>

  <div class="article-grid">
    <article class="article-main">
      <header class="article-head">
        <div class="article-meta-bar">
          <span>${escHtml(catLabel)} · ${escHtml(article.digestDate)} · ${readMins} ${isZh ? '分钟阅读' : 'min read'}</span>
          ${
            digest
              ? `<a class="link" href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${isZh ? `收录于 AI 日报 #${digest.issueNumber} →` : `Featured in Digest #${digest.issueNumber} →`}</a>`
              : ''
          }
        </div>
        <h1 class="news-article-h1">${escHtml(title)}</h1>
        <p class="detail-lead" style="margin-top:0;">${escHtml(excerpt)}</p>
      </header>

      ${coverFigureHtml}

      <div class="takeaway-box">
        <div class="takeaway-label">${isZh ? '核心看点' : 'KEY TAKEAWAY'}</div>
        <p>${escHtml(takeaway)}</p>
      </div>

      <div class="news-article-body">
        <div class="prose">${contentHtml}</div>

        <footer class="news-sources-box">
          <div class="micro-label"><span>${isZh ? '原文信源与参考报道' : 'Primary Source & References'}</span></div>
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
    </article>

    <aside class="detail-rail article-rail">
      ${
        toc.length > 0
          ? `<div class="rail-section">
        <div class="rail-label">${isZh ? '文章目录 · ON THIS PAGE' : 'ON THIS PAGE'}</div>
        <nav class="rail-toc" aria-label="Table of contents">
          ${toc
            .map(
              (item, idx) =>
                `<a class="rail-toc-link" href="#${escHtml(item.id)}"><span class="mono muted">${String(idx + 1).padStart(2, '0')}</span><span>${escHtml(item.text)}</span></a>`,
            )
            .join('\n')}
        </nav>
      </div>`
          : ''
      }

      ${
        digest
          ? `<div class="rail-edition-box">
        <div class="rail-label">${isZh ? `所属期刊 · ISSUE #${digest.issueNumber}` : `FEATURED IN · ISSUE #${digest.issueNumber}`}</div>
        <div class="rail-edition-title">
          <a href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${escHtml(isZh ? digest.titleZh : digest.titleEn)}</a>
        </div>
        <a class="link mono" style="font-size:12px;" href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${isZh ? `查看第 ${digest.issueNumber} 期完整日报 →` : `Open Digest #${digest.issueNumber} →`}</a>
      </div>`
          : ''
      }

      <div class="rail-section">
        <div class="rail-label">${isZh ? '文章信息 · METADATA' : 'METADATA'}</div>
        <div class="rail-audit-row"><span class="muted">${isZh ? '栏目' : 'Section'}</span><span class="mono">${escHtml(catLabel)}</span></div>
        <div class="rail-audit-row"><span class="muted">${isZh ? '日期' : 'Date'}</span><span class="mono">${escHtml(article.digestDate)}</span></div>
        <div class="rail-audit-row"><span class="muted">${isZh ? '阅读' : 'Read'}</span><span class="mono">${readMins} ${isZh ? '分钟' : 'min'}</span></div>
        <div class="rail-audit-row"><span class="muted">${isZh ? '信源' : 'Source'}</span><a class="link mono" href="${escHtml(article.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(article.sourceName)} ↗</a></div>
      </div>

      ${
        article.tags.length > 0
          ? `<div class="rail-section">
        <div class="rail-label">TAGS</div>
        <div class="tag-row">${article.tags
          .map((t) => `<span class="tag-item">#${escHtml(t)}</span>`)
          .join('')}</div>
      </div>`
          : ''
      }

      ${
        peers.length > 0
          ? `<div class="rail-section">
        <div class="rail-label">${isZh ? '同日其他热点' : 'MORE FROM TODAY'}</div>
        <div class="rail-peers">
          ${peers
            .map((p) => {
              const pHref = urls.localizedPath(locale, articlePath(p));
              return `<a class="rail-peer-link" href="${escHtml(pHref)}">
            <span class="rail-peer-cat mono">${escHtml(getNewsCategoryLabel(p.category, locale))}</span>
            <span class="rail-peer-title">${escHtml(isZh ? p.titleZh : p.titleEn)}</span>
          </a>`;
            })
            .join('\n')}
        </div>
      </div>`
          : ''
      }
    </aside>
  </div>
</div>`;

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
 *    - 70/30 layout with Sticky Issue Index Rail + Topic Distribution Visual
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

  const digestCoverHtml = renderDigestCoverFigure({
    digest,
    counts: NEWS_CATEGORY_ORDER.map((cat) => ({
      label: getNewsCategoryLabel(cat, locale),
      count: grouped.get(cat)?.length ?? 0,
    })),
    locale,
  });

  const sectionsHtml = NEWS_CATEGORY_ORDER.map((cat) => {
    const list = grouped.get(cat) ?? [];
    if (list.length === 0) return '';
    return `<section class="digest-section" data-news-cat="${cat}" id="cat-${cat}">
  <h2 class="digest-section-title">
    <span>${escHtml(getNewsCategoryLabel(cat, locale))}</span>
    <span class="muted">(${list.length})</span>
  </h2>
  <div>
    ${list
      .map((a) => {
        const href = urls.localizedPath(locale, articlePath(a));
        return `<article class="digest-entry" data-news-cat="${a.category}">
      <span class="digest-rank">#${String(a.rank).padStart(2, '0')}</span>
      <div class="digest-entry-main">
        <h3><a href="${escHtml(href)}">${escHtml(isZh ? a.titleZh : a.titleEn)}</a></h3>
        <p class="sec-text" style="margin:6px 0;">${escHtml(isZh ? a.excerptZh : a.excerptEn)}</p>
        <p class="digest-takeaway-line"><strong class="mono" style="font-size:12px;">${isZh ? '要点：' : 'Takeaway: '}</strong>${escHtml(isZh ? a.takeawayZh : a.takeawayEn)}</p>
        <div class="digest-entry-links mono">
          <a class="link" href="${escHtml(href)}">${isZh ? '阅读深度全文 →' : 'Read full article →'}</a>
          <span class="muted">·</span>
          <a class="muted" href="${escHtml(a.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(a.sourceName)} ↗</a>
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
<div class="detail-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${escHtml(dict.aiDailyDigest)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${escHtml(digest.digestDate)}</span>
  </nav>

  <div class="article-grid">
    <div class="article-main">
      <header style="margin-bottom:24px;">
        <div class="article-meta-bar">
          <span>${isZh ? `AI 日报 · 第 ${digest.issueNumber} 期` : `AI DAILY DIGEST · ISSUE #${digest.issueNumber}`}</span>
          <span>${escHtml(digest.digestDate)} · ${digest.articles.length} ${isZh ? '篇深度报道' : 'stories'}</span>
        </div>
        <h1 class="news-article-h1">${escHtml(title)}</h1>
        <p class="detail-lead" style="margin-top:0;">${escHtml(intro)}</p>
      </header>

      ${digestCoverHtml}

      ${
        trends.length > 0
          ? `<div class="trends-box">
        <div class="takeaway-label">${isZh ? '今日 3 大趋势速览' : "TODAY'S 3 KEY TRENDS"}</div>
        <ul>
          ${trends.map((t) => `<li>${escHtml(t)}</li>`).join('')}
        </ul>
      </div>`
          : ''
      }

      <div data-news-filter-root>
        <div class="news-cats" style="padding-bottom:14px;border-bottom:1px solid var(--border);margin-bottom:28px;">
          <button type="button" class="news-cat-btn active" data-news-filter="all">${escHtml(dict.allLabel)} (${digest.articles.length})</button>
          ${NEWS_CATEGORY_ORDER.filter((c) => (grouped.get(c)?.length ?? 0) > 0)
            .map(
              (cat) =>
                `<button type="button" class="news-cat-btn" data-news-filter="${cat}">${escHtml(getNewsCategoryLabel(cat, locale))} (${grouped.get(cat)?.length ?? 0})</button>`,
            )
            .join('\n')}
        </div>

        ${sectionsHtml}
      </div>

      <nav class="digest-nav-footer mono" aria-label="Issue navigation">
        ${
          prevDigest
            ? `<a class="link" href="${escHtml(urls.localizedPath(locale, digestPath(prevDigest.digestDate)))}">← ${isZh ? `上一期 #${prevDigest.issueNumber} (${prevDigest.digestDate})` : `Prev #${prevDigest.issueNumber}`}</a>`
            : '<span></span>'
        }
        <a class="link" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${isZh ? '往期 AI 日报总览' : 'All Daily Issues'}</a>
        ${
          nextDigest
            ? `<a class="link" href="${escHtml(urls.localizedPath(locale, digestPath(nextDigest.digestDate)))}">${isZh ? `下一期 #${nextDigest.issueNumber} (${nextDigest.digestDate})` : `Next #${nextDigest.issueNumber}`} →</a>`
            : '<span></span>'
        }
      </nav>
    </div>

    <aside class="detail-rail article-rail">
      <div class="rail-section">
        <div class="rail-label">${isZh ? '本期概览 · ISSUE STATS' : 'ISSUE STATS'}</div>
        <div class="rail-big">#${String(digest.issueNumber).padStart(2, '0')}</div>
        <div class="rail-audit-row"><span class="muted">${isZh ? '日期' : 'Date'}</span><span class="mono">${escHtml(digest.digestDate)}</span></div>
        <div class="rail-audit-row"><span class="muted">${isZh ? '深度报道' : 'Stories'}</span><span class="mono">${digest.articles.length}</span></div>
        <div class="rail-audit-row"><span class="muted">${isZh ? 'RSS 订阅' : 'Feed'}</span><a class="link mono" href="${escHtml(urls.localizedPath(locale, '/news/feed.xml'))}">feed.xml ↗</a></div>
      </div>

      <div class="rail-section">
        <div class="rail-label">${isZh ? '板块跳转 · SECTIONS' : 'SECTIONS'}</div>
        <nav class="rail-toc">
          ${NEWS_CATEGORY_ORDER.filter((c) => (grouped.get(c)?.length ?? 0) > 0)
            .map(
              (cat) =>
                `<a class="rail-toc-link" href="#cat-${cat}"><span>${escHtml(getNewsCategoryLabel(cat, locale))}</span><span class="mono muted toc-count">${grouped.get(cat)?.length ?? 0}</span></a>`,
            )
            .join('\n')}
        </nav>
      </div>

      <div class="rail-section">
        <div class="rail-label">${isZh ? '快速导航' : 'QUICK LINKS'}</div>
        <div class="rail-peers">
          <a class="rail-peer-link" href="${escHtml(urls.localizedPath(locale, '/news/'))}"><span class="rail-peer-title">${isZh ? 'AI 热点新闻中心 →' : 'AI News Hub →'}</span></a>
          <a class="rail-peer-link" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}"><span class="rail-peer-title">${isZh ? '往期 AI 日报归档 →' : 'All Daily Issues →'}</span></a>
          <a class="rail-peer-link" href="${escHtml(urls.localizedPath(locale, '/'))}"><span class="rail-peer-title">${isZh ? '返回 DSH 插件榜 →' : 'Back to DSH Plugins →'}</span></a>
        </div>
      </div>
    </aside>
  </div>
</div>`;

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
    <h1>${escHtml(dict.aiDailyDigest)}<span class="badge-count">(${digests.length})</span></h1>
    <p>${isZh ? '每日汇总当日 10–20 篇 AI 热点深度解读，按期永久归档。' : 'Every daily issue summarizing 10–20 curated in-depth AI news stories.'}</p>
  </div>
  <a class="ext-link mono" href="${escHtml(urls.localizedPath(locale, '/news/feed.xml'))}">RSS</a>
</div>

${
  digests.length === 0
    ? `<div class="empty-state muted">${isZh ? '暂无往期日报。' : 'No daily digests yet.'}</div>`
    : `<div class="article-measure">
${digests
  .map((d) => {
    const href = urls.localizedPath(locale, digestPath(d.digestDate));
    return `<article class="digest-archive-row">
  <div class="micro-label" style="margin-bottom:6px;">
    <span>${isZh ? `第 ${d.issueNumber} 期` : `ISSUE #${d.issueNumber}`}</span>
    <span>${escHtml(d.digestDate)} · ${d.articles.length} ${isZh ? '篇报道' : 'stories'}</span>
  </div>
  <h2><a href="${escHtml(href)}">${escHtml(isZh ? d.titleZh : d.titleEn)}</a></h2>
  <p class="sec-text" style="margin:0 0 12px;">${escHtml(isZh ? d.introZh : d.introEn)}</p>
  <a class="link mono" style="font-size:12.5px;" href="${escHtml(href)}">${isZh ? '阅读本期完整日报 →' : 'Open full issue →'}</a>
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
