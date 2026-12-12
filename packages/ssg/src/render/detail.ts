import { renderSafeMarkdown, type ReadmeLang, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import {
  buildDshInstallCommand,
  buildTranslateIssueUrl,
  escHtml,
  formatCompactNumber,
  formatDateShort,
} from '../html.js';
import { getDictionary, localeToReadmeLang } from '../i18n.js';
import { buildOgImageUrl, buildPluginDetailJsonLd } from '../seo.js';
import type { SsgPluginRecord } from '../types.js';
import { renderLayout } from './layout.js';
import { pickLocalizedTldr } from './table.js';

export interface RenderedMarkdownCache {
  overviewByLang: Partial<Record<'zh' | 'en' | 'ja', string>>;
  readmeByLang: Partial<Record<ReadmeLang, string>>;
  changelogHtml?: string;
}

/**
 * Renders markdown artifacts once per plugin and reuses the safe HTML across EN & ZH pages.
 */
export async function preRenderPluginMarkdown(plugin: SsgPluginRecord): Promise<RenderedMarkdownCache> {
  const cache: RenderedMarkdownCache = {
    overviewByLang: {},
    readmeByLang: {},
  };

  const repoCtx =
    plugin.owner && plugin.repo
      ? {
          owner: plugin.owner,
          repo: plugin.repo,
          defaultBranch: plugin.defaultBranch || 'main',
          subpath: plugin.subpath || undefined,
        }
      : undefined;

  if (plugin.insights?.overviewZh) {
    cache.overviewByLang.zh = await renderSafeMarkdown(plugin.insights.overviewZh);
  }
  if (plugin.insights?.overviewEn) {
    cache.overviewByLang.en = await renderSafeMarkdown(plugin.insights.overviewEn);
  }
  if (plugin.insights?.overviewJa) {
    cache.overviewByLang.ja = await renderSafeMarkdown(plugin.insights.overviewJa);
  }

  for (const lang of ['en', 'zh-CN', 'ja'] as const) {
    const rec = plugin.readmes[lang];
    if (rec?.contentMd) {
      cache.readmeByLang[lang] = await renderSafeMarkdown(rec.contentMd, repoCtx);
    }
  }

  const latestVer = plugin.versions[0];
  if (latestVer?.releaseNotes) {
    cache.changelogHtml = await renderSafeMarkdown(latestVer.releaseNotes, repoCtx);
  }

  return cache;
}

export function renderPluginDetailPage(params: {
  locale: UiLocale;
  plugin: SsgPluginRecord;
  mdCache: RenderedMarkdownCache;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, plugin, mdCache, urls, config, cssHref, jsHref } = params;
  const dict = getDictionary(locale);
  const categoryLabel = dict.categoryLabels[plugin.category] ?? plugin.category;
  const encodedSlug = plugin.slug
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/');
  const pathWithoutLocale = `/plugins/${encodedSlug}/`;
  const canonicalUrl = urls.absoluteLocalizedUrl(locale, pathWithoutLocale);
  const latestVer = plugin.versions[0] ?? null;

  const tldr = pickLocalizedTldr(plugin, locale);
  const overviewHtml =
    locale === 'zh'
      ? mdCache.overviewByLang.zh ?? mdCache.overviewByLang.en ?? null
      : locale === 'ja'
        ? mdCache.overviewByLang.ja ?? mdCache.overviewByLang.en ?? null
        : mdCache.overviewByLang.en ?? mdCache.overviewByLang.zh ?? null;

  const npmInstallCmd = plugin.npmPackageName
    ? `dsh plugin --profile web add ${plugin.npmPackageName}`
    : null;
  const githubInstallCmd =
    plugin.owner && plugin.repo
      ? plugin.subpath
        ? `dsh plugin --profile web add "github:${plugin.owner}/${plugin.repo}#path:/${plugin.subpath.replace(/^\/+|\/+$/g, '')}"`
        : `dsh plugin --profile web add github:${plugin.owner}/${plugin.repo}`
      : null;

  const primaryInstallCmd =
    npmInstallCmd ??
    githubInstallCmd ??
    buildDshInstallCommand({
      cliSnippet: latestVer?.installSnippets.cli ?? null,
      tgzUrl: latestVer?.installSnippets.tgz ?? null,
      npmPackageName: plugin.npmPackageName,
      owner: plugin.owner,
      repo: plugin.repo,
      subpath: plugin.subpath,
      defaultBranch: plugin.defaultBranch,
      slug: plugin.slug,
      displayName: plugin.displayName,
    });

  const secondaryGithubCmd =
    npmInstallCmd && githubInstallCmd && githubInstallCmd !== npmInstallCmd ? githubInstallCmd : null;

  const npmComment =
    locale === 'zh'
      ? '# 从 npm 安装（预构建，推荐）'
      : locale === 'ja'
        ? '# npm からインストール（ビルド済み・推奨）'
        : '# from npm (prebuilt, recommended)';

  const ghComment =
    locale === 'zh'
      ? '# 从 GitHub 安装（首次可能提示在 pnpm-workspace.yaml 中确认 allowBuilds）'
      : locale === 'ja'
        ? '# GitHub からインストール（初回は allowBuilds の承認が必要な場合があります）'
        : '# from GitHub (first run may prompt for allowBuilds approval)';

  const copyInstallLabel =
    locale === 'zh' ? '复制安装命令' : locale === 'ja' ? 'コマンドをコピー' : 'Copy install';

  const readmeTabs: Array<{ id: string; label: string; html: string; isTranslated: boolean }> = [];
  const langOrder: Array<{ lang: ReadmeLang; label: string }> = [
    { lang: 'en', label: 'README (EN)' },
    { lang: 'zh-CN', label: 'README (中文)' },
    { lang: 'ja', label: 'README (日本語)' },
  ];

  for (const item of langOrder) {
    const html = mdCache.readmeByLang[item.lang];
    if (html) {
      readmeTabs.push({
        id: `doc-${item.lang}`,
        label: item.label,
        html,
        isTranslated: Boolean(plugin.readmes[item.lang]?.isTranslated),
      });
    }
  }
  if (mdCache.changelogHtml && latestVer) {
    readmeTabs.push({
      id: 'doc-changelog',
      label: `${dict.changelog} (${latestVer.version})`,
      html: mdCache.changelogHtml,
      isTranslated: false,
    });
  }

  const preferredReadmeLang = localeToReadmeLang(locale);
  const preferredDocId = `doc-${preferredReadmeLang}`;
  const defaultDocId = readmeTabs.find((t) => t.id === preferredDocId)?.id ?? readmeTabs[0]?.id ?? '';
  const missingPreferredReadme = !mdCache.readmeByLang[preferredReadmeLang];
  const translateIssueHref = buildTranslateIssueUrl(config.githubRepo, plugin.slug, preferredReadmeLang);

  const verTag = plugin.latestVersion ? ` v${plugin.latestVersion}` : '';
  const seoFullTitle =
    locale === 'zh'
      ? `${plugin.displayName}${verTag} — DeepSeek Harness ${categoryLabel}插件安装与介绍 | DSH 插件商店`
      : locale === 'ja'
        ? `${plugin.displayName}${verTag} — DeepSeek Harness ${categoryLabel} プラグイン導入ガイド | DSH ストア`
        : `${plugin.displayName}${verTag} — DeepSeek Harness ${categoryLabel} Plugin Install & Guide | DSH Store`;

  const seoDescription =
    locale === 'zh'
      ? `${tldr || `${plugin.displayName} DeepSeek Harness 插件`} 安装命令：${primaryInstallCmd}（★${formatCompactNumber(plugin.stars)}${plugin.weeklyDownloads > 0 ? ` · 周下载 ${formatCompactNumber(plugin.weeklyDownloads)}` : ''}）。`
      : locale === 'ja'
        ? `${tldr || `${plugin.displayName} DeepSeek Harness プラグイン`} 導入コマンド: ${primaryInstallCmd}`
        : `${tldr || `${plugin.displayName} plugin for DeepSeek Harness.`} Install: ${primaryInstallCmd} (★${formatCompactNumber(plugin.stars)}${plugin.weeklyDownloads > 0 ? ` · ${formatCompactNumber(plugin.weeklyDownloads)}/wk` : ''}).`;

  const seoKeywords = Array.from(
    new Set([
      plugin.displayName,
      ...(plugin.npmPackageName ? [plugin.npmPackageName] : []),
      'DeepSeek Harness',
      'DSH plugin',
      locale === 'zh' ? 'DSH 插件' : 'dsh plugin add',
      categoryLabel,
      ...(plugin.insights?.tags ?? []),
    ]),
  ).join(',');

  const jsonLd = buildPluginDetailJsonLd({ plugin, canonicalUrl, locale, urls });

  const docsSectionHtml =
    readmeTabs.length > 0
      ? `<section class="section-block" data-tab-group="docs">
  <div class="doc-tabs-bar">
    <div class="doc-tabs" data-doc-tabs-list>
      ${readmeTabs
        .map(
          (tab) =>
            `<button type="button" class="doc-tab-btn${tab.id === defaultDocId ? ' active' : ''}" data-tab-target="${escHtml(tab.id)}">${escHtml(tab.label)}</button>`,
        )
        .join('')}
    </div>
    ${
      missingPreferredReadme && translateIssueHref
        ? `<a class="translate-readme-btn" href="${escHtml(translateIssueHref)}" target="_blank" rel="noopener noreferrer">✦ ${escHtml(dict.requestTranslateBtn)} ↗</a>`
        : ''
    }
  </div>
  <div class="panel doc-body" data-doc-panels>
    ${readmeTabs
      .map(
        (tab) => `<div class="tab-panel${tab.id === defaultDocId ? ' active' : ''}" id="${escHtml(tab.id)}">
      ${
        tab.isTranslated
          ? `<div class="trans-bar"><span>${escHtml(dict.translatedBanner)}</span>${
              plugin.repoUrl
                ? `<a class="link" href="${escHtml(plugin.repoUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(dict.viewOriginal)} ↗</a>`
                : ''
            }</div>`
          : ''
      }
      <div class="prose">${tab.html}</div>
    </div>`,
      )
      .join('\n')}
  </div>
