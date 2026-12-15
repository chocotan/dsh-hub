import { DSH_PRIMARY_CATEGORIES, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { renderLayout } from './layout.js';
import { renderViewToggle } from './table.js';

export function renderSearchPage(params: {
  locale: UiLocale;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
  catalogJsonHref: string;
}): string {
  const { locale, urls, config, cssHref, jsHref, catalogJsonHref } = params;
  const dict = getDictionary(locale);
  const pluginBase = urls.localizedPath(locale, '/plugins');
  const allCatLabel = locale === 'zh' ? '全部分类' : locale === 'ja' ? '全カテゴリ' : 'All Categories';

  const bodyHtml = `
<nav class="page-breadcrumb mono" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(dict.searchButton)}</span>
</nav>

<div class="page-header">
  <div>
    <h1>${escHtml(dict.searchButton)}</h1>
    <p>${escHtml(dict.searchPlaceholder)}</p>
  </div>
</div>

<div
  data-search-page
  data-catalog-url="${escHtml(catalogJsonHref)}"
  data-plugin-base="${escHtml(pluginBase)}"
  data-search-base="${escHtml(urls.localizedPath(locale, '/search/'))}"
  data-cat-base="${escHtml(urls.localizedPath(locale, '/categories'))}"
  data-copy-label="${escHtml(dict.copyCmdShort)}"
  data-copied-label="${escHtml(dict.copied)}"
  data-stars-label="${escHtml(dict.stars)}"
  data-empty-label="${escHtml(dict.noResults)}"
  data-locale="${locale}"
>
  <form id="static-search-form" class="search-bar-form">
    <input id="hero-search-input" type="search" name="q" placeholder="${escHtml(dict.searchPlaceholder)}" class="field field-grow" autocomplete="off" />
    <select id="search-category" name="category" class="field">
      <option value="">${escHtml(allCatLabel)}</option>
      ${DSH_PRIMARY_CATEGORIES.map((c) => `<option value="${c}">${escHtml(dict.categoryLabels[c] ?? c)}</option>`).join('')}
    </select>
    <select id="search-sort" name="sort" class="field">
      <option value="popular">${escHtml(dict.popularPlugins)}</option>
      <option value="downloads">${escHtml(dict.mostDownloaded)}</option>
      <option value="new">${escHtml(dict.newReleases)}</option>
      <option value="name">${escHtml(dict.sortNameAZ)}</option>
    </select>
    <label class="toggle-pill" style="height:40px;padding:0 12px;">
      <input id="search-npm-only" type="checkbox" style="accent-color:var(--accent);" />
      <span>${escHtml(dict.filterNpmOnly)}</span>
    </label>
    <button type="submit" class="btn-primary" style="height:40px;">${escHtml(dict.searchButton)}</button>
  </form>

  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
    <div id="search-status" class="mono muted" style="font-size:12.5px;"></div>
    ${renderViewToggle(locale)}
  </div>

  <div id="search-cards-panel" class="pcard-grid" style="display:none;"></div>

  <div id="search-table-panel" class="table-wrap" style="display:none;">
    <table class="data-table lb-table">
      <thead>
        <tr>
          <th class="col-rank">#</th>
          <th>${escHtml(dict.colPlugin)}</th>
          <th class="col-runtime">${escHtml(dict.colRuntime)}</th>
          <th class="col-metrics">${escHtml(dict.colMetrics)}</th>
          <th class="col-action">${escHtml(dict.colAction)}</th>
        </tr>
      </thead>
      <tbody id="search-tbody"></tbody>
    </table>
  </div>

  <nav id="search-pager" class="pager-bar mono" aria-label="Pagination"></nav>
</div>`;

  return renderLayout({
    locale,
    title: dict.searchButton,
    description: dict.searchPlaceholder,
    pathWithoutLocale: '/search/',
    noindex: true,
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
