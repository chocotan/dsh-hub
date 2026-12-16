import type { Category, UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildCategoryJsonLd, buildOgImageUrl } from '../seo.js';
import type { SsgPluginRecord } from '../types.js';
import { renderLayout } from './layout.js';
import { renderPluginListing, renderViewToggle } from './table.js';

export function renderCategoryPage(params: {
  locale: UiLocale;
  category: Category;
  plugins: readonly SsgPluginRecord[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
  catCatalogJsonHref: string;
}): string {
  const { locale, category, plugins, urls, config, cssHref, jsHref, catCatalogJsonHref } = params;
  const dict = getDictionary(locale);
  const label = dict.categoryLabels[category] ?? category;
  const guidance = dict.categoryGuidance[category];
  const pluginBase = urls.localizedPath(locale, '/plugins');
  const top50 = plugins.slice(0, 50);
  const totalPages = Math.max(1, Math.ceil(plugins.length / 50));

  const seoFullTitle =
    locale === 'zh'
      ? `DeepSeek Harness ${label}插件大全 (${plugins.length.toLocaleString()} 款) — DSH 插件商店`
      : locale === 'ja'
        ? `DeepSeek Harness ${label} プラグイン一覧 (${plugins.length.toLocaleString()} 件) — DSH ストア`
        : `Best DeepSeek Harness ${label} Plugins (${plugins.length.toLocaleString()}) — DSH Plugin Store`;

  const seoDescription = guidance
    ? `${guidance} (${plugins.length.toLocaleString()} DSH plugins)`
    : locale === 'zh'
      ? `浏览 ${plugins.length.toLocaleString()} 款 DeepSeek Harness ${label}类插件，支持按 GitHub Stars 与 npm 周下载量排序并提供一键 dsh plugin add 安装命令。`
      : `Browse ${plugins.length.toLocaleString()} DeepSeek Harness ${label} plugins ranked by GitHub Stars and weekly npm downloads with one-line dsh plugin add commands.`;

  const catJsonLd = buildCategoryJsonLd({
    locale,
    urls,
    category,
    label,
    description: seoDescription,
    total: plugins.length,
    items: top50,
  });

  const pagerInfo =
    locale === 'zh'
      ? `第 1 / ${totalPages} 页 · 共 ${plugins.length.toLocaleString()} 个插件`
      : `Page 1 / ${totalPages} · ${plugins.length.toLocaleString()} plugins`;
  const nextLabel = locale === 'zh' ? '下一页' : locale === 'ja' ? '次へ' : 'Next';

  const bodyHtml = `
<nav class="page-breadcrumb mono" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(dict.categories)}</span>
  <span class="sep">/</span>
  <span class="sec-text">${escHtml(label)}</span>
</nav>

<div
  data-catalog-listing
  data-catalog-url="${escHtml(catCatalogJsonHref)}"
  data-plugin-base="${escHtml(pluginBase)}"
  data-search-base="${escHtml(urls.localizedPath(locale, '/search/'))}"
  data-cat-base="${escHtml(urls.localizedPath(locale, '/categories'))}"
  data-copy-label="${escHtml(dict.copyCmdShort)}"
  data-copied-label="${escHtml(dict.copied)}"
  data-stars-label="${escHtml(dict.stars)}"
  data-empty-label="${escHtml(dict.noResults)}"
  data-locale="${locale}"
>
  <div class="page-header">
    <div>
      <h1>${escHtml(label)}<span class="badge-count">(${plugins.length.toLocaleString()})</span></h1>
      ${guidance ? `<p>${escHtml(guidance)}</p>` : ''}
    </div>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <div class="cat-sort-tabs">
        <button type="button" data-sort="popular" class="active">${escHtml(dict.stars)}</button>
        <button type="button" data-sort="downloads">${escHtml(dict.downloadsWeek)}</button>
        <button type="button" data-sort="recent">${escHtml(dict.published)}</button>
      </div>
      ${renderViewToggle(locale)}
    </div>
  </div>

  ${renderPluginListing({ plugins: top50, locale, urls, startRank: 1 })}

  ${
    totalPages > 1
      ? `<nav id="catalog-pager" class="pager-bar mono" aria-label="Pagination">
          <span class="muted">${escHtml(pagerInfo)}</span>
          <button type="button" class="pill" data-page-delta="1">${escHtml(nextLabel)} →</button>
        </nav>`
      : ''
  }
</div>`;

  return renderLayout({
    locale,
    title: `${label} — ${dict.categories}`,
    fullTitle: seoFullTitle,
    description: seoDescription,
    keywords: `${label},DeepSeek Harness,DSH plugin,dsh.bundle,${category}`,
    pathWithoutLocale: `/categories/${category}/`,
    ...(category === 'theme'
      ? { noindex: true, canonicalUrlOverride: urls.absoluteLocalizedUrl(locale, '/themes/') }
      : {}),
    jsonLd: catJsonLd,
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
