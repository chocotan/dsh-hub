import { DSH_PRIMARY_CATEGORIES, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper } from '../config.js';
import {
  buildDshInstallCommand,
  escHtml,
  formatCompactNumber,
  formatDateShort,
  formatRelativeTime,
  githubAvatarUrl,
} from '../html.js';
import { getDictionary } from '../i18n.js';
import type { SsgPluginRecord } from '../types.js';

const CATEGORY_COLORS: Record<string, string> = {
  model: '#2563eb',
  tool: '#059669',
  ui: '#4f46e5',
  theme: '#9333ea',
  memory: '#0891b2',
  workflow: '#d97706',
  skill: '#0d9488',
  session: '#6366f1',
  devtools: '#334155',
  security: '#dc2626',
  browser: '#0284c7',
  fun: '#e11d48',
  notify: '#ea580c',
  remote: '#7c3aed',
  vision: '#db2777',
  voice: '#059669',
  git: '#f97316',
  docs: '#2563eb',
  billing: '#ca8a04',
  market: '#1d4ed8',
  identity: '#475569',
  agi: '#7e22ce',
  windows: '#0369a1',
};

export function categoryAccentColor(category: string): string {
  return CATEGORY_COLORS[category] ?? '#2563eb';
}

export function pickLocalizedTldr(p: SsgPluginRecord, locale: UiLocale): string {
  if (locale === 'zh') {
    return p.insights?.tldrZh || p.insights?.tldrEn || p.description || '';
  }
  if (locale === 'ja') {
    return p.insights?.tldrJa || p.insights?.tldrEn || p.description || '';
  }
  return p.insights?.tldrEn || p.description || '';
}

function buildItemCommand(p: SsgPluginRecord): string {
  return buildDshInstallCommand({
    cliSnippet: p.versions[0]?.installSnippets.cli ?? null,
    tgzUrl: p.versions[0]?.installSnippets.tgz ?? null,
    npmPackageName: p.npmPackageName,
    owner: p.owner,
    repo: p.repo,
    subpath: p.subpath,
    defaultBranch: p.defaultBranch,
    slug: p.slug,
    displayName: p.displayName,
  });
}

function encodePluginHref(urls: SiteUrlHelper, locale: UiLocale, slug: string): string {
  const encodedSlug = slug
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return urls.localizedPath(locale, `/plugins/${encodedSlug}/`);
}

const CANONICAL_CAT_SET = new Set<string>(DSH_PRIMARY_CATEGORIES);

export function categoryHrefFor(urls: SiteUrlHelper, locale: UiLocale, category: string): string {
  if (category === 'theme') return urls.localizedPath(locale, '/themes/');
  return urls.localizedPath(locale, `/categories/${category}/`);
}

function resolveTagLink(
  urls: SiteUrlHelper,
  locale: UiLocale,
  tag: string,
): { href: string; nofollow: boolean } {
  const lower = tag.trim().toLowerCase();
  if (lower === 'theme' || lower === 'themes' || lower === 'skin' || lower === 'skins') {
    return { href: urls.localizedPath(locale, '/themes/'), nofollow: false };
  }
  if (CANONICAL_CAT_SET.has(lower)) {
    return { href: categoryHrefFor(urls, locale, lower), nofollow: false };
  }
  return {
    href: `${urls.localizedPath(locale, '/search/')}?q=${encodeURIComponent(tag)}`,
    nofollow: true,
  };
}

function isDisplayableVersion(v: string | null | undefined): v is string {
  if (!v) return false;
  const trimmed = v.trim().replace(/^v/i, '');
  return Boolean(trimmed && trimmed !== '0.0.0');
}