</section>`
      : plugin.owner && plugin.repo
        ? `<section class="section-block">
  <div class="doc-tabs-bar">
    <div class="doc-tabs"><span class="doc-tab-btn active">README</span></div>
    ${
      translateIssueHref
        ? `<a class="translate-readme-btn" href="${escHtml(translateIssueHref)}" target="_blank" rel="noopener noreferrer">✦ ${escHtml(dict.requestTranslateBtn)} ↗</a>`
        : ''
    }
  </div>
  <div class="panel doc-body">
    <div class="prose" data-readme-fallback data-owner="${escHtml(plugin.owner)}" data-repo="${escHtml(plugin.repo)}" data-branch="${escHtml(plugin.defaultBranch)}" data-subpath="${escHtml(plugin.subpath)}">
      <p class="muted">${escHtml(dict.loadingReadme)}</p>
    </div>
  </div>
</section>`
        : '';

  const capabilitiesHtml =
    plugin.insights && plugin.insights.capabilities.length > 0
      ? `<details class="panel fold-card">
  <summary class="fold-summary mono"><span>${escHtml(dict.capabilities)}</span><span class="muted">${plugin.insights.capabilities.length}</span></summary>
  <div class="fold-body">
    <table class="data-table"><tbody>
      ${plugin.insights.capabilities
        .map(
          (cap) =>
            `<tr><td style="width:220px;"><code style="color:var(--accent-hover);">${escHtml(cap.tool_name)}</code></td><td class="sec-text">${escHtml(locale === 'zh' ? cap.desc_zh : cap.desc_en)}</td></tr>`,
        )
        .join('')}
    </tbody></table>
  </div>
