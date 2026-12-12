import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildHomeJsonLd, buildOgImageUrl, getHomeFaqs } from '../seo.js';
import type { SsgCatalogData } from '../types.js';
import { renderLayout } from './layout.js';
import { digestPath } from './news.js';
import { renderPluginTable } from './table.js';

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
  const homeHref = urls.localizedPath(locale, '/');
  const searchAction = urls.localizedPath(locale, '/search/');
  const pluginBase = urls.localizedPath(locale, '/plugins');
  const indexUrl = urls.absoluteUrl('/index.json');
  const top50 = catalog.plugins.slice(0, 50);
  const totalPages = Math.max(1, Math.ceil(catalog.totalActive / 50));

  const homeSeo =
    locale === 'zh'
      ? {
          fullTitle: `DSH 插件商店 & 注册表 (${catalog.totalActive.toLocaleString()}+ DeepSeek Harness 插件) — 安装命令与 AI 指南`,
          description: `收录 ${catalog.totalActive.toLocaleString()}+ 款 DeepSeek Harness (DSH) 社区插件，支持按 GitHub Stars、npm 周下载量与 23 大分类筛选，提供 dsh plugin add 一行安装命令与 AI 项目深度指南。`,
          keywords:
            'DeepSeek Harness 插件,DSH 插件,DSH 插件商店,DSH 插件市场,dsh plugin add,dshmarket,awesome-dsh-plugin,dsh.bundle,Cordis 插件',
          faqHeading: 'DeepSeek Harness (DSH) 插件使用常见问题',
        }
      : locale === 'ja'
        ? {
            fullTitle: `DSH プラグインストア & 登録簿 (${catalog.totalActive.toLocaleString()}+ DeepSeek Harness プラグイン) — 導入ガイド`,
            description: `${catalog.totalActive.toLocaleString()}+ 件の DeepSeek Harness (dsh.bundle) プラグインを npm・GitHub から自動収集。Stars・ダウンロード数順の検索、dsh plugin add コマンドと AI 解説を提供。`,
            keywords: 'DeepSeek Harness プラグイン,DSH プラグイン,DSH プラグインストア,dsh plugin add,dshmarket,dsh.bundle',
            faqHeading: 'DeepSeek Harness (DSH) プラグイン FAQ',
          }
        : {
            fullTitle: `DSH Plugin Store & Registry (${catalog.totalActive.toLocaleString()}+ DeepSeek Harness Plugins) — dsh plugin add`,
            description: `Discover ${catalog.totalActive.toLocaleString()}+ verified DeepSeek Harness (DSH) plugins from npm & GitHub. Filter by Stars, weekly downloads, and 23 categories with one-line dsh plugin add commands and AI guides.`,
            keywords:
              'DeepSeek Harness plugins,DSH plugin,DSH plugin store,DSH plugin market,dsh plugin add,dshmarket,awesome-dsh-plugin,dsh.bundle,Cordis plugins',
            faqHeading: 'DeepSeek Harness (DSH) Plugin FAQ',
          };

  const homeFaqs = getHomeFaqs(locale, urls);
  const homeJsonLd = buildHomeJsonLd({ locale, urls, topPlugins: top50 });
  const homeOgImage = buildOgImageUrl(urls, locale);

  const catPills = catalog.categories
    .map(
      (cat) =>
        `<a class="cat-pill" href="${escHtml(urls.localizedPath(locale, `/categories/${cat.category}/`))}"><span>${escHtml(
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
  const newsLocale = locale === 'zh' ? 'zh' : 'en';
  const newsStripHtml = latestDigest
    ? `<section class="panel home-news-strip" aria-label="${escHtml(dict.aiDailyDigest)}">
  <div class="home-news-strip-left">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;" class="mono">
      <span class="pill pill-accent">${locale === 'zh' ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `AI Daily Digest #${latestDigest.issueNumber}`}</span>
      <span class="muted">${escHtml(latestDigest.digestDate)} · ${latestDigest.articles.length} ${locale === 'zh' ? '篇深度报道' : 'articles'}</span>
    </div>
    <a class="home-news-strip-title" href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">${escHtml(locale === 'zh' ? latestDigest.titleZh : latestDigest.titleEn)}</a>
  </div>
  <div class="home-news-strip-actions mono">
    <a class="pill pill-accent" style="padding:6px 12px;" href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">${locale === 'zh' ? '看本期日报 →' : 'Read Digest →'}</a>
    <a class="pill" style="padding:6px 12px;" href="${escHtml(urls.localizedPath(newsLocale, '/news/'))}">${locale === 'zh' ? '全部 AI 新闻' : 'All AI News'}</a>
  </div>
</section>`
    : '';

  const bodyHtml = `
<section class="hero">
  <div class="hero-left">
    <div class="hero-kicker mono muted">
      <span>${catalog.totalActive.toLocaleString()} ${escHtml(dict.allPluginsCount)}</span>
      <span>·</span>
      <span>npm · GitHub · dsh.bundle</span>
    </div>
    <h1>${escHtml(dict.heroTitle)}</h1>
    <p class="sec-text">${escHtml(dict.heroSubtitle)}</p>
  </div>
  <div class="hero-right">
    <div class="try-label mono muted">${escHtml(dict.tryItNow)}</div>
    <div class="cmd-box">
      <code><span class="cmd-prefix">$</span>dsh plugin --profile web add dshmarket</code>
      <button type="button" class="copy-btn" data-copy-text="dsh plugin --profile web add dshmarket" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
    <div class="index-bar mono">
      <span class="muted">${escHtml(dict.indexSourceLabel)}:</span>
      <code class="index-url">${escHtml(indexUrl)}</code>
      <button type="button" class="copy-btn" style="padding:2px 7px;font-size:11px;" data-copy-text="${escHtml(indexUrl)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
  </div>
</section>

${newsStripHtml}

<section class="search-section">
  <form class="hero-search" action="${escHtml(searchAction)}" method="get">
    <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
    <input id="hero-search-input" type="search" name="q" placeholder="${escHtml(dict.searchPlaceholder)}" autocomplete="off" />
    <kbd class="kbd-hint mono">/</kbd>
    <div id="hero-search-dropdown" class="search-dropdown" data-catalog-url="${escHtml(catalogJsonHref)}" data-plugin-base="${escHtml(pluginBase)}"></div>
  </form>

  <div class="cat-strip" aria-label="${escHtml(dict.categories)}">
    <a class="cat-pill active" href="${escHtml(homeHref)}">
      <span>${escHtml(dict.allLabel)}</span>
      <span class="mono muted">${catalog.totalActive.toLocaleString()}</span>
    </a>
    ${catPills}
  </div>
</section>

<div
  data-catalog-listing
  data-catalog-url="${escHtml(catalogJsonHref)}"
  data-plugin-base="${escHtml(pluginBase)}"
  data-copy-label="${escHtml(dict.copyCmdShort)}"
  data-copied-label="${escHtml(dict.copied)}"
  data-stars-label="${escHtml(dict.stars)}"
  data-empty-label="${escHtml(dict.noResults)}"
  data-locale="${locale}"
>
  <div class="toolbar-row">
    <div class="lb-tabs">
      <button type="button" data-sort="popular" class="active">${escHtml(dict.popularPlugins)}</button>
      <button type="button" data-sort="downloads">${escHtml(dict.mostDownloaded)}</button>
      <button type="button" data-sort="new">${escHtml(dict.newReleases)}</button>
      <button type="button" data-sort="name">${escHtml(dict.sortNameAZ)}</button>
    </div>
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
  </div>

  ${renderPluginTable({ plugins: top50, locale, urls, startRank: 1 })}

  ${
    totalPages > 1
      ? `<nav id="catalog-pager" class="home-pager mono" aria-label="Pagination">
          <span class="muted">${escHtml(pagerInfo)}</span>
          <button type="button" class="pill" data-page-delta="1">${escHtml(nextLabel)} →</button>
        </nav>`
      : ''
  }
</div>

<section class="home-faq" aria-labelledby="home-faq-title">
  <h2 id="home-faq-title">${escHtml(homeSeo.faqHeading)}</h2>
  <div class="faq-list">
    ${homeFaqs
      .map(
        (item, idx) => `<details class="panel faq-item"${idx === 0 ? ' open' : ''}>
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
