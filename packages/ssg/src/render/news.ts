import { renderSafeMarkdown, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildOgImageUrl } from '../seo.js';
import type { AiNewsCategory, SsgNewsArticle, SsgNewsDigest, SsgPluginRecord } from '../types.js';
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

/**
 * Cleans up excerpts that may have been hard-sliced mid-sentence by snapping back to the
 * last natural sentence boundary when long enough, or adding a clean ellipsis.
 */
function formatCleanExcerpt(raw: string, maxLen: number): string {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (s.length <= maxLen && /[。！？.!?…」”"']$/.test(s)) return s;
  const slice = s.length > maxLen ? s.slice(0, maxLen) : s;
  const lastStop = Math.max(
    slice.lastIndexOf('。'),
    slice.lastIndexOf('！'),
    slice.lastIndexOf('？'),
    slice.lastIndexOf('. '),
  );
  if (lastStop >= Math.floor(maxLen * 0.45)) {
    return slice.slice(0, lastStop + 1).trim();
  }
  if (s.length > maxLen) return `${slice.replace(/[，,、；;：:\s]+$/, '')}…`;
  return /[。！？.!?…」”"']$/.test(slice) ? slice : `${slice.replace(/[，,、；;：:\s]+$/, '')}…`;
}

/**
 * Picks up to 4 relevant DSH plugins matching an AI news article's tags/category/keywords
 * so readers can jump smoothly from AI news straight into the plugin store.
 */
export function matchRelatedPluginsForArticle(
  article: SsgNewsArticle,
  plugins: readonly SsgPluginRecord[],
  limit = 4,
): SsgPluginRecord[] {
  if (!plugins || plugins.length === 0) return [];
  const terms = new Set<string>();
  for (const tag of article.tags) {
    for (const tok of tag.toLowerCase().split(/[^a-z0-9\u4e00-\u9fff]+/)) {
      if (tok.length >= 2) terms.add(tok);
    }
  }
  const catHints: Record<AiNewsCategory, string[]> = {
    llm: ['llm', 'model', 'deepseek', 'openai', 'claude', 'prompt', 'chat', 'reasoning', 'code'],
    'av-multimodal': ['video', 'audio', 'voice', 'image', 'vision', 'speech', 'media', 'ocr'],
    'ai-company': ['agent', 'mcp', 'deepseek', 'workflow', 'api', 'search', 'memory'],
    industry: ['agent', 'mcp', 'harness', 'cli', 'github', 'devtools', 'automation', 'skill'],
  };
  for (const h of catHints[article.category] ?? []) terms.add(h);

  const scored: Array<{ plugin: SsgPluginRecord; score: number }> = [];
  // Scan top 600 highest-signal plugins to keep SSG build super fast
  for (const p of plugins.slice(0, 600)) {
    const tags = p.insights?.tags ?? [];
    const hay = `${p.displayName} ${p.slug} ${p.description ?? ''} ${p.category} ${tags.join(' ')}`.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (hay.includes(t)) score += t.length >= 4 ? 3 : 1.5;
    }
    if (score > 0) {
      score += Math.log10(Math.max(10, p.stars + p.weeklyDownloads * 0.1));
      scored.push({ plugin: p, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const picked = scored.slice(0, limit).map((x) => x.plugin);
  return picked.length >= 2 ? picked : plugins.slice(0, limit);
}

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
  const wireIdSet = new Set(latestDigest ? wireItems.map((a) => a.id) : []);
  const gridArticles =
    latestDigest && articles.length > wireItems.length
      ? articles.filter((a) => !wireIdSet.has(a.id))
      : articles;
  const topSplitHtml = latestDigest
    ? `<section class="news-top-split">
  <div class="digest-spotlight">
    <div class="micro-label">
      <span class="cat-badge">${isZh ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `AI Daily Digest #${latestDigest.issueNumber}`}</span>
      <span class="mono muted">${escHtml(latestDigest.digestDate)} · ${latestDigest.articleCount} ${isZh ? '篇深度报道' : 'stories'}</span>
    </div>
    <h2><a href="${escHtml(urls.localizedPath(locale, digestPath(latestDigest.digestDate)))}">${escHtml(isZh ? latestDigest.titleZh : latestDigest.titleEn)}</a></h2>
    <p>${escHtml(formatCleanExcerpt(isZh ? latestDigest.introZh : latestDigest.introEn, isZh ? 160 : 240))}</p>
    <div class="digest-spotlight-actions">
      <a class="btn-primary" href="${escHtml(urls.localizedPath(locale, digestPath(latestDigest.digestDate)))}">${isZh ? `阅读第 ${latestDigest.issueNumber} 期 AI 日报 →` : `Read Issue #${latestDigest.issueNumber} →`}</a>
      <a class="link" style="font-size:13px;" href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${isZh ? `往期归档 (${digests.length})` : `Archive (${digests.length})`}</a>
    </div>
  </div>

  <div class="news-wire-panel">
    <div class="micro-label"><span>${isZh ? '今日热点速览' : "Today's Top Stories"}</span><span class="mono">TOP ${wireItems.length}</span></div>
    ${wireItems
      .map((a, idx) => {
        const href = urls.localizedPath(locale, articlePath(a));
        return `<article class="wire-item">
      <div class="wire-meta">
        <span class="wire-cat">${escHtml(getNewsCategoryLabel(a.category, locale))}</span>
        <span class="mono">${String(idx + 1).padStart(2, '0')} · ${escHtml(a.sourceName)}</span>
      </div>
      <h3 class="wire-title"><a href="${escHtml(href)}">${escHtml(isZh ? a.titleZh : a.titleEn)}</a></h3>
    </article>`;
      })
      .join('\n')}
  </div>
</section>`
    : '';

  const listHtml =
    gridArticles.length === 0
      ? `<div class="empty-state muted">${isZh ? '暂无 AI 新闻文章。' : 'No AI news articles yet.'}</div>`
      : `<div class="stories-grid" data-news-list>
${gridArticles
  .map((a) => {
    const href = urls.localizedPath(locale, articlePath(a));
    const title = isZh ? a.titleZh : a.titleEn;
    const excerpt = formatCleanExcerpt(isZh ? a.excerptZh : a.excerptEn, isZh ? 118 : 170);
    const catLabel = getNewsCategoryLabel(a.category, locale);
    const readMins = estimateReadMinutes(isZh ? a.contentZhMd : a.contentEnMd, locale);
    return `<article class="story-card" data-news-cat="${a.category}">
  <div class="story-card-top">
    <span class="cat-badge">${escHtml(catLabel)}</span>
    <span class="mono muted">${escHtml(a.digestDate)} · ${readMins}${isZh ? ' 分钟' : 'm'}</span>
  </div>
  <h3><a href="${escHtml(href)}">${escHtml(title)}</a></h3>
  <p>${escHtml(excerpt)}</p>
  <div class="story-card-foot">
    <span class="muted">${escHtml(a.sourceName)}</span>
    <a class="story-read-more" href="${escHtml(href)}">${isZh ? '阅读全文 →' : 'Read →'}</a>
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
    hreflangLocales: ['zh', 'en'],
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
  recommendedPlugins?: readonly SsgPluginRecord[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): Promise<string> {
  const { locale, article, digest, sameDayArticles, recommendedPlugins = [], urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);
  const isZh = locale === 'zh';
  const title = isZh ? article.titleZh : article.titleEn;
  const excerpt = formatCleanExcerpt(isZh ? article.excerptZh : article.excerptEn, isZh ? 180 : 240);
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

  const peers = sameDayArticles.filter((a) => a.id !== article.id).slice(0, 4);
  const coverFigureHtml = renderArticleCoverFigure({
    article,
    categoryLabel: catLabel,
    locale,
    issueNumber: digest?.issueNumber ?? null,
  });

  const relatedPluginsHtml =
    recommendedPlugins.length > 0
      ? `<section class="article-plugin-bridge" aria-label="${isZh ? '相关 DSH 插件推荐' : 'Related DSH Plugins'}">
          <div class="sec-bar">
            <span class="sec-bar-title">${isZh ? '相关 DeepSeek Harness 插件' : 'Related DeepSeek Harness Plugins'}</span>
            <a class="link" style="font-size:12.5px;" href="${escHtml(urls.localizedPath(locale, '/'))}">${isZh ? '浏览全部插件 →' : 'Browse all plugins →'}</a>
          </div>
          <div class="bridge-plugin-grid">
            ${recommendedPlugins
              .slice(0, 4)
              .map((p) => {
                const pHref = urls.localizedPath(
                  locale,
                  `/plugins/${p.slug.split('/').map(encodeURIComponent).join('/')}/`,
                );
                const pDesc = (isZh ? p.insights?.tldrZh : p.insights?.tldrEn) || p.description || '';
                return `<a class="bridge-plugin-card" href="${escHtml(pHref)}">
              <div class="bridge-plugin-head">
                <span class="bridge-plugin-name">${escHtml(p.displayName)}</span>
                <span class="mono muted">★ ${p.stars.toLocaleString()}</span>
              </div>
              ${pDesc ? `<p>${escHtml(pDesc)}</p>` : ''}
            </a>`;
              })
              .join('\n')}
          </div>
        </section>`
      : '';

  const bodyHtml = `
<div class="detail-wrap">
  <nav class="page-breadcrumb" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
    <span class="sep">/</span>
    <span class="mono muted">${escHtml(article.digestDate)}</span>
  </nav>

  <div class="article-grid">
    <article class="article-main">
      <header class="article-head">
        <div class="article-meta-bar">
          <div class="article-meta-left">
            <span class="cat-badge">${escHtml(catLabel)}</span>
            <span class="mono muted">${escHtml(article.digestDate)}</span>
            <span class="muted">·</span>
            <span class="muted">${readMins} ${isZh ? '分钟阅读' : 'min read'}</span>
            <span class="muted">·</span>
            <a class="muted" href="${escHtml(article.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(article.sourceName)} ↗</a>
          </div>
          ${
            digest
              ? `<a class="link" href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${isZh ? `收录于 AI 日报 #${digest.issueNumber} →` : `Featured in Digest #${digest.issueNumber} →`}</a>`
              : ''
          }
        </div>
        <h1 class="news-article-h1">${escHtml(title)}</h1>
      </header>

      <div class="takeaway-box">
        <div class="takeaway-label">${isZh ? '核心看点' : 'Key Takeaway'}</div>
        <p>${escHtml(takeaway)}</p>
      </div>

      ${coverFigureHtml}

      <div class="news-article-body">
        <div class="prose">${contentHtml}</div>

        <footer class="news-sources-box">
          ${
            article.tags.length > 0
              ? `<div class="article-footer-tags">
            ${article.tags.map((t) => `<span class="tag-item">#${escHtml(t)}</span>`).join('')}
          </div>`
              : ''
          }
          <div class="micro-label"><span>${isZh ? '原文信源与参考报道' : 'Primary Source & References'}</span></div>
          <div class="source-links-row">
            <a class="ext-link" href="${escHtml(article.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(article.sourceName)} ↗</a>
            ${article.relatedSources
              .map(
                (s) =>
                  `<a class="ext-link" href="${escHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escHtml(s.name)} ↗</a>`,
              )
              .join('')}
          </div>
        </footer>

        ${relatedPluginsHtml}
      </div>
    </article>

    <aside class="detail-rail article-rail">
      ${
        toc.length > 0
          ? `<div class="rail-section">
        <div class="rail-label">${isZh ? '文章目录' : 'On this page'}</div>
        <nav class="rail-toc" aria-label="Table of contents" data-toc-nav>
          ${toc
            .map(
              (item, idx) =>
                `<a class="rail-toc-link" href="#${escHtml(item.id)}" data-toc-id="${escHtml(item.id)}"><span class="mono muted">${String(idx + 1).padStart(2, '0')}</span><span>${escHtml(item.text)}</span></a>`,
            )
            .join('\n')}
        </nav>
      </div>`
          : ''
      }

      ${
        digest
          ? `<div class="rail-edition-box">
        <div class="rail-label">${isZh ? `AI 日报 · 第 ${digest.issueNumber} 期` : `AI Digest #${digest.issueNumber}`}</div>
        <div class="rail-edition-title">
          <a href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${escHtml(isZh ? digest.titleZh : digest.titleEn)}</a>
        </div>
        <a class="link" style="font-size:12.5px;" href="${escHtml(urls.localizedPath(locale, digestPath(digest.digestDate)))}">${isZh ? `查看完整日报 →` : `Open full digest →`}</a>
      </div>`
          : ''
      }

      ${
        peers.length > 0
          ? `<div class="rail-section">
        <div class="rail-label">${isZh ? '同日其他热点' : 'More from today'}</div>
        <div class="rail-peers">
          ${peers
            .map((p) => {
              const pHref = urls.localizedPath(locale, articlePath(p));
              return `<a class="rail-peer-link" href="${escHtml(pHref)}">
            <span class="rail-peer-cat">${escHtml(getNewsCategoryLabel(p.category, locale))}</span>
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
    hreflangLocales: ['zh', 'en'],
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
        <p class="sec-text" style="margin:6px 0;">${escHtml(formatCleanExcerpt(isZh ? a.excerptZh : a.excerptEn, isZh ? 140 : 200))}</p>
        <p class="digest-takeaway-line"><strong style="font-size:12.5px;color:var(--accent);">${isZh ? '核心看点：' : 'Takeaway: '}</strong>${escHtml(isZh ? a.takeawayZh : a.takeawayEn)}</p>
        <div class="digest-entry-links">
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
  <nav class="page-breadcrumb" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/'))}">${escHtml(dict.aiNews)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, '/news/daily/'))}">${escHtml(dict.aiDailyDigest)}</a>
    <span class="sep">/</span>
    <span class="mono muted">${escHtml(digest.digestDate)}</span>
  </nav>

  <div class="article-grid">
    <div class="article-main">
      <header style="margin-bottom:24px;">
        <div class="article-meta-bar">
          <span class="cat-badge">${isZh ? `AI 日报 · 第 ${digest.issueNumber} 期` : `AI Daily Digest #${digest.issueNumber}`}</span>
          <span class="mono muted">${escHtml(digest.digestDate)} · ${digest.articles.length} ${isZh ? '篇深度报道' : 'stories'}</span>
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
    hreflangLocales: ['zh', 'en'],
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
    hreflangLocales: ['zh', 'en'],
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