</details>`
      : '';

  const configSchemaHtml =
    latestVer && latestVer.configSchema.length > 0
      ? `<details class="panel fold-card">
  <summary class="fold-summary mono"><span>${escHtml(dict.configSchema)}</span><span class="muted">${latestVer.configSchema.length}</span></summary>
  <div class="fold-body">
    <table class="data-table">
      <thead><tr><th>Key</th><th>Required</th><th>Default</th><th>Description</th></tr></thead>
      <tbody>
        ${latestVer.configSchema
          .map(
            (c) =>
              `<tr><td><code>${escHtml(c.key)}</code></td><td class="mono">${c.required ? 'Yes' : 'No'}</td><td><code class="muted">${escHtml(c.default ?? '—')}</code></td><td class="sec-text">${escHtml(c.description || '—')}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
</details>`
      : '';

  const versionsHtml =
    plugin.versions.length > 0
      ? `<details class="panel fold-card">
  <summary class="fold-summary mono"><span>${escHtml(dict.versionsMatrix)}</span><span class="muted">${plugin.versions.length}</span></summary>
  <div class="fold-body">
    <table class="data-table">
      <thead><tr><th>${escHtml(dict.version)}</th><th>${escHtml(dict.compat)}</th><th>${escHtml(dict.runtime)}</th><th>${escHtml(dict.published)}</th></tr></thead>
      <tbody>
        ${plugin.versions
          .map(
            (v) =>
              `<tr><td class="mono">v${escHtml(v.version)}${v.isPrerelease ? ' <span class="pill">pre</span>' : ''}</td><td class="mono muted" style="font-size:12px;">${escHtml(v.harnessCompat ?? '—')}</td><td><span class="pill">${escHtml(v.runtime)}</span></td><td class="mono muted">${formatDateShort(v.publishedAt)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
</details>`
      : '';

  const bodyHtml = `
<div class="detail-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, `/categories/${plugin.category}/`))}">${escHtml(categoryLabel)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${escHtml(plugin.displayName)}</span>
  </nav>

  <header class="plate panel">
    <div class="plate-top">
      <span class="kicker mono">DeepSeek Harness Plugin</span>
      <div class="plate-ext-links">
        ${plugin.npmUrl ? `<a class="ext-link mono" href="${escHtml(plugin.npmUrl)}" target="_blank" rel="noopener noreferrer">npm ↗</a>` : ''}
        ${plugin.githubUrl ? `<a class="ext-link mono" href="${escHtml(plugin.githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ''}
      </div>
    </div>

    <h1 class="plate-title">
      <span class="title-slug-pair">
        ${plugin.owner ? `<span class="title-owner">${escHtml(plugin.owner)}/</span>` : ''}<span class="title-name">${escHtml(plugin.displayName)}</span>
      </span>
      ${plugin.latestVersion ? `<span class="pill pill-accent mono ver-pill">v${escHtml(plugin.latestVersion)}</span>` : ''}
    </h1>

    <dl class="spec-row">
      <div class="spec-item"><dt>${escHtml(dict.stars)}</dt><dd class="mono">★ ${formatCompactNumber(plugin.stars)}</dd></div>
      ${plugin.weeklyDownloads > 0 ? `<div class="spec-item"><dt>${escHtml(dict.downloadsWeek)}</dt><dd class="mono">${formatCompactNumber(plugin.weeklyDownloads)}</dd></div>` : ''}
      <div class="spec-item"><dt>${escHtml(dict.categories)}</dt><dd><a class="spec-link" href="${escHtml(urls.localizedPath(locale, `/categories/${plugin.category}/`))}">${escHtml(categoryLabel)}</a></dd></div>
      ${plugin.npmPackageName ? `<div class="spec-item"><dt>npm</dt><dd class="mono">${escHtml(plugin.npmPackageName)}</dd></div>` : ''}
      ${latestVer?.harnessCompat ? `<div class="spec-item"><dt>${escHtml(dict.compat)}</dt><dd class="mono spec-compat" title="${escHtml(latestVer.harnessCompat)}">${escHtml(latestVer.harnessCompat)}</dd></div>` : ''}
      <div class="spec-item"><dt>${escHtml(dict.published)}</dt><dd class="mono">${formatDateShort(plugin.latestPublishedAt)}</dd></div>
      ${plugin.license ? `<div class="spec-item"><dt>${escHtml(dict.license)}</dt><dd class="mono">${escHtml(plugin.license)}</dd></div>` : ''}
    </dl>

    ${tldr ? `<p class="plate-desc">${escHtml(tldr)}</p>` : ''}

    ${
      plugin.insights && plugin.insights.tags.length > 0
        ? `<div class="tag-row">${plugin.insights.tags
            .slice(0, 8)
            .map(
              (tag) =>
                `<a class="pill" href="${escHtml(urls.localizedPath(locale, '/search/'))}?q=${encodeURIComponent(tag)}">#${escHtml(tag)}</a>`,
            )
            .join('')}</div>`
        : ''
    }
  </header>

  <section class="install-hero panel">
    <div class="install-hero-head"><h2>${escHtml(dict.installTitle)}</h2></div>
    <div class="install-cmd-group">
      <div class="cmd-comment mono">${escHtml(npmInstallCmd ? npmComment : ghComment)}</div>
      <div class="install-bar">
        <code class="install-code"><span class="cmd-dollar">$</span>${escHtml(primaryInstallCmd)}</code>
        <button type="button" class="install-copy-btn" data-copy-text="${escHtml(primaryInstallCmd)}" data-label-copy="${escHtml(copyInstallLabel)}" data-label-copied="${escHtml(dict.copied)}">
          <span class="copy-label">${escHtml(copyInstallLabel)}</span>
        </button>
      </div>
    </div>
    ${
      secondaryGithubCmd
        ? `<div class="install-cmd-group secondary-cmd">
      <div class="cmd-comment mono">${escHtml(ghComment)}</div>
      <div class="install-bar">
        <code class="install-code"><span class="cmd-dollar">$</span>${escHtml(secondaryGithubCmd)}</code>
        <button type="button" class="install-copy-btn" data-copy-text="${escHtml(secondaryGithubCmd)}" data-label-copy="${escHtml(copyInstallLabel)}" data-label-copied="${escHtml(dict.copied)}">
          <span class="copy-label">${escHtml(copyInstallLabel)}</span>
        </button>
      </div>
    </div>`
        : ''
    }
  </section>

  ${
    overviewHtml
      ? `<section class="section-block">
    <div class="section-label mono muted">${escHtml(dict.overviewTitle)}</div>
    <div class="panel overview-card"><div class="prose">${overviewHtml}</div></div>
  </section>`
      : ''
  }

  ${docsSectionHtml}

  <div class="secondary-meta-stack">
    ${capabilitiesHtml}
    ${configSchemaHtml}
    ${versionsHtml}
  </div>
</div>`;

  return renderLayout({
    locale,
    title: `${plugin.displayName}${verTag}`,
    fullTitle: seoFullTitle,
    description: seoDescription,
    keywords: seoKeywords,
    pathWithoutLocale,
    hreflangLocales: ['en', 'zh'],
    jsonLd,
    ogImage: buildOgImageUrl(urls, locale),
    ogType: 'article',
    noindex: !plugin.isIndexable,
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
