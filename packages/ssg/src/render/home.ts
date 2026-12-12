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
  const searchAction = urls.localizedPath(locale, '/search/');
  const pluginBase = urls.localizedPath(locale, '/plugins');
  const indexUrl = urls.absoluteUrl('/index.json');
  const top50 = catalog.plugins.slice(0, 50);
  const totalPages = Math.max(1, Math.ceil(catalog.totalActive / 50));

  const homeSeo =
    locale === 'zh'
      ? {
          fullTitle: `DeepSeek Guide — DSH 开放插件注册表 (${catalog.totalActive.toLocaleString()}+ 插件) 与每日 AI 日报`,
          description: `收录 ${catalog.totalActive.toLocaleString()}+ 款 DeepSeek Harness (DSH) 社区插件，支持按 GitHub Stars、npm 周下载量与 23 大分类筛选，提供 dsh plugin add 一行安装命令与每日 AI 热点日报。`,
          keywords:
            'DeepSeek Guide,DeepSeek Harness 插件,DSH 插件,DSH 插件商店,dsh plugin add,dshmarket,awesome-dsh-plugin,dsh.bundle,AI日报',
          faqHeading: 'FAQ · DeepSeek Harness 插件使用常见问题',
          heroDesc: `聚合 <strong>${catalog.totalActive.toLocaleString()}</strong> 款开源 DeepSeek Harness 插件与每日 AI 深度报道。用一行命令为你的 Agent 扩展工具、记忆与工作流能力。`,
          kicker: 'THE OPEN DEEPSEEK HARNESS REGISTRY',
          leaderboardLabel: 'PLUGINS LEADERBOARD',
          allCatsBtn: `全部 ${catalog.categories.length} 分类 ▾`,
        }
      : locale === 'ja'
        ? {
            fullTitle: `DeepSeek Guide — DSH プラグイン登録簿 (${catalog.totalActive.toLocaleString()}+ 件)`,
            description: `${catalog.totalActive.toLocaleString()}+ 件の DeepSeek Harness (dsh.bundle) プラグインを npm・GitHub から自動収集。Stars・ダウンロード数順の検索、dsh plugin add コマンドと AI 解説を提供。`,
            keywords: 'DeepSeek Guide,DeepSeek Harness プラグイン,DSH プラグイン,dsh plugin add,dshmarket,dsh.bundle',
            faqHeading: 'FAQ · DeepSeek Harness プラグイン',
            heroDesc: `npm と GitHub の <strong>${catalog.totalActive.toLocaleString()}</strong> 件の DeepSeek Harness プラグインを収録。1 行コマンドで Agent の機能を拡張。`,
            kicker: 'THE OPEN DEEPSEEK HARNESS REGISTRY',
            leaderboardLabel: 'PLUGINS LEADERBOARD',
            allCatsBtn: `全 ${catalog.categories.length} カテゴリ ▾`,
          }
        : {
            fullTitle: `DeepSeek Guide — Open DeepSeek Harness Plugin Registry (${catalog.totalActive.toLocaleString()}+ Plugins) & Daily AI Digest`,
            description: `Discover ${catalog.totalActive.toLocaleString()}+ DeepSeek Harness (DSH) plugins from npm & GitHub. Filter by Stars, weekly downloads, and 23 categories with one-line dsh plugin add commands and daily AI news.`,
            keywords:
              'DeepSeek Guide,DeepSeek Harness plugins,DSH plugin,DSH plugin store,dsh plugin add,dshmarket,awesome-dsh-plugin,dsh.bundle,AI daily digest',
            faqHeading: 'FAQ · DeepSeek Harness Plugins',
            heroDesc: `Indexing <strong>${catalog.totalActive.toLocaleString()}</strong> open-source DeepSeek Harness plugins and daily AI news. Extend your agent with a single install command.`,
            kicker: 'THE OPEN DEEPSEEK HARNESS REGISTRY',
            leaderboardLabel: 'PLUGINS LEADERBOARD',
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
  const newsLocale = locale === 'zh' ? 'zh' : 'en';
  const digestColHtml = latestDigest
    ? `<div class="action-col">
    <div class="micro-label">
      <span>${locale === 'zh' ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `DAILY AI DIGEST · ISSUE #${latestDigest.issueNumber}`}</span>
      <a class="micro-link" href="${escHtml(urls.localizedPath(newsLocale, '/news/'))}">${escHtml(latestDigest.digestDate)} · ${locale === 'zh' ? '全部新闻 ↗' : 'All News ↗'}</a>
    </div>
    <a class="digest-inline" href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">
      <span class="digest-inline-title">${escHtml(locale === 'zh' ? latestDigest.titleZh : latestDigest.titleEn)}</span>
      <span class="digest-inline-meta">${latestDigest.articles.length} ${locale === 'zh' ? '篇 →' : 'stories →'}</span>
    </a>
  </div>`
    : `<div class="action-col">
    <div class="micro-label">
      <span>${escHtml(dict.indexSourceLabel)}</span>
      <span>DSH 0.2.1+</span>
    </div>
    <div class="cmd-box">
      <code>${escHtml(indexUrl)}</code>
      <button type="button" class="copy-btn" data-copy-text="${escHtml(indexUrl)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
  </div>`;

  const bodyHtml = `
<section class="hero">
  <div>
    <h1 class="hero-wordmark">DSH HUB</h1>
    <div class="hero-kicker">${homeSeo.kicker}</div>
  </div>
  <p class="hero-desc">${homeSeo.heroDesc}</p>
</section>

<section class="action-strip">
  <div class="action-col">
    <div class="micro-label">
      <span>${escHtml(dict.tryItNow)}</span>
      <button type="button" class="micro-link" data-copy-text="${escHtml(indexUrl)}" data-label-copy="index.json ↗" data-label-copied="${escHtml(dict.copied)}">
        <span class="copy-label">index.json ↗</span>
      </button>
    </div>
    <div class="cmd-box">
      <code><span class="cmd-prefix">$</span>dsh plugin --profile web add dshmarket</code>
      <button type="button" class="copy-btn" title="${escHtml(dict.copy)}" data-copy-text="dsh plugin --profile web add dshmarket" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
  </div>
  ${digestColHtml}
</section>

<section class="search-section">
  <div class="micro-label"><span>${homeSeo.leaderboardLabel}</span></div>
  <form class="hero-search" action="${escHtml(searchAction)}" method="get">
    <svg class="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
    <input id="hero-search-input" type="search" name="q" placeholder="${escHtml(dict.searchPlaceholder)}" autocomplete="off" />
    <kbd class="kbd-hint mono">/</kbd>
    <div id="hero-search-dropdown" class="search-dropdown" data-catalog-url="${escHtml(catalogJsonHref)}" data-plugin-base="${escHtml(pluginBase)}"></div>
  </form>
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
      <button type="button" data-sort="popular" class="active">${escHtml(dict.popularPlugins)} (${catalog.totalActive.toLocaleString()})</button>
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
