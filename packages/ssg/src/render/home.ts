import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildHomeJsonLd, buildOgImageUrl, getHomeFaqs } from '../seo.js';
import type { SsgCatalogData } from '../types.js';
import { renderLayout } from './layout.js';
import { articlePath, digestPath, getNewsCategoryLabel } from './news.js';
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
          fullTitle: `DeepSeek Guide — 每日 AI 热点日报 & DSH 开放插件注册表 (${catalog.totalActive.toLocaleString()}+ 插件)`,
          description: `每日精选 10–20 篇 AI 热点深度报道与独立 AI 日报，并实时收录 ${catalog.totalActive.toLocaleString()}+ 款 DeepSeek Harness (DSH) 社区插件与一行安装命令。`,
          keywords:
            'DeepSeek Guide,AI新闻,AI日报,DeepSeek Harness 插件,DSH 插件,DSH 插件商店,dsh plugin add,dshmarket,awesome-dsh-plugin,dsh.bundle',
          faqHeading: 'FAQ · DeepSeek Harness 插件使用常见问题',
          heroDesc: `每日精选前沿 <strong>AI 深度新闻与日报</strong>，并聚合 <strong>${catalog.totalActive.toLocaleString()}</strong> 款开源 DeepSeek Harness 插件。`,
          kicker: 'DAILY AI NEWS & OPEN DSH REGISTRY',
          leaderboardLabel: 'PLUGINS LEADERBOARD',
          allCatsBtn: `全部 ${catalog.categories.length} 分类 ▾`,
        }
      : locale === 'ja'
        ? {
            fullTitle: `DeepSeek Guide — AI ニュース日報 & DSH プラグイン登録簿 (${catalog.totalActive.toLocaleString()}+ 件)`,
            description: `毎日の AI ニュースと ${catalog.totalActive.toLocaleString()}+ 件の DeepSeek Harness (dsh.bundle) プラグインを収録。`,
            keywords: 'DeepSeek Guide,AIニュース,DeepSeek Harness プラグイン,DSH プラグイン,dsh plugin add,dshmarket,dsh.bundle',
            faqHeading: 'FAQ · DeepSeek Harness プラグイン',
            heroDesc: `毎日の <strong>AI ニュース・日報</strong> と <strong>${catalog.totalActive.toLocaleString()}</strong> 件の DeepSeek Harness プラグインを収録。`,
            kicker: 'DAILY AI NEWS & OPEN DSH REGISTRY',
            leaderboardLabel: 'PLUGINS LEADERBOARD',
            allCatsBtn: `全 ${catalog.categories.length} カテゴリ ▾`,
          }
        : {
            fullTitle: `DeepSeek Guide — Daily AI News Digest & Open DSH Plugin Registry (${catalog.totalActive.toLocaleString()}+ Plugins)`,
            description: `Daily curated AI news stories & digest paired with ${catalog.totalActive.toLocaleString()}+ DeepSeek Harness (DSH) plugins from npm & GitHub.`,
            keywords:
              'DeepSeek Guide,AI news,AI daily digest,DeepSeek Harness plugins,DSH plugin,dsh plugin add,dshmarket,dsh.bundle',
            faqHeading: 'FAQ · DeepSeek Harness Plugins',
            heroDesc: `Daily <strong>AI news &amp; digest</strong> alongside <strong>${catalog.totalActive.toLocaleString()}</strong> open-source DeepSeek Harness plugins.`,
            kicker: 'DAILY AI NEWS & OPEN DSH REGISTRY',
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
  const newsLocale: UiLocale = locale === 'zh' ? 'zh' : 'en';
  const isZhNews = newsLocale === 'zh';
  const topNewsArticles = (latestDigest?.articles.length ? latestDigest.articles : catalog.newsArticles).slice(0, 5);
  const totalNewsCount = latestDigest?.articles.length || catalog.newsArticles.length;

  const newsShowcaseHtml =
    latestDigest || topNewsArticles.length > 0
      ? `<section class="home-news-showcase" aria-label="${escHtml(dict.aiNews)}">
  <div class="sec-bar">
    <span class="sec-bar-title">${
      latestDigest
        ? isZhNews
          ? `AI 热点新闻 · AI 日报 · 第 ${latestDigest.issueNumber} 期 (${latestDigest.digestDate})`
          : `TODAY'S AI NEWS · DAILY DIGEST #${latestDigest.issueNumber} (${latestDigest.digestDate})`
        : isZhNews
          ? 'AI 热点新闻'
          : "TODAY'S AI NEWS"
    }</span>
    <div class="home-news-links mono">
      <a href="${escHtml(urls.localizedPath(newsLocale, '/news/daily/'))}">${isZhNews ? 'AI 日报归档' : 'Digest Archive'}</a>
      <span class="muted">·</span>
      <a href="${escHtml(urls.localizedPath(newsLocale, '/news/'))}">${isZhNews ? `全部 ${totalNewsCount} 篇深度报道 →` : `All ${totalNewsCount} stories →`}</a>
    </div>
  </div>

  <div class="home-news-grid">
    ${
      latestDigest
        ? `<div class="home-digest-card">
      <div class="micro-label">
        <span>${isZhNews ? `AI 日报 · 第 ${latestDigest.issueNumber} 期` : `DAILY AI DIGEST · ISSUE #${latestDigest.issueNumber}`}</span>
        <span>${latestDigest.articles.length} ${isZhNews ? '篇深度报道' : 'stories'}</span>
      </div>
      <h2><a href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">${escHtml(isZhNews ? latestDigest.titleZh : latestDigest.titleEn)}</a></h2>
      <p class="home-digest-intro">${escHtml(isZhNews ? latestDigest.introZh : latestDigest.introEn)}</p>
      ${
        (isZhNews ? latestDigest.trendsZh : latestDigest.trendsEn).length > 0
          ? `<ul class="home-digest-trends">
        ${(isZhNews ? latestDigest.trendsZh : latestDigest.trendsEn)
          .slice(0, 3)
          .map((t) => `<li>${escHtml(t)}</li>`)
          .join('')}
      </ul>`
          : ''
      }
      <div class="home-digest-actions">
        <a class="btn-primary" href="${escHtml(urls.localizedPath(newsLocale, digestPath(latestDigest.digestDate)))}">${isZhNews ? `阅读第 ${latestDigest.issueNumber} 期 AI 日报 →` : `Read Digest #${latestDigest.issueNumber} →`}</a>
        <a class="link mono" style="font-size:12.5px;" href="${escHtml(urls.localizedPath(newsLocale, '/news/'))}">${isZhNews ? '进入 AI 新闻中心' : 'Open AI News'}</a>
      </div>
    </div>`
        : ''
    }

    <div class="home-news-wire">
      <div class="micro-label">
        <span>${isZhNews ? '今日精选深度报道' : 'TOP AI HEADLINES'}</span>
        <span>TOP ${topNewsArticles.length}</span>
      </div>
      ${topNewsArticles
        .map((a, idx) => {
          const href = urls.localizedPath(newsLocale, articlePath(a));
          const title = isZhNews ? a.titleZh : a.titleEn;
          const takeaway = isZhNews ? a.takeawayZh : a.takeawayEn;
          const catLabel = getNewsCategoryLabel(a.category, newsLocale);
          return `<article class="home-wire-row${a.coverImageUrl ? ' has-thumb' : ''}">
        <span class="home-wire-rank mono">${String(idx + 1).padStart(2, '0')}</span>
        <div class="home-wire-body">
          <div class="home-wire-meta mono">
            <span>${escHtml(catLabel)}</span>
            <span>${escHtml(a.sourceName)}</span>
          </div>
          <h3><a href="${escHtml(href)}">${escHtml(title)}</a></h3>
          ${takeaway ? `<p>${escHtml(takeaway)}</p>` : ''}
        </div>
        ${
          a.coverImageUrl
            ? `<a class="home-wire-thumb-link" href="${escHtml(href)}" aria-hidden="true" tabindex="-1"><img class="home-wire-thumb" src="${escHtml(a.coverImageUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement&&this.parentElement.remove()" /></a>`
            : ''
        }
      </article>`;
        })
        .join('\n')}
    </div>
  </div>
</section>`
      : '';

  const bodyHtml = `
<section class="hero hero-compact">
  <div>
    <h1 class="hero-wordmark">DeepSeek Guide</h1>
    <div class="hero-kicker">${homeSeo.kicker}</div>
    <p class="hero-desc hero-desc-compact">${homeSeo.heroDesc}</p>
  </div>
  <div class="hero-install-col">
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
</section>

${newsShowcaseHtml}

<section class="search-section">
  <div class="micro-label"><span>${homeSeo.leaderboardLabel}</span><span>${catalog.totalActive.toLocaleString()} ${escHtml(dict.allPluginsCount)}</span></div>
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
