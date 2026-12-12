import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper } from '../config.js';
import { buildDshInstallCommand, escHtml, formatCompactNumber, formatDateShort } from '../html.js';
import { getDictionary } from '../i18n.js';
import type { SsgPluginRecord } from '../types.js';

export function pickLocalizedTldr(p: SsgPluginRecord, locale: UiLocale): string {
  if (locale === 'zh') {
    return p.insights?.tldrZh || p.insights?.tldrEn || p.description || '';
  }
  if (locale === 'ja') {
    return p.insights?.tldrJa || p.insights?.tldrEn || p.description || '';
  }
  return p.insights?.tldrEn || p.description || '';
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
      const encodedSlug = p.slug
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const href = urls.localizedPath(locale, `/plugins/${encodedSlug}/`);
      const tldr = pickLocalizedTldr(p, locale);
      const dshCmd = buildDshInstallCommand({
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

      return `<tr>
  <td class="col-rank mono muted">${startRank + idx}</td>
  <td class="col-plugin">
    <a class="row-link" href="${escHtml(href)}">
      <div class="row-title-line">
        <span class="row-name">${escHtml(p.displayName)}</span>
        ${p.latestVersion ? `<span class="ver-tag mono">v${escHtml(p.latestVersion)}</span>` : ''}
        ${p.aiStatus !== 'ready' ? `<span class="pill">${escHtml(dict.indexingBadge)}</span>` : ''}
      </div>
      <div class="row-slug mono muted">${escHtml(p.slug)}</div>
      ${tldr ? `<div class="row-tldr sec-text">${escHtml(tldr)}</div>` : ''}
    </a>
  </td>
  <td class="col-runtime">
    ${p.npmPackageName ? '<span class="pill pill-accent">npm</span>' : '<span class="pill">github</span>'}
  </td>
  <td class="col-metrics mono">
    <div class="metric-primary" title="${escHtml(dict.stars)}">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
      <span>${formatCompactNumber(p.stars)}</span>
    </div>
    <div class="metric-secondary muted">${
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
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <polyline points="4 17 10 11 4 5" />
        <line x1="12" y1="19" x2="20" y2="19" />
      </svg>
      <span class="copy-label">${escHtml(dict.copyCmdShort)}</span>
    </button>
  </td>
</tr>`;
    })
    .join('\n');

  return `<div class="table-wrap panel">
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
