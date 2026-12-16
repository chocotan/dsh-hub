import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildOgImageUrl, formatFaqAnswerHtml, getThemesFaqs } from '../seo.js';
import type { SsgCatalogData, SsgPluginRecord } from '../types.js';
import { renderLayout } from './layout.js';
import { pickLocalizedTldr, renderPluginListing, renderViewToggle } from './table.js';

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
 * Collects verified DeepSeek Harness theme & skin plugins strictly from the `theme` category
 * so unrelated plugin-store / general UI bundles never hijack the top theme rankings.
 */
export function collectThemePlugins(catalog: SsgCatalogData): SsgPluginRecord[] {
  const out = [...(catalog.byCategory.get('theme') ?? [])];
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

  let darkCount = 0;
  let lightCount = 0;
  let wallpaperCount = 0;
  for (const p of themes) {
    const corpus = themeCorpus(p);
    if (DARK_THEME_RE.test(corpus)) darkCount++;
    if (LIGHT_THEME_RE.test(corpus)) lightCount++;
    if (WALLPAPER_THEME_RE.test(corpus)) wallpaperCount++;
  }

  const pageTitle = isZh
    ? `DeepSeek 主题推荐与 DSH 皮肤商店 (${themes.length.toLocaleString()} 款) — 深色/护眼/壁纸主题 | DeepSeek Guide`
    : `DeepSeek Themes & DSH Skins Store (${themes.length.toLocaleString()}) — Dark, Light & Glass Themes | DeepSeek Guide`;

  const description = isZh
    ? `精选 ${themes.length.toLocaleString()} 款高口碑 DeepSeek 主题推荐与 DSH 主题皮肤插件，覆盖深色暗黑、浅色护眼、毛玻璃与动态壁纸风格，支持一行 dsh plugin add 安装与客户端免重启一键换肤。`
    : `Browse ${themes.length.toLocaleString()} curated DeepSeek themes and DSH skins — dark, light, glassmorphism, and wallpaper themes with one-line install and zero-restart switching.`;

  const themesUrl = urls.absoluteLocalizedUrl(locale, '/themes/');
  const themeFaqs = getThemesFaqs(locale, themes.length);
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: isZh ? 'DeepSeek 主题推荐与 DSH 皮肤商店' : 'DeepSeek Themes & DSH Skins Store',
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
        '@type': 'FAQPage',
        mainEntity: themeFaqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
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
            name: isZh ? 'DeepSeek 主题推荐与 DSH 皮肤商店' : 'DeepSeek Themes',
            item: themesUrl,
          },
        ],
      },
    ],
  };

  const featuredPicks = top50.slice(0, 4);
  const featuredPicksHtml =
    featuredPicks.length > 0
      ? `<section class="themes-picks-box" aria-labelledby="themes-picks-title">
  <div class="themes-picks-head">
    <h2 id="themes-picks-title" class="sec-h2-strong">${isZh ? '精选 DeepSeek / DSH 热门主题推荐' : 'Featured DeepSeek &amp; DSH Theme Picks'}</h2>
    <span class="mono muted" style="font-size:12px;">${isZh ? '按 GitHub Stars 与安装热度精选' : 'Ranked by GitHub Stars &amp; installs'}</span>
  </div>
  <div class="themes-picks-grid">
    ${featuredPicks
      .map((p) => {
        const href = urls.localizedPath(locale, `/plugins/${p.slug.split('/').map(encodeURIComponent).join('/')}/`);
        const summary = pickLocalizedTldr(p, locale) || (isZh ? 'DeepSeek Harness 视觉主题与外观增强插件。' : 'Visual theme & skin for DeepSeek Harness.');
        return `<a class="themes-pick-item" href="${escHtml(href)}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong>${escHtml(p.displayName)}</strong>
        <span class="mono muted" style="font-size:11.5px;">★ ${p.stars.toLocaleString()}${p.npmPackageName ? ' · npm' : ' · GitHub'}</span>
      </div>
      <p>${escHtml(summary)}</p>
    </a>`;
      })
      .join('\n')}
  </div>
</section>`
      : '';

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
    <div class="themes-kicker mono">${isZh ? 'DEEPSEEK 主题推荐 · DSH 主题与皮肤商店' : 'DEEPSEEK THEMES · ZERO-RESTART DSH SKINS'}</div>
    <h1>${isZh ? `DeepSeek 主题推荐与 DSH 皮肤商店` : `DeepSeek Themes &amp; DSH Skins Store`}<span class="badge-count">(${themes.length.toLocaleString()})</span></h1>
    <p>${
      isZh
        ? '汇集全网热门 DeepSeek 主题、DSH 主题与外观皮肤插件，覆盖深色暗黑、浅色护眼、毛玻璃与动态壁纸。安装「DeepSeek Guide 客户端商店」后可在 DSH 侧边栏免重启实时切换已装主题。'
        : 'Explore curated DeepSeek themes and DSH skins — dark/light presets, glassmorphism styles, and live wallpapers. Install the DeepSeek Guide store plugin to switch installed themes live with zero restart.'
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
      <strong>${darkCount.toLocaleString()}</strong>
      <span>${isZh ? '深色 / 暗黑' : 'Dark / Night'}</span>
    </div>
    <div class="themes-stat">
      <strong>${lightCount.toLocaleString()}</strong>
      <span>${isZh ? '浅色 / 护眼' : 'Light / Eye-Care'}</span>
    </div>
    <div class="themes-stat">
      <strong>${wallpaperCount.toLocaleString()}</strong>
      <span>${isZh ? '壁纸 / 毛玻璃' : 'Glass / Wallpaper'}</span>
    </div>
  </div>
</section>

${featuredPicksHtml}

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
  <div class="micro-label" style="margin-bottom:12px;">
    <h2 class="sec-h2">${isZh ? '全部 DeepSeek / DSH 主题与皮肤列表' : 'All DeepSeek &amp; DSH Themes Directory'}</h2>
    <span class="mono">${themes.length.toLocaleString()} ${isZh ? '款主题' : 'themes'}</span>
  </div>
  <div class="themes-toolbar">
    <div class="theme-subfilters" role="group" aria-label="${isZh ? '按风格筛选主题' : 'Filter themes by style'}">
      <button type="button" class="theme-chip active" data-theme-filter="all">${isZh ? `全部 (${themes.length})` : `All (${themes.length})`}</button>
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
</div>

<section class="home-faq" aria-labelledby="themes-faq-title">
  <h2 id="themes-faq-title">${isZh ? '常见问题 · DeepSeek 与 DSH 主题安装与换肤' : 'FAQ · Installing &amp; Switching DSH Themes'}</h2>
  <div class="faq-list">
    ${themeFaqs
      .map(
        (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
      <summary class="faq-q">${escHtml(item.question)}</summary>
      <p class="faq-a">${formatFaqAnswerHtml(item.answer)}</p>
    </details>`,
      )
      .join('\n')}
  </div>
</section>`;

  return renderLayout({
    locale,
    title: isZh ? 'DeepSeek 主题推荐与 DSH 皮肤商店' : 'DeepSeek Themes & DSH Skins',
    fullTitle: pageTitle,
    description,
    keywords: isZh
      ? 'DeepSeek 主题推荐,DSH 主题,DeepSeek 主题,DeepSeek Harness 主题,DSH 皮肤,dsh-theme,深色主题,护眼主题,毛玻璃主题,壁纸主题,DeepSeek Guide'
      : 'DeepSeek themes,DSH theme,DeepSeek Harness themes,DSH skins,dsh-theme,dark theme,light theme,glassmorphism theme,DeepSeek Guide',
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
