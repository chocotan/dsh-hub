import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildOgImageUrl } from '../seo.js';
import type { SsgCatalogData, SsgPluginRecord } from '../types.js';
import { renderLayout } from './layout.js';
import { renderPluginListing, renderViewToggle } from './table.js';

const EXTRA_THEME_TAG_RE = /^(theme|themes|skin|skins|wallpaper|css-theme|dark-theme|light-theme)$/i;
const DARK_THEME_RE =
  /\b(dark|night|obsidian|black|amoled|dracula|nord|tokyo|midnight|monokai|cyberpunk|neon|shadow|slate|charcoal|catppuccin)\b|深色|暗黑|夜间|黑夜|赛博|极夜|纯黑/i;
const LIGHT_THEME_RE =
  /\b(light|white|paper|day|latte|solarized|eye|warm|cream|pastel|minimal|clean|claude|apple|macos|notion|github)\b|浅色|亮色|护眼|暖白|纸感|米白|日间|极简/i;
const WALLPAPER_THEME_RE =
  /\b(wallpaper|background|glass|glassmorphism|blur|acrylic|frosted|transparent|anime|live|animated|particle|gradient|aurora|dynamic)\b|壁纸|背景|毛玻璃|磨砂|半透明|透明|动效|动态|二次元|渐变|极光/i;

function themeCorpus(p: SsgPluginRecord): string {
  return [
    p.displayName,
    p.slug,
    p.description ?? '',
    p.insights?.tldrZh ?? '',
    p.insights?.tldrEn ?? '',
    ...(p.insights?.tags ?? []),
  ].join(' ');
}

/**
 * Collects all DeepSeek Harness theme & skin plugins:
 * every plugin categorized as `theme` plus plugins explicitly tagged with theme/skin/wallpaper.
 */
export function collectThemePlugins(catalog: SsgCatalogData): SsgPluginRecord[] {
  const seen = new Set<string>();
  const out: SsgPluginRecord[] = [];

  for (const p of catalog.byCategory.get('theme') ?? []) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      out.push(p);
    }
  }

  for (const p of catalog.plugins) {
    if (seen.has(p.id)) continue;
    const tags = p.insights?.tags ?? [];
    if (tags.some((t) => EXTRA_THEME_TAG_RE.test(t))) {
      seen.add(p.id);
      out.push(p);
    }
  }

  out.sort((a, b) => b.stars - a.stars || b.weeklyDownloads - a.weeklyDownloads || a.displayName.localeCompare(b.displayName));
  return out;
}

