import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildHomeJsonLd, buildOgImageUrl, getHomeFaqs } from '../seo.js';
import type { SsgCatalogData } from '../types.js';
import { renderLayout } from './layout.js';
import { articlePath, digestPath, getNewsCategoryLabel } from './news.js';
import { renderPluginListing, renderViewToggle } from './table.js';

const STORE_PREBUILT_TGZ_CMD =
  'dsh plugin --profile web add https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz';

export function renderHomePage(params: {
  locale: UiLocale;
  catalog: SsgCatalogData;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
  catalogJsonHref: string;
}): string {
  const { locale, catalog, urls, config, cssHref, jsHref, catalogJsonHref } = params;
  const dict = getDictionary(locale);
  const searchAction = urls.localizedPath(locale, '/search/');
  const pluginBase = urls.localizedPath(locale, '/plugins');
  const indexUrl = urls.absoluteUrl('/index.json');
  const top50 = catalog.plugins.slice(0, 50);
  const totalPages = Math.max(1, Math.ceil(catalog.totalActive / 50));

  const homeSeo =
    locale === 'zh'
      ? {
          fullTitle: `DeepSeek Guide — DeepSeek Harness (DSH) 插件商店与开源插件市场 (${catalog.totalActive.toLocaleString()}+ 插件)`,
          description: `DeepSeek Harness (DSH) 开源插件商店与插件市场，实时收录 ${catalog.totalActive.toLocaleString()}+ 款社区插件，支持一行命令安装与中英介绍，并附每日 AI 热点日报。`,
          keywords:
            'DeepSeek Guide,DSH 插件商店,DSH 插件市场,DeepSeek Harness 插件,DSH 插件,dsh plugin add,dshmarket,awesome-dsh-plugin,dsh.bundle,AI新闻,AI日报',
          faqHeading: '常见问题 · DeepSeek Harness 插件安装与介绍',
          heroDesc: `DeepSeek Harness (DSH) 开源插件商店，收录 <strong>${catalog.totalActive.toLocaleString()}</strong> 款社区插件，支持一行命令安装与中英介绍，并附每日 AI 热点。`,
          kicker: 'DSH PLUGIN STORE · OPEN MARKETPLACE',
          leaderboardLabel: '插件排行榜',
          allCatsBtn: `全部 ${catalog.categories.length} 分类 ▾`,
        }
      : {
          fullTitle: `DeepSeek Guide — DeepSeek Harness (DSH) Plugin Store & Marketplace (${catalog.totalActive.toLocaleString()}+ Plugins)`,
          description: `Open-source DeepSeek Harness (DSH) plugin store & marketplace with ${catalog.totalActive.toLocaleString()}+ community plugins, one-line CLI install, and daily AI news.`,
          keywords:
            'DeepSeek Guide,DSH plugin store,DSH plugin marketplace,DeepSeek Harness plugins,DSH plugin,dsh plugin add,dshmarket,dsh.bundle,AI news,AI daily digest',
          faqHeading: 'FAQ · DeepSeek Harness Plugins',
          heroDesc: `Open-source DeepSeek Harness (DSH) plugin store with <strong>${catalog.totalActive.toLocaleString()}</strong> community plugins, one-line CLI install, and daily AI news.`,
          kicker: 'DSH PLUGIN STORE · OPEN MARKETPLACE',
          leaderboardLabel: 'Plugins Leaderboard',
          allCatsBtn: `All ${catalog.categories.length} categories ▾`,
        };

  const homeFaqs = getHomeFaqs(locale, urls);
  const homeJsonLd = buildHomeJsonLd({ locale, urls, topPlugins: top50 });
  const homeOgImage = buildOgImageUrl(urls, locale);

  const quickCats = catalog.categories.slice(0, 4);
  const quickCatLinks = quickCats
    .map(
      (cat) =>
        `<a href="${escHtml(urls.localizedPath(locale, `/categories/${cat.category}/`))}">${escHtml(
          dict.categoryLabels[cat.category] ?? cat.category,
        )}</a>`,
    )
    .join('\n');

  // Compute top popular project tags dynamically across the catalog
  const tagFreq = new Map<string, number>();
  for (const p of catalog.plugins) {
    for (const rawTag of p.insights?.tags ?? []) {
      const t = rawTag.trim().toLowerCase();
      if (!t || t.length < 2 || t.length > 22 || t === 'dsh' || t === 'dsh-plugin' || t === 'deepseek-harness') continue;
      tagFreq.set(t, (tagFreq.get(t) ?? 0) + 1);
    }
  }
  const hotTags = Array.from(tagFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const hotTagsHtml =
    hotTags.length > 0
      ? `<div class="hot-tags-row" aria-label="${locale === 'zh' ? '热门项目标签' : 'Popular Tags'}">
    <span class="hot-tags-label">${locale === 'zh' ? '热门标签' : 'Tags'}</span>
    ${hotTags
      .map(
        ([tag, cnt]) =>
          `<a class="hot-tag-chip" href="${escHtml(searchAction)}?q=${encodeURIComponent(tag)}">#${escHtml(tag)} <span class="mono muted">${cnt}</span></a>`,
      )
      .join('')}
  </div>`
      : '';

  const allCatPopoverItems = catalog.categories
    .map(
      (cat) =>
        `<a class="cat-pop-item" href="${escHtml(urls.localizedPath(locale, `/categories/${cat.category}/`))}"><span>${escHtml(
          dict.categoryLabels[cat.category] ?? cat.category,
        )}</span><span class="mono muted">${cat.count}</span></a>`,
    )
    .join('\n');

  const pagerInfo =
    locale === 'zh'
      ? `第 1 / ${totalPages} 页 · 共 ${catalog.totalActive.toLocaleString()} 个插件`
      : `Page 1 / ${totalPages} · ${catalog.totalActive.toLocaleString()} plugins`;
  const nextLabel = locale === 'zh' ? '下一页' : locale === 'ja' ? '次へ' : 'Next';

  const latestDigest = catalog.newsDigests[0] ?? null;
  const newsLocale: UiLocale = locale === 'zh' ? 'zh' : 'en';
  const isZhNews = newsLocale === 'zh';
  const topNewsArticles = (latestDigest?.articles.length ? latestDigest.articles : catalog.newsArticles).slice(0, 3);
  const totalNewsCount = latestDigest?.articles.length || catalog.newsArticles.length;

  // Compact single-line announcement ticker above the plugin leaderboard (keeps plugin store above the fold)
  const newsTickerHtml = latestDigest
    ? `<div class="home-news-ticker" role="region" aria-label="${escHtml(dict.aiNews)}">
  <a class="ticker-main" href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">
    <span class="ticker-badge">${isZhNews ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `AI Digest #${latestDigest.issueNumber}`}</span>
    <span class="ticker-title">${escHtml(isZhNews ? latestDigest.titleZh : latestDigest.titleEn)}</span>
  </a>
  <div class="ticker-actions">
    <span class="mono muted ticker-date">${escHtml(latestDigest.digestDate)}</span>
    <a class="link" href="${escHtml(urls.localizedPath(newsLocale, '/news/'))}">${isZhNews ? `今日 ${totalNewsCount} 篇深度报道 →` : `${totalNewsCount} AI stories →`}</a>
  </div>