export function renderPluginCards(params: {
  plugins: readonly SsgPluginRecord[];
  locale: UiLocale;
  urls: SiteUrlHelper;
  gridId?: string;
}): string {
  const { plugins, locale, urls, gridId } = params;
  const dict = getDictionary(locale);

  if (plugins.length === 0) {
    return `<div class="empty-state muted">${escHtml(dict.noResults)}</div>`;
  }

  const cards = plugins
    .map((p, idx) => {
      const href = encodePluginHref(urls, locale, p.slug);
      const tldr = pickLocalizedTldr(p, locale);
      const dshCmd = buildItemCommand(p);
      const avatar = githubAvatarUrl(p.owner, 64);
      const initial = escHtml((p.displayName || p.slug || 'P').slice(0, 1).toUpperCase());
      const catLabel = dict.categoryLabels[p.category] ?? p.category;
      const catHref = categoryHrefFor(urls, locale, p.category);
      const tags = (p.insights?.tags ?? []).filter((t) => t && t.length <= 24).slice(0, 3);
      const relTime = p.latestPublishedAt
        ? formatRelativeTime(p.latestPublishedAt, locale)
        : p.updatedAt
          ? formatRelativeTime(p.updatedAt, locale)
          : '';

      const tagsHtml =
        tags.length > 0
          ? `<div class="pcard-tags">${tags
              .map((tag) => {
                const target = resolveTagLink(urls, locale, tag);
                return `<a class="pcard-tag" href="${escHtml(target.href)}"${target.nofollow ? ' rel="nofollow"' : ''}>#${escHtml(tag)}</a>`;
              })
              .join('')}</div>`
          : '';

      const catColor = categoryAccentColor(p.category);
      const ghUrl = p.githubUrl || (p.owner && p.repo ? `https://github.com/${p.owner}/${p.repo}` : null);
      const avatarAlt = locale === 'zh' ? `${p.displayName} 作者头像` : `${p.displayName} author avatar`;
      const imgLoadingAttr = idx < 6 ? 'loading="eager"' : 'loading="lazy"';
      return `<article class="pcard">
  <div class="pcard-top">
    <a class="pcard-cat" href="${escHtml(catHref)}"><span class="cat-dot" style="background:${catColor};" aria-hidden="true"></span>${escHtml(catLabel)}</a>
    <div class="pcard-badges">
      ${p.npmPackageName ? '<span class="status-pass">npm</span>' : '<span class="source-gh">GitHub</span>'}
      ${isDisplayableVersion(p.latestVersion) ? `<span class="ver-tag mono">v${escHtml(p.latestVersion)}</span>` : ''}
    </div>
  </div>
  <a class="pcard-head" href="${escHtml(href)}">
    ${
      avatar
        ? `<img class="pcard-avatar" src="${escHtml(avatar)}" alt="${escHtml(avatarAlt)}" width="38" height="38" ${imgLoadingAttr} decoding="async" />`
        : `<span class="pcard-avatar pcard-avatar-fallback" aria-hidden="true">${initial}</span>`
    }
    <div class="pcard-title-wrap">
      <h3 class="pcard-title">${escHtml(p.displayName)}</h3>
      <div class="pcard-slug mono">${escHtml(p.slug)}</div>
    </div>
  </a>
  <p class="pcard-desc">${escHtml(tldr || (locale === 'zh' ? 'DeepSeek Harness 开源社区插件。' : 'Open-source plugin for DeepSeek Harness.'))}</p>
  ${tagsHtml}
  <div class="pcard-foot">
    <div class="pcard-metrics mono">
      <span class="pcard-metric pcard-metric-star" title="${escHtml(dict.stars)}">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        ${formatCompactNumber(p.stars)}
      </span>
      ${
        p.weeklyDownloads > 0
          ? `<span class="pcard-metric">${formatCompactNumber(p.weeklyDownloads)}/wk</span>`
          : relTime
            ? `<span class="pcard-metric">${escHtml(relTime)}</span>`
            : ''
      }
    </div>
    <div class="pcard-actions">
      ${
        ghUrl
          ? `<a class="pcard-gh-btn" href="${escHtml(ghUrl)}" target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"/></svg>
      </a>`
          : ''
      }
      <button
        type="button"
        class="copy-btn row-copy"
        title="${escHtml(dshCmd)}"
        data-copy-text="${escHtml(dshCmd)}"
        data-label-copy="${escHtml(dict.copyCmdShort)}"
        data-label-copied="${escHtml(dict.copied)}"
      >
        <span class="copy-label">${escHtml(dict.copyCmdShort)}</span>
      </button>
    </div>
  </div>
</article>`;
    })
    .join('\n');

  return `<div class="pcard-grid"${gridId ? ` id="${escHtml(gridId)}"` : ''}>
${cards}
</div>`;
}