export function renderThemesPage(params: {
  locale: UiLocale;
  themes: readonly SsgPluginRecord[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
  themesJsonHref: string;
}): string {
  const { locale, themes, urls, config, cssHref, jsHref, themesJsonHref } = params;
  const isZh = locale === 'zh';
  const dict = getDictionary(locale);
  const pluginBase = urls.localizedPath(locale, '/plugins');
  const top50 = themes.slice(0, 50);
  const totalPages = Math.max(1, Math.ceil(themes.length / 50));

  let npmCount = 0;
  let darkCount = 0;
  let lightCount = 0;
  let wallpaperCount = 0;
  for (const p of themes) {
    if (p.npmPackageName) npmCount++;
    const corpus = themeCorpus(p);
    if (DARK_THEME_RE.test(corpus)) darkCount++;
    if (LIGHT_THEME_RE.test(corpus)) lightCount++;
    if (WALLPAPER_THEME_RE.test(corpus)) wallpaperCount++;
  }

  const pageTitle = isZh
    ? `DeepSeek Harness (DSH) 主题与皮肤商店 (${themes.length.toLocaleString()} 款) — 深色/护眼/壁纸主题大全 | DeepSeek Guide`
    : `DeepSeek Harness (DSH) Themes & Skins (${themes.length.toLocaleString()}) — Dark, Light & Glass Themes | DeepSeek Guide`;

  const description = isZh
    ? `精选 ${themes.length.toLocaleString()} 款 DeepSeek Harness (DSH) 主题与外观皮肤插件，覆盖深色暗黑、浅色护眼、毛玻璃与动态壁纸风格，支持一行 dsh plugin add 安装与商店免重启一键换肤。`
    : `Browse ${themes.length.toLocaleString()} community themes and skins for DeepSeek Harness (DSH) — dark, light, glassmorphism, and wallpaper themes with one-line install and zero-restart switching.`;

  const themesUrl = urls.absoluteLocalizedUrl(locale, '/themes/');
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: isZh ? 'DeepSeek Harness 主题与皮肤商店' : 'DeepSeek Harness Themes & Skins Store',
        description,
        url: themesUrl,
        inLanguage: isZh ? 'zh-CN' : 'en',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: themes.length,
          itemListElement: top50.slice(0, 20).map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: p.displayName,
            url: urls.absoluteLocalizedUrl(locale, `/plugins/${p.slug}/`),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: dict.siteName,
            item: urls.absoluteLocalizedUrl(locale, '/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: isZh ? '主题商店' : 'Themes',
            item: themesUrl,
          },
        ],
      },
    ],
  };

  const pagerInfo = isZh
    ? `第 1 / ${totalPages} 页 · 共 ${themes.length.toLocaleString()} 款主题`
    : `Page 1 / ${totalPages} · ${themes.length.toLocaleString()} themes`;
  const nextLabel = isZh ? '下一页' : 'Next';
  const storeGuideHref = urls.localizedPath(locale, '/guide/install-store/');
  const submitHref = urls.localizedPath(locale, '/submit/');

  const bodyHtml = `
<nav class="page-breadcrumb mono" aria-label="Breadcrumb">
  <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
  <span class="sep">/</span>
  <span class="sec-text">${isZh ? '主题商店' : 'Themes'}</span>
</nav>

<section class="themes-hero">
  <div class="themes-hero-main">
    <div class="themes-kicker mono">${isZh ? 'DSH 主题与外观商店 · ZERO-RESTART THEMES' : 'DSH THEME STORE · ZERO-RESTART SWITCHING'}</div>
    <h1>${isZh ? `DeepSeek Harness 主题与皮肤商店` : `DeepSeek Harness Themes &amp; Skins`}<span class="badge-count">(${themes.length.toLocaleString()})</span></h1>
    <p>${
      isZh
        ? '汇集全网热门 DSH 视觉主题、暗黑配色、护眼浅色、毛玻璃与动态壁纸插件。安装「DeepSeek Guide 客户端商店」后可在 DSH 侧边栏免重启实时切换已装主题。'
        : 'Explore community color schemes, dark/light presets, glassmorphism styles, and wallpaper skins for DeepSeek Harness. Install the DeepSeek Guide DSH plugin to switch installed themes live with zero restart.'
    }</p>
    <div class="themes-hero-actions">
      <a class="btn-primary" href="${escHtml(storeGuideHref)}">${isZh ? '安装客户端商店（免重启换肤）' : 'Install DSH Store (Live Switcher)'}</a>
      <a class="pill themes-sub-cta" href="${escHtml(submitHref)}">${isZh ? '提交你的主题 →' : 'Submit a Theme →'}</a>
    </div>
  </div>
  <div class="themes-stats-grid mono">
    <div class="themes-stat">
      <strong>${themes.length.toLocaleString()}</strong>
      <span>${isZh ? '全部主题' : 'Total Themes'}</span>
    </div>
    <div class="themes-stat">
      <strong>${npmCount.toLocaleString()}</strong>
      <span>${isZh ? 'npm 一键装' : 'npm Prebuilt'}</span>
    </div>
    <div class="themes-stat">
      <strong>${darkCount.toLocaleString()}</strong>
      <span>${isZh ? '深色 / 暗黑' : 'Dark / Night'}</span>
    </div>
    <div class="themes-stat">
      <strong>${wallpaperCount.toLocaleString()}</strong>
      <span>${isZh ? '壁纸 / 毛玻璃' : 'Glass / Wallpaper'}</span>
    </div>
  </div>
</section>

<div
  data-catalog-listing
  data-catalog-url="${escHtml(themesJsonHref)}"
  data-plugin-base="${escHtml(pluginBase)}"
  data-search-base="${escHtml(urls.localizedPath(locale, '/search/'))}"
  data-cat-base="${escHtml(urls.localizedPath(locale, '/categories'))}"
  data-copy-label="${escHtml(dict.copyCmdShort)}"
  data-copied-label="${escHtml(dict.copied)}"
  data-stars-label="${escHtml(dict.stars)}"
  data-empty-label="${escHtml(dict.noResults)}"
  data-locale="${locale}"
>
  <div class="themes-toolbar">
    <div class="theme-subfilters" role="group" aria-label="${isZh ? '按风格筛选主题' : 'Filter themes by style'}">
      <button type="button" class="theme-chip active" data-theme-filter="all">${isZh ? `全部 (${themes.length})` : `All (${themes.length})`}</button>
      <button type="button" class="theme-chip" data-theme-filter="npm">${isZh ? `仅 npm 一键装 (${npmCount})` : `npm One-Click (${npmCount})`}</button>
      <button type="button" class="theme-chip" data-theme-filter="dark">${isZh ? `深色 / 暗黑 (${darkCount})` : `Dark (${darkCount})`}</button>
      <button type="button" class="theme-chip" data-theme-filter="light">${isZh ? `浅色 / 护眼 (${lightCount})` : `Light (${lightCount})`}</button>
      <button type="button" class="theme-chip" data-theme-filter="wallpaper">${isZh ? `壁纸 / 毛玻璃 (${wallpaperCount})` : `Glass &amp; Wallpaper (${wallpaperCount})`}</button>
    </div>

    <div class="themes-controls-row">
      <div class="themes-search-box">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.2" y2="16.2" />
        </svg>
        <input
          type="search"
          data-listing-search
          placeholder="${isZh ? '在主题中即时筛选（如 catppuccin、毛玻璃、护眼、macOS）...' : 'Filter themes live (e.g. catppuccin, glass, nord, macos)...'}"
          autocomplete="off"
        />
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
    title: isZh ? 'DSH 主题与皮肤商店' : 'DSH Themes & Skins',
    fullTitle: pageTitle,
    description,
    keywords: isZh
      ? 'DSH 主题,DeepSeek Harness 主题,DSH 皮肤,DSH 外观,dsh-theme,深色主题,护眼主题,毛玻璃主题,壁纸主题,DeepSeek Guide'
      : 'DeepSeek Harness themes,DSH theme,DSH skins,dsh-theme,dark theme,light theme,glassmorphism theme,DeepSeek Guide',
    pathWithoutLocale: '/themes/',
    jsonLd,
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