</div>`
    : '';

  // Clean 3-column text-first Bento shelf below the plugin table (no blank gray thumbnails)
  const newsBentoShelfHtml =
    topNewsArticles.length > 0
      ? `<section class="home-news-shelf" aria-label="${escHtml(dict.aiNews)}">
  <div class="sec-bar">
    <span class="sec-bar-title">${
      latestDigest
        ? isZhNews
          ? `今日 AI 热点速览 · 第 ${latestDigest.issueNumber} 期 (${latestDigest.digestDate})`
          : `Today's AI Briefing · Issue #${latestDigest.issueNumber} (${latestDigest.digestDate})`
        : isZhNews
          ? '今日 AI 热点速览'
          : "Today's AI Briefing"
    }</span>
    <div class="home-news-links">
      ${latestDigest ? `<a href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">${isZhNews ? `阅读完整 AI 日报` : `Read Digest #${latestDigest.issueNumber}`}</a><span class="muted">·</span>` : ''}
      <a class="link" href="${escHtml(urls.localizedPath(newsLocale, '/news/'))}">${isZhNews ? `进入 AI 新闻中心 (${catalog.newsArticles.length}) →` : `All AI News (${catalog.newsArticles.length}) →`}</a>
    </div>
  </div>
  <div class="home-news-bento">
    ${topNewsArticles
      .map((a) => {
        const href = urls.localizedPath(newsLocale, articlePath(a));
        const title = isZhNews ? a.titleZh : a.titleEn;
        const takeaway = isZhNews ? a.takeawayZh : a.takeawayEn;
        const catLabel = getNewsCategoryLabel(a.category, newsLocale);
        return `<a class="bento-news-card" href="${escHtml(href)}">
      <div class="bento-news-top">
        <span class="cat-badge">${escHtml(catLabel)}</span>
        <span class="mono muted">${escHtml(a.digestDate.slice(5))}</span>
      </div>
      <h3>${escHtml(title)}</h3>
      ${takeaway ? `<p>${escHtml(takeaway)}</p>` : ''}
      <div class="bento-news-foot">
        <span class="muted">${escHtml(a.sourceName)}</span>
        <span class="bento-arrow">${isZhNews ? '阅读 →' : 'Read →'}</span>
      </div>
    </a>`;
      })
      .join('\n')}
  </div>
</section>`
      : '';

  const bodyHtml = `
<section class="hero hero-compact hero-banner">
  <div class="hero-left">
    <div class="hero-kicker mono"><span class="live-dot" aria-hidden="true"></span>${homeSeo.kicker}</div>
    <h1 class="hero-wordmark hero-gradient-title">DeepSeek Guide</h1>
    <p class="hero-desc hero-desc-compact">${homeSeo.heroDesc}</p>
    <div class="hero-kpis">
      <span class="hero-kpi"><strong class="mono">${catalog.totalActive.toLocaleString()}+</strong> ${locale === 'zh' ? '已收录插件' : 'Plugins'}</span>
      <span class="hero-kpi"><strong class="mono">${catalog.categories.length}</strong> ${locale === 'zh' ? '生态分类' : 'Categories'}</span>
      <a class="hero-kpi hero-kpi-link" href="${escHtml(urls.localizedPath(locale, '/guide/'))}">
        <strong>${locale === 'zh' ? 'Harness 实战指南' : 'Harness Guide'}</strong> →
      </a>
    </div>
  </div>
  <div class="hero-install-col">
    <div class="micro-label">
      <span>${locale === 'zh' ? '装进 DSH 客户端 · 原生插件商店 (123 KB)' : 'INSTALL DSH STORE PLUGIN (123 KB)'}</span>
      <span style="display:inline-flex;gap:10px;align-items:center;">
        <a class="micro-link" href="${escHtml(urls.localizedPath(locale, '/guide/install-store/'))}">${locale === 'zh' ? '安装教程 →' : 'Guide →'}</a>
        <button type="button" class="micro-link mono" data-copy-text="${escHtml(indexUrl)}" data-label-copy="index.json ↗" data-label-copied="${escHtml(dict.copied)}">
          <span class="copy-label">index.json ↗</span>
        </button>
      </span>
    </div>
    <div class="cmd-box cmd-box-dark">
      <code><span class="cmd-prefix">$</span>${escHtml(STORE_PREBUILT_TGZ_CMD)}</code>
      <button type="button" class="copy-btn copy-btn-dark" title="${escHtml(dict.copy)}" data-copy-text="${escHtml(STORE_PREBUILT_TGZ_CMD)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
  </div>
</section>

${newsTickerHtml}

<section class="search-section">
  <div class="micro-label"><span>${homeSeo.leaderboardLabel}</span><span class="mono">${catalog.totalActive.toLocaleString()} ${escHtml(dict.allPluginsCount)}</span></div>
  <form class="hero-search" action="${escHtml(searchAction)}" method="get">
    <svg class="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
    <input id="hero-search-input" type="search" name="q" placeholder="${escHtml(dict.searchPlaceholder)}" autocomplete="off" />
    <kbd class="kbd-hint mono">/</kbd>
    <div id="hero-search-dropdown" class="search-dropdown" data-catalog-url="${escHtml(catalogJsonHref)}" data-plugin-base="${escHtml(pluginBase)}"></div>
  </form>
  ${hotTagsHtml}
</section>

<div
  data-catalog-listing
  data-catalog-url="${escHtml(catalogJsonHref)}"
  data-plugin-base="${escHtml(pluginBase)}"
  data-search-base="${escHtml(searchAction)}"
  data-cat-base="${escHtml(urls.localizedPath(locale, '/categories'))}"
  data-copy-label="${escHtml(dict.copyCmdShort)}"
  data-copied-label="${escHtml(dict.copied)}"
  data-stars-label="${escHtml(dict.stars)}"
  data-empty-label="${escHtml(dict.noResults)}"
  data-locale="${locale}"
>
  <div class="toolbar-row">
    <div class="lb-tabs">
      <button type="button" data-sort="popular" class="active">${escHtml(dict.popularPlugins)} <span class="mono tab-num">(${catalog.totalActive.toLocaleString()})</span></button>
      <button type="button" data-sort="downloads">${escHtml(dict.mostDownloaded)}</button>
      <button type="button" data-sort="new">${escHtml(dict.newReleases)}</button>
      <button type="button" data-sort="name">${escHtml(dict.sortNameAZ)}</button>
    </div>
    <div class="toolbar-right">
      <div class="filter-toggles">
        <button type="button" data-filter="npm" class="toggle-pill">
          <span class="toggle-box"></span>
          <span>${escHtml(dict.filterNpmOnly)}</span>
        </button>
        <button type="button" data-filter="recent7d" class="toggle-pill">
          <span class="toggle-box"></span>
          <span>${escHtml(dict.filterRecent7d)}</span>
        </button>
      </div>
      <div class="quick-cats" aria-label="${escHtml(dict.categories)}">
        ${quickCatLinks}
      </div>
      <details class="cat-dropdown">
        <summary>${escHtml(homeSeo.allCatsBtn)}</summary>
        <div class="cat-popover">
          ${allCatPopoverItems}
        </div>
      </details>
      ${renderViewToggle(locale)}
    </div>
  </div>

  ${renderPluginListing({ plugins: top50, locale, urls, startRank: 1 })}

  ${
    totalPages > 1
      ? `<nav id="catalog-pager" class="home-pager" aria-label="Pagination">
          <span class="muted mono">${escHtml(pagerInfo)}</span>
          <button type="button" class="pill" data-page-delta="1">${escHtml(nextLabel)} →</button>
        </nav>`
      : ''
  }
</div>

${newsBentoShelfHtml}

<section class="home-faq" aria-labelledby="home-faq-title">
  <h2 id="home-faq-title">${escHtml(homeSeo.faqHeading)}</h2>
  <div class="faq-list">
    ${homeFaqs
      .map(
        (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
      <summary class="faq-q">${escHtml(item.question)}</summary>
      <p class="faq-a">${escHtml(item.answer)}</p>
    </details>`,
      )
      .join('\n')}
  </div>
</section>`;

  return renderLayout({
    locale,
    title: dict.tagline,
    fullTitle: homeSeo.fullTitle,
    description: homeSeo.description,
    keywords: homeSeo.keywords,
    pathWithoutLocale: '/',
    jsonLd: homeJsonLd,
    ogImage: homeOgImage,
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