export function renderPluginTable(params: {
  plugins: readonly SsgPluginRecord[];
  locale: UiLocale;
  urls: SiteUrlHelper;
  startRank?: number;
  tbodyId?: string;
}): string {
  const { plugins, locale, urls, startRank = 1, tbodyId } = params;
  const dict = getDictionary(locale);

  if (plugins.length === 0) {
    return `<div class="empty-state muted">${escHtml(dict.noResults)}</div>`;
  }

  const rows = plugins
    .map((p, idx) => {
      const href = encodePluginHref(urls, locale, p.slug);
      const tldr = pickLocalizedTldr(p, locale);
      const dshCmd = buildItemCommand(p);

      return `<tr>
  <td class="col-rank mono muted">${startRank + idx}</td>
  <td class="col-plugin">
    <a class="row-link" href="${escHtml(href)}">
      <div class="row-title-line">
        <span class="row-name">${escHtml(p.displayName)}</span>
        <span class="row-slug mono">${escHtml(p.slug)}</span>
        ${p.latestVersion ? `<span class="ver-tag mono">v${escHtml(p.latestVersion)}</span>` : ''}
      </div>
      ${tldr ? `<div class="row-tldr">${escHtml(tldr)}</div>` : ''}
    </a>
  </td>
  <td class="col-runtime">
    ${p.npmPackageName ? '<span class="status-pass">npm</span>' : '<span class="source-gh">github</span>'}
  </td>
  <td class="col-metrics mono">
    <div class="metric-primary" title="${escHtml(dict.stars)}">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
      <span>${formatCompactNumber(p.stars)}</span>
    </div>
    <div class="metric-secondary">${
      p.weeklyDownloads > 0
        ? `${formatCompactNumber(p.weeklyDownloads)}/wk`
        : formatDateShort(p.latestPublishedAt)
    }</div>
  </td>
  <td class="col-action">
    <button
      type="button"
      class="copy-btn row-copy"
      title="${escHtml(dshCmd)}"
      data-copy-text="${escHtml(dshCmd)}"
      data-label-copy="${escHtml(dict.copyCmdShort)}"
      data-label-copied="${escHtml(dict.copied)}"
    >
      <span class="copy-label">${escHtml(dict.copyCmdShort)}</span>
    </button>
  </td>
</tr>`;
    })
    .join('\n');

  return `<div class="table-wrap">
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
<tbody${tbodyId ? ` id="${escHtml(tbodyId)}"` : ''}>
${rows}
</tbody>
</table>
</div>`;
}

/**
 * Dual-view plugin catalog container: SSR-renders only the default 3-column Store Cards (`data-view="cards"`)
 * to keep HTML compact and avoid duplicate hidden DOM nodes/links; the Table view (`data-view="table"`)
 * hydrates lazily on demand when the user switches to Table mode.
 */
export function renderPluginListing(params: {
  plugins: readonly SsgPluginRecord[];
  locale: UiLocale;
  urls: SiteUrlHelper;
  startRank?: number;
}): string {
  const dict = getDictionary(params.locale);
  return `<div class="listing-views" data-listing-views="cards">
  <div class="view-panel view-cards" data-cards-container>
    ${renderPluginCards({ plugins: params.plugins, locale: params.locale, urls: params.urls })}
  </div>
  <div class="view-panel view-table" data-table-container style="display:none;">
    <div class="table-wrap">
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
        <tbody data-lazy-table="1"></tbody>
      </table>
    </div>
  </div>
</div>`;
}

export function renderViewToggle(locale: UiLocale): string {
  const cardsLabel = locale === 'zh' ? '卡片' : 'Cards';
  const tableLabel = locale === 'zh' ? '列表' : 'Table';
  return `<div class="view-toggle" role="group" aria-label="${locale === 'zh' ? '切换视图' : 'Switch view'}">
  <button type="button" class="view-btn active" data-view-mode="cards" title="${escHtml(cardsLabel)}" aria-label="${escHtml(cardsLabel)}">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
    <span>${escHtml(cardsLabel)}</span>
  </button>
  <button type="button" class="view-btn" data-view-mode="table" title="${escHtml(tableLabel)}" aria-label="${escHtml(tableLabel)}">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>
    <span>${escHtml(tableLabel)}</span>
  </button>
</div>`;
}
