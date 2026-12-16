import { renderSafeMarkdown, type ReadmeLang, type UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import {
  buildDshInstallCommand,
  buildTranslateIssueUrl,
  escHtml,
  formatCompactNumber,
  formatDateShort,
  formatRelativeTime,
  githubAvatarUrl,
} from '../html.js';
import { getDictionary, localeToReadmeLang } from '../i18n.js';
import { buildOgImageUrl, buildPluginDetailJsonLd, buildPluginSeoKeywords } from '../seo.js';
import type { SsgPluginRecord } from '../types.js';
import { renderLayout } from './layout.js';
import { pickLocalizedTldr } from './table.js';

export interface RenderedMarkdownCache {
  overviewByLang: Partial<Record<'zh' | 'en' | 'ja', string>>;
  readmeByLang: Partial<Record<ReadmeLang, string>>;
  changelogHtml?: string;
}

function demoteMarkdownH1(html: string): string {
  return html.replace(/<h1(\b[^>]*)>/gi, '<h2$1>').replace(/<\/h1>/gi, '</h2>');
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
    cache.overviewByLang.zh = demoteMarkdownH1(await renderSafeMarkdown(plugin.insights.overviewZh));
  }
  if (plugin.insights?.overviewEn) {
    cache.overviewByLang.en = demoteMarkdownH1(await renderSafeMarkdown(plugin.insights.overviewEn));
  }
  if (plugin.insights?.overviewJa) {
    cache.overviewByLang.ja = demoteMarkdownH1(await renderSafeMarkdown(plugin.insights.overviewJa));
  }

  for (const lang of ['en', 'zh-CN', 'ja'] as const) {
    const rec = plugin.readmes[lang];
    if (rec?.contentMd) {
      cache.readmeByLang[lang] = demoteMarkdownH1(await renderSafeMarkdown(rec.contentMd, repoCtx));
    }
  }

  const latestVer = plugin.versions[0];
  if (latestVer?.releaseNotes) {
    cache.changelogHtml = demoteMarkdownH1(await renderSafeMarkdown(latestVer.releaseNotes, repoCtx));
  }

  return cache;
}

/**
 * Cleans up a plugin TL;DR / description into a readable, complete introduction sentence:
 * strips embedded raw CLI install commands and snaps cleanly to a sentence boundary instead
 * of chopping mid-word.
 */
function cleanPluginIntro(raw: string, maxLen: number): string {
  const s = String(raw ?? '')
    .replace(/\(\s*dsh plugin[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  if (s.length <= maxLen && /[。！？.!?…」”"']$/.test(s)) return s;
  const slice = s.length > maxLen ? s.slice(0, maxLen) : s;
  const stop = Math.max(
    slice.lastIndexOf('。'),
    slice.lastIndexOf('！'),
    slice.lastIndexOf('？'),
    slice.lastIndexOf('. '),
  );
  if (stop >= Math.floor(maxLen * 0.45)) {
    return slice.slice(0, stop + 1).trim();
  }
  const trimmed = slice.replace(/[，,、；;：:\s]+$/, '');
  return s.length > maxLen ? `${trimmed}…` : trimmed;
}

export function renderPluginDetailPage(params: {
  locale: UiLocale;
  plugin: SsgPluginRecord;
  mdCache: RenderedMarkdownCache;
  relatedPlugins?: readonly SsgPluginRecord[];
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { locale, plugin, mdCache, relatedPlugins = [], urls, config, cssHref, jsHref } = params;
  const isZh = locale === 'zh';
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

  const npmHint =
    locale === 'zh'
      ? '从 npm 预构建包安装（推荐）'
      : locale === 'ja'
        ? 'npm ビルド済みパッケージから導入（推奨）'
        : 'Install prebuilt package from npm (recommended)';

  const ghHint =
    locale === 'zh'
      ? '从 GitHub 源码安装（首次可能提示在 pnpm-workspace.yaml 中确认 allowBuilds）'
      : locale === 'ja'
        ? 'GitHub からインストール（初回は allowBuilds の承認が必要な場合があります）'
        : 'Install from GitHub (first run may prompt for allowBuilds approval)';

  const readmeTabs: Array<{ id: string; label: string; html: string; isTranslated: boolean }> = [];
  const langOrder: Array<{ lang: ReadmeLang; label: string }> = [
    { lang: 'zh-CN', label: '中文' },
    { lang: 'en', label: 'EN' },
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
      label: `Changelog (${latestVer.version})`,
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
  const repoFull = plugin.owner && plugin.repo ? `${plugin.owner}/${plugin.repo}` : null;
  const hasGithub = Boolean(plugin.githubUrl || repoFull);
  const sourceBadgeZh =
    plugin.npmPackageName && hasGithub
      ? 'npm & GitHub 源码'
      : hasGithub
        ? 'GitHub 源码'
        : plugin.npmPackageName
          ? 'npm 包'
          : 'DSH';
  const sourceBadgeEn =
    plugin.npmPackageName && hasGithub
      ? 'npm & GitHub'
      : hasGithub
        ? 'GitHub'
        : plugin.npmPackageName
          ? 'npm'
          : 'DSH';

  const seoFullTitle = isZh
    ? `${plugin.displayName}${verTag} — DSH ${categoryLabel}插件介绍与安装（${sourceBadgeZh}）| DeepSeek Guide`
    : `${plugin.displayName}${verTag} — DeepSeek Harness ${categoryLabel} Plugin Overview (${sourceBadgeEn}) | DeepSeek Guide`;

  const cleanLead = cleanPluginIntro(tldr, isZh ? 140 : 180);
  const metaIntroZh = cleanPluginIntro(tldr, 95);
  const metaIntroEn = cleanPluginIntro(tldr, 130);
  const statsZh =
    plugin.stars > 0
      ? `（GitHub ★${formatCompactNumber(plugin.stars)}${plugin.weeklyDownloads > 0 ? `，周下载 ${formatCompactNumber(plugin.weeklyDownloads)}` : ''}）`
      : '';
  const statsEn =
    plugin.stars > 0
      ? ` (★${formatCompactNumber(plugin.stars)}${plugin.weeklyDownloads > 0 ? `, ${formatCompactNumber(plugin.weeklyDownloads)}/wk` : ''})`
      : '';

  const seoDescription = isZh
    ? `${plugin.displayName} 插件介绍：${
        metaIntroZh
          ? /[。！？…]$/.test(metaIntroZh)
            ? metaIntroZh
            : `${metaIntroZh}。`
          : `一款面向 DeepSeek Harness 的 ${categoryLabel} 开源插件。`
      }支持通过 ${sourceBadgeZh} 一键安装${statsZh}，收录于 DeepSeek Guide。`
    : `${plugin.displayName} plugin overview: ${
        metaIntroEn
          ? /[.!?…]$/.test(metaIntroEn)
            ? metaIntroEn
            : `${metaIntroEn}.`
          : `An open-source ${categoryLabel} plugin for DeepSeek Harness.`
      } Install via ${sourceBadgeEn}${statsEn} on DeepSeek Guide.`;

  const seoKeywords = buildPluginSeoKeywords(plugin, locale, categoryLabel).join(',');

  const jsonLd = buildPluginDetailJsonLd({ plugin, canonicalUrl, locale, urls });

  const copyIconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  const deepLinkTarget = plugin.npmPackageName || plugin.slug;
  const storeTgzUrl =
    'https://github.com/chocotan/dsh-hub/releases/download/dsh-plugin-latest/dsh-store-plugin-latest.tgz';
  const storeCliCmd = `dsh plugin --profile web add ${storeTgzUrl}`;
  const manualPasteSpec =
    plugin.npmPackageName ||
    (plugin.owner && plugin.repo
      ? plugin.subpath
        ? `github:${plugin.owner}/${plugin.repo}#path:/${plugin.subpath.replace(/^\/+|\/+$/g, '')}`
        : `https://github.com/${plugin.owner}/${plugin.repo}`
      : plugin.slug);
  const storeGuideHref = urls.localizedPath(locale, '/guide/install-store/');
  const ownerAvatar = githubAvatarUrl(plugin.owner, 96);
  const avatarInitial = escHtml((plugin.displayName || plugin.slug || 'P').slice(0, 1).toUpperCase());
  const relUpdated = formatRelativeTime(plugin.latestPublishedAt || plugin.updatedAt, locale);
  const allTags = (plugin.insights?.tags ?? []).filter((t) => Boolean(t && t.trim())).slice(0, 12);

  const installSectionHtml = `<section class="install-section" data-tab-group="install">
  <div class="sec-bar">
    <h2 class="sec-bar-title" style="margin:0;">${isZh ? `安装 ${escHtml(plugin.displayName)}` : `Install ${escHtml(plugin.displayName)}`}</h2>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      ${
        plugin.npmPackageName
          ? `<span class="status-pass">${isZh ? 'npm 已验证' : 'npm verified'}</span>`
          : `<span class="source-gh">${isZh ? 'GitHub 默认分支' : 'GitHub source'}</span>`
      }
      ${
        secondaryGithubCmd
          ? `<div class="seg-switch">
        <button type="button" class="seg-btn active" data-tab-target="install-npm">npm</button>
        <button type="button" class="seg-btn" data-tab-target="install-gh">GitHub</button>
      </div>`
          : ''
      }
    </div>
  </div>
  <div class="tab-panel active" id="install-npm">
    <div class="cmd-box">
      <code><span class="cmd-prefix">$</span>${escHtml(primaryInstallCmd)}</code>
      <button type="button" class="copy-btn" title="${escHtml(dict.copy)}" data-copy-text="${escHtml(primaryInstallCmd)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        ${copyIconSvg}
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
    <div class="install-hint mono">${escHtml(npmInstallCmd ? npmHint : ghHint)}</div>
  </div>
  ${
    secondaryGithubCmd
      ? `<div class="tab-panel" id="install-gh">
    <div class="cmd-box">
      <code><span class="cmd-prefix">$</span>${escHtml(secondaryGithubCmd)}</code>
      <button type="button" class="copy-btn" title="${escHtml(dict.copy)}" data-copy-text="${escHtml(secondaryGithubCmd)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
        ${copyIconSvg}
        <span class="copy-label">${escHtml(dict.copy)}</span>
      </button>
    </div>
    <div class="install-hint mono">${escHtml(ghHint)}</div>
  </div>`
      : ''
  }
  <div class="dsh-local-card">
    <div class="dsh-local-top">
      <a
        class="btn-dsh-install"
        href="http://127.0.0.1:3080/#dsh-plugin-install=${encodeURIComponent(deepLinkTarget)}"
        target="_blank"
        rel="noopener noreferrer"
        data-dsh-deeplink-btn
        data-install-target="${escHtml(deepLinkTarget)}"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>
        <span>${isZh ? `在本地 DSH 中一键安装` : `One-Click Install in Local DSH`}</span>
      </a>
      <button
        type="button"
        class="dsh-port-btn mono"
        data-dsh-port-btn
        title="${isZh ? '修改本地 DSH Web 端口（默认 3080）' : 'Configure local DSH Web port (default 3080)'}"
      >127.0.0.1:<span data-dsh-port-val>3080</span> ⚙</button>
      <span class="dsh-local-hint">
        ${isZh ? '点击可查看「网页一键唤起 / 粘贴地址 / CLI」三种安装引导' : 'Click for 3 install paths: direct launch, UI paste, or CLI'}
      </span>
    </div>
    <div class="dsh-store-callout">
      <div class="dsh-store-callout-head">
        <span class="dsh-callout-badge">${isZh ? '新手必装 · 10 秒上手' : 'FIRST TIME? 10s SETUP'}</span>
        <strong>${isZh ? '还没装「DeepSeek Guide 插件商店」？装完即可全站一键安装 &amp; 免重启换主题' : 'Install the DeepSeek Guide DSH Plugin Store once to unlock one-click installs &amp; live themes'}</strong>
      </div>
      <div class="dsh-store-callout-steps">
        <span>${isZh ? '打开本地 DSH → 左侧「插件」→「添加插件」粘贴地址即可（免敲命令）：' : 'Open DSH → Plugins → Add Plugin and paste (no terminal needed):'}</span>
      </div>
      <div class="dsh-store-callout-actions">
        <button
          type="button"
          class="dsh-callout-btn dsh-callout-btn-primary"
          data-copy-text="${escHtml(storeTgzUrl)}"
          data-label-copy="${isZh ? '复制「添加插件」粘贴地址' : 'Copy UI Paste URL'}"
          data-label-copied="${escHtml(dict.copied)} ✓"
        >
          ${copyIconSvg}
          <span class="copy-label">${isZh ? '复制「添加插件」粘贴地址' : 'Copy UI Paste URL'}</span>
        </button>
        <button
          type="button"
          class="dsh-callout-btn"
          data-copy-text="${escHtml(storeCliCmd)}"
          data-label-copy="${isZh ? '复制终端 CLI 安装命令' : 'Copy CLI Command'}"
          data-label-copied="${escHtml(dict.copied)} ✓"
        >
          <span class="copy-label">${isZh ? '复制终端 CLI 安装命令' : 'Copy CLI Command'}</span>
        </button>
        <a class="dsh-callout-link" href="${escHtml(storeGuideHref)}">${isZh ? '查看 3 步图文教程 →' : '3-Step Guide →'}</a>
      </div>
    </div>
  </div>
</section>`;

  const docsSectionHtml =
    readmeTabs.length > 0
      ? `<section class="docs-section" data-tab-group="docs">
  <div class="sec-bar">
    <h2 class="sec-bar-title" style="margin:0;">${isZh ? `${escHtml(plugin.displayName)} README 文档` : `${escHtml(plugin.displayName)} README.md`}</h2>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
      <div class="seg-switch" data-doc-tabs-list>
        ${readmeTabs
          .map(
            (tab) =>
              `<button type="button" class="seg-btn${tab.id === defaultDocId ? ' active' : ''}" data-tab-target="${escHtml(tab.id)}">${escHtml(tab.label)}</button>`,
          )
          .join('')}
      </div>
      ${
        missingPreferredReadme && translateIssueHref
          ? `<a class="translate-readme-link" href="${escHtml(translateIssueHref)}" target="_blank" rel="noopener noreferrer">${escHtml(dict.requestTranslateBtn)} ↗</a>`
          : ''
      }
    </div>
  </div>
  <div class="doc-body" data-doc-panels>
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
        ? `<section class="docs-section">
  <div class="sec-bar">
    <h2 class="sec-bar-title" style="margin:0;">${isZh ? `${escHtml(plugin.displayName)} README 文档` : `${escHtml(plugin.displayName)} README.md`}</h2>
    ${
      translateIssueHref
        ? `<a class="translate-readme-link" href="${escHtml(translateIssueHref)}" target="_blank" rel="noopener noreferrer">${escHtml(dict.requestTranslateBtn)} ↗</a>`
        : ''
    }
  </div>
  <div class="doc-body">
    <div class="prose" data-readme-fallback data-locale="${escHtml(locale)}" data-owner="${escHtml(plugin.owner)}" data-repo="${escHtml(plugin.repo)}" data-branch="${escHtml(plugin.defaultBranch)}" data-subpath="${escHtml(plugin.subpath)}">
      <p class="muted">${escHtml(dict.loadingReadme)}</p>
    </div>
  </div>
</section>`
        : '';

  const capabilitiesHtml =
    plugin.insights && plugin.insights.capabilities.length > 0
      ? `<details class="fold-card">
  <summary class="fold-summary"><span>${escHtml(dict.capabilities)}</span><span class="muted">${plugin.insights.capabilities.length}</span></summary>
  <div class="fold-body">
    <table class="data-table"><tbody>
      ${plugin.insights.capabilities
        .map(
          (cap) =>
            `<tr><td style="width:220px;"><code>${escHtml(cap.tool_name)}</code></td><td class="sec-text">${escHtml(locale === 'zh' ? cap.desc_zh : cap.desc_en)}</td></tr>`,
        )
        .join('')}
    </tbody></table>
  </div>
</details>`
      : '';

  const configSchemaHtml =
    latestVer && latestVer.configSchema.length > 0
      ? `<details class="fold-card">
  <summary class="fold-summary"><span>${escHtml(dict.configSchema)}</span><span class="muted">${latestVer.configSchema.length}</span></summary>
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
      ? `<details class="fold-card">
  <summary class="fold-summary"><span>${escHtml(dict.versionsMatrix)}</span><span class="muted">${plugin.versions.length}</span></summary>
  <div class="fold-body">
    <table class="data-table">
      <thead><tr><th>${escHtml(dict.version)}</th><th>${escHtml(dict.compat)}</th><th>${escHtml(dict.runtime)}</th><th>${escHtml(dict.published)}</th></tr></thead>
      <tbody>
        ${plugin.versions
          .map(
            (v) =>
              `<tr><td class="mono">v${escHtml(v.version)}${v.isPrerelease ? ' <span class="pill">pre</span>' : ''}</td><td class="mono muted" style="font-size:12px;">${escHtml(v.harnessCompat ?? '—')}</td><td class="mono muted">${escHtml(v.runtime)}</td><td class="mono muted">${formatDateShort(v.publishedAt)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>
</details>`
      : '';

  const hasDownloads = plugin.weeklyDownloads > 0;
  const heroMetricLabel = hasDownloads
    ? isZh
      ? '周下载量'
      : 'Weekly Downloads'
    : isZh
      ? 'GitHub Stars'
      : 'GitHub Stars';
  const heroMetricValue = hasDownloads
    ? formatCompactNumber(plugin.weeklyDownloads).toUpperCase()
    : formatCompactNumber(plugin.stars).toUpperCase();

  const siblingPluginsHtml =
    relatedPlugins.length > 0
      ? `<section class="article-plugin-bridge" aria-label="${isZh ? `同分类热门插件 · ${categoryLabel}` : `Related ${categoryLabel} Plugins`}">
          <div class="sec-bar">
            <h2 class="sec-bar-title" style="margin:0;">${isZh ? `同分类热门插件 · ${escHtml(categoryLabel)}` : `Related ${escHtml(categoryLabel)} Plugins`}</h2>
            <a class="link" style="font-size:12.5px;" href="${escHtml(urls.localizedPath(locale, `/categories/${plugin.category}/`))}">${isZh ? `查看全部 ${escHtml(categoryLabel)} →` : `All ${escHtml(categoryLabel)} →`}</a>
          </div>
          <div class="bridge-plugin-grid">
            ${relatedPlugins
              .slice(0, 6)
              .map((p) => {
                const pHref = urls.localizedPath(
                  locale,
                  `/plugins/${p.slug.split('/').map(encodeURIComponent).join('/')}/`,
                );
                const pDesc = pickLocalizedTldr(p, locale);
                return `<a class="bridge-plugin-card" href="${escHtml(pHref)}">
              <div class="bridge-plugin-head">
                <span class="bridge-plugin-name">${escHtml(p.displayName)}</span>
                <span class="mono muted">★ ${formatCompactNumber(p.stars)}</span>
              </div>
              ${pDesc ? `<p>${escHtml(pDesc)}</p>` : ''}
            </a>`;
              })
              .join('\n')}
          </div>
        </section>`
      : '';

  const bodyHtml = `
<div class="detail-wrap">
  <nav class="page-breadcrumb" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${isZh ? '插件榜' : 'Plugins'}</a>
    <span class="sep">/</span>
    <a href="${escHtml(urls.localizedPath(locale, `/categories/${plugin.category}/`))}">${escHtml(categoryLabel)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${escHtml(plugin.displayName)}</span>
  </nav>

  <header class="detail-header detail-hero-card">
    <div class="detail-title-row">
      ${
        ownerAvatar
          ? `<img class="detail-avatar" src="${escHtml(ownerAvatar)}" alt="${escHtml(plugin.owner ?? plugin.displayName)}" width="54" height="54" loading="eager" decoding="async" />`
          : `<span class="detail-avatar detail-avatar-fallback" aria-hidden="true">${avatarInitial}</span>`
      }
      <div style="min-width:0;flex:1;">
        <h1 class="detail-title">
          ${plugin.owner ? `<span class="detail-owner">${escHtml(plugin.owner)}/</span>` : ''}${escHtml(plugin.displayName)}
        </h1>
        <div class="detail-subline">
          <a class="detail-chip" href="${escHtml(urls.localizedPath(locale, `/categories/${plugin.category}/`))}">${escHtml(categoryLabel)}${plugin.latestVersion ? ` · v${escHtml(plugin.latestVersion)}` : ''}</a>
          ${plugin.license ? `<span class="detail-chip mono">${escHtml(plugin.license)}</span>` : ''}
          ${relUpdated && relUpdated !== '—' ? `<span class="detail-rel-time mono">${isZh ? `更新于 ${escHtml(relUpdated)}` : `Updated ${escHtml(relUpdated)}`}</span>` : ''}
        </div>
      </div>
    </div>
    ${cleanLead ? `<p class="detail-lead">${escHtml(cleanLead)}</p>` : ''}
    <div class="detail-cta-row">
      <a
        class="btn-dsh-install"
        href="http://127.0.0.1:3080/#dsh-plugin-install=${encodeURIComponent(deepLinkTarget)}"
        target="_blank"
        rel="noopener noreferrer"
        data-dsh-deeplink-btn
        data-install-target="${escHtml(deepLinkTarget)}"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>
        <span>${isZh ? '在本地 DSH 中安装 ↗' : 'Install in Local DSH ↗'}</span>
      </a>
      ${
        plugin.githubUrl
          ? `<a class="btn-github" href="${escHtml(plugin.githubUrl)}" target="_blank" rel="noopener noreferrer">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"/></svg>
        <span>${isZh ? 'GitHub 源码仓库' : 'View on GitHub'}</span>
        ${plugin.stars > 0 ? `<span class="cta-pill mono">★ ${escHtml(formatCompactNumber(plugin.stars))}</span>` : ''}
      </a>`
          : ''
      }
      ${
        plugin.npmUrl && plugin.npmPackageName
          ? `<a class="btn-npm" href="${escHtml(plugin.npmUrl)}" target="_blank" rel="noopener noreferrer">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 3h18v18H3V3zm4 4v10h4v-7h3v7h3V7H7z"/></svg>
        <span>${isZh ? 'npm 包主页' : 'View on npm'}</span>
        ${plugin.latestVersion ? `<span class="cta-pill mono">v${escHtml(plugin.latestVersion)}</span>` : ''}
      </a>`
          : ''
      }
    </div>
    <div class="detail-stats-bar">
      <div class="stat-tile">
        <span class="stat-tile-label"><span class="stat-dot" style="background:#f59e0b;"></span>GitHub Stars</span>
        <strong class="mono">${escHtml(formatCompactNumber(plugin.stars))}</strong>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-label"><span class="stat-dot" style="background:#6366f1;"></span>Forks</span>
        <strong class="mono">${escHtml(formatCompactNumber(plugin.forks))}</strong>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-label"><span class="stat-dot" style="background:#10b981;"></span>${isZh ? 'npm 周下载' : 'Downloads/wk'}</span>
        <strong class="mono">${plugin.weeklyDownloads > 0 ? escHtml(formatCompactNumber(plugin.weeklyDownloads)) : '—'}</strong>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-label"><span class="stat-dot" style="background:#0ea5e9;"></span>${isZh ? '最近更新' : 'Updated'}</span>
        <strong class="mono">${escHtml(relUpdated && relUpdated !== '—' ? relUpdated : formatDateShort(plugin.latestPublishedAt || plugin.updatedAt))}</strong>
      </div>
    </div>
    ${
      allTags.length > 0
        ? `<div class="detail-tags-strip" aria-label="${isZh ? '项目标签' : 'Project Tags'}">
      <span class="detail-tags-label">${isZh ? '项目标签' : 'Topics'}</span>
      ${allTags
        .map(
          (tag) =>
            `<a class="tag-item" href="${escHtml(urls.localizedPath(locale, '/search/'))}?q=${encodeURIComponent(tag)}">#${escHtml(tag)}</a>`,
        )
        .join('')}
    </div>`
        : ''
    }
  </header>

  <div class="detail-grid">
    <div class="detail-main">
      ${installSectionHtml}

      ${
        overviewHtml
          ? `<section class="summary-section">
        <div class="sec-bar">
          <h2 class="sec-bar-title" style="margin:0;">${isZh ? `${escHtml(plugin.displayName)} 简介与核心功能` : `${escHtml(plugin.displayName)} Overview`}</h2>
        </div>
        <div class="summary-box"><div class="prose">${overviewHtml}</div></div>
      </section>`
          : ''
      }

      ${docsSectionHtml}

      ${
        capabilitiesHtml || configSchemaHtml || versionsHtml
          ? `<div class="secondary-meta-stack">
        ${capabilitiesHtml}
        ${configSchemaHtml}
        ${versionsHtml}
      </div>`
          : ''
      }

      ${siblingPluginsHtml}
    </div>

    <aside class="detail-rail">
      <div>
        <div class="rail-label">${heroMetricLabel}</div>
        <div class="rail-big">${escHtml(heroMetricValue)}</div>
        <svg class="rail-spark" viewBox="0 0 240 32" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 28 Q50 25 100 20 T180 12 T240 6" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55" />
        </svg>
      </div>

      ${
        plugin.githubUrl
          ? `<div>
        <div class="rail-label">${isZh ? 'GitHub 源码仓库' : 'GitHub Repository'}</div>
        <div class="rail-val"><a href="${escHtml(plugin.githubUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(plugin.owner && plugin.repo ? `${plugin.owner}/${plugin.repo}` : plugin.slug)} ↗</a></div>
      </div>`
          : ''
      }

      ${
        hasDownloads
          ? `<div>
        <div class="rail-label">GitHub Stars</div>
        <div class="rail-val">☆ ${escHtml(formatCompactNumber(plugin.stars).toUpperCase())}</div>
      </div>`
          : ''
      }

      ${
        plugin.npmUrl && plugin.npmPackageName
          ? `<div>
        <div class="rail-label">${isZh ? 'npm 包地址' : 'npm Package'}</div>
        <div class="rail-val"><a href="${escHtml(plugin.npmUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(plugin.npmPackageName)} ↗</a></div>
      </div>`
          : ''
      }

      ${
        plugin.forks > 0
          ? `<div>
        <div class="rail-label">GitHub Forks</div>
        <div class="rail-val">${escHtml(formatCompactNumber(plugin.forks).toUpperCase())}</div>
      </div>`
          : ''
      }

      <div>
        <div class="rail-label">${isZh ? '最近更新' : 'Last Updated'}</div>
        <div class="rail-val">${escHtml(formatDateShort(plugin.latestPublishedAt || plugin.updatedAt))}${relUpdated && relUpdated !== '—' ? ` <span class="muted" style="font-size:12px;font-weight:400;">(${escHtml(relUpdated)})</span>` : ''}</div>
      </div>

      <div>
        <div class="rail-label">${isZh ? '兼容性与分发状态' : 'Compatibility & Registry'}</div>
        ${
          plugin.npmPackageName
            ? `<div class="rail-audit-row"><span>${isZh ? 'npm 预构建包' : 'npm Prebuilt'}</span><span class="status-pass">PASS</span></div>`
            : `<div class="rail-audit-row"><span>${isZh ? 'GitHub 源码' : 'GitHub Source'}</span><span class="mono muted">REPO</span></div>`
        }
        ${
          latestVer?.harnessCompat
            ? `<div class="rail-audit-row"><span>DSH ${escHtml(latestVer.harnessCompat)}</span><span class="status-pass">READY</span></div>`
            : ''
        }
        ${
          plugin.license
            ? `<div class="rail-audit-row"><span>${escHtml(dict.license)}</span><span class="mono muted">${escHtml(plugin.license)}</span></div>`
            : ''
        }
      </div>

      ${
        plugin.insights && plugin.insights.tags.length > 0
          ? `<div>
        <div class="rail-label">${isZh ? '相关标签' : 'Tags'}</div>
        <div class="tag-row">${plugin.insights.tags
          .slice(0, 8)
          .map(
            (tag) =>
              `<a class="tag-item" href="${escHtml(urls.localizedPath(locale, '/search/'))}?q=${encodeURIComponent(tag)}">#${escHtml(tag)}</a>`,
          )
          .join('')}</div>
      </div>`
          : ''
      }
    </aside>
  </div>
</div>

<!-- Guided Local DSH Install Modal (3-path zero-dead-end flow) -->
<div id="dsh-install-modal" class="dsh-modal-backdrop" hidden role="dialog" aria-modal="true" aria-labelledby="dsh-modal-title">
  <div class="dsh-modal-card">
    <div class="dsh-modal-head">
      <div>
        <div class="dsh-modal-kicker mono">${isZh ? 'ONE-CLICK DSH INSTALL' : 'ONE-CLICK DSH INSTALL'}</div>
        <h2 id="dsh-modal-title">${isZh ? `在本地 DSH 中安装 ${escHtml(plugin.displayName)}` : `Install ${escHtml(plugin.displayName)} in DSH`}</h2>
      </div>
      <button type="button" class="dsh-modal-close" data-dsh-modal-close aria-label="${isZh ? '关闭' : 'Close'}">✕</button>
    </div>

    <div class="dsh-modal-section dsh-modal-primary">
      <div class="dsh-step-head">
        <span class="dsh-step-badge">1</span>
        <div>
          <strong>${isZh ? '已安装「DeepSeek Guide 插件商店」？一键唤起安装' : 'Have the DSH Plugin Store installed? Launch directly'}</strong>
          <p>${isZh ? '将自动打开本地 DSH 的插件商店并弹出装前安全与权限扫描确认框。' : 'Opens your local DSH Store panel and launches the pre-install permission audit dialog.'}</p>
        </div>
      </div>
      <div class="dsh-launch-row">
        <label class="dsh-port-field mono">
          <span>http://127.0.0.1:</span>
          <input type="text" inputmode="numeric" maxlength="5" value="3080" data-dsh-port-input aria-label="${isZh ? '本地 DSH 端口' : 'Local DSH port'}" />
        </label>
        <a
          class="btn-dsh-install"
          href="http://127.0.0.1:3080/#dsh-plugin-install=${encodeURIComponent(deepLinkTarget)}"
          target="_blank"
          rel="noopener noreferrer"
          data-dsh-modal-launch
          data-install-target="${escHtml(deepLinkTarget)}"
        >
          <span>${isZh ? '立即在本地 DSH 中打开安装 ↗' : 'Open & Install in Local DSH ↗'}</span>
        </a>
      </div>
      <label class="dsh-direct-check">
        <input type="checkbox" data-dsh-direct-toggle />
        <span>${isZh ? '我已装好客户端商店，下次点击直接跳转（随时可点端口 ⚙ 重开此向导）' : 'Skip this guide next time and jump straight to local DSH'}</span>
      </label>
    </div>

    <div class="dsh-modal-section">
      <div class="dsh-step-head">
        <span class="dsh-step-badge dsh-step-badge-alt">2</span>
        <div style="flex:1;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>${isZh ? '首次使用？10 秒装好「DeepSeek Guide 插件商店」(123 KB)' : 'First time? Install the DSH Plugin Store once (123 KB)'}</strong>
            <a class="link" style="font-size:12px;" href="${escHtml(storeGuideHref)}">${isZh ? '图文教程 →' : 'Full guide →'}</a>
          </div>
          <p>${isZh ? '一次安装后，全站 16,000+ 插件均可网页一键唤起安装，还支持 AI 选插件与免重启换主题。' : 'Install once to unlock one-click web installs for 16,000+ plugins, AI plugin search, and zero-restart themes inside DSH.'}</p>
        </div>
      </div>

      <div class="dsh-mini-cmd-group">
        <div class="dsh-mini-label">${isZh ? '方式 A · DSH 桌面版 / Web 界面粘贴（免敲命令行，打开「插件 → 添加插件」粘贴）' : 'Option A · Paste in DSH Plugins UI (no terminal required)'}</div>
        <div class="cmd-box dsh-modal-cmd">
          <code>${escHtml(storeTgzUrl)}</code>
          <button type="button" class="copy-btn" data-copy-text="${escHtml(storeTgzUrl)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
            ${copyIconSvg}
            <span class="copy-label">${escHtml(dict.copy)}</span>
          </button>
        </div>
      </div>

      <div class="dsh-mini-cmd-group">
        <div class="dsh-mini-label">${isZh ? '方式 B · 终端 CLI 命令安装（装完重启一次 dsh web）' : 'Option B · Install via CLI (then restart dsh web)'}</div>
        <div class="cmd-box cmd-box-dark dsh-modal-cmd">
          <code><span class="cmd-prefix">$</span>${escHtml(storeCliCmd)}</code>
          <button type="button" class="copy-btn copy-btn-dark" data-copy-text="${escHtml(storeCliCmd)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
            ${copyIconSvg}
            <span class="copy-label">${escHtml(dict.copy)}</span>
          </button>
        </div>
      </div>
    </div>

    <details class="dsh-modal-fold">
      <summary>${isZh ? `不想装商店？直接手动安装 ${escHtml(plugin.displayName)}` : `Or install ${escHtml(plugin.displayName)} manually without the store`}</summary>
      <div class="dsh-modal-fold-body">
        <div class="dsh-mini-cmd-group">
          <div class="dsh-mini-label">${isZh ? 'DSH「添加插件」对话框粘贴用地址 / 包名' : 'Package / URL for DSH "Add Plugin" UI'}</div>
          <div class="cmd-box dsh-modal-cmd">
            <code>${escHtml(manualPasteSpec)}</code>
            <button type="button" class="copy-btn" data-copy-text="${escHtml(manualPasteSpec)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
              ${copyIconSvg}
              <span class="copy-label">${escHtml(dict.copy)}</span>
            </button>
          </div>
        </div>
        <div class="dsh-mini-cmd-group">
          <div class="dsh-mini-label">${isZh ? '完整 CLI 安装命令' : 'Full CLI Command'}</div>
          <div class="cmd-box dsh-modal-cmd">
            <code><span class="cmd-prefix">$</span>${escHtml(primaryInstallCmd)}</code>
            <button type="button" class="copy-btn" data-copy-text="${escHtml(primaryInstallCmd)}" data-label-copy="${escHtml(dict.copy)}" data-label-copied="${escHtml(dict.copied)}">
              ${copyIconSvg}
              <span class="copy-label">${escHtml(dict.copy)}</span>
            </button>
          </div>
        </div>
      </div>
    </details>
  </div>
</div>`;

  return renderLayout({
    locale,
    title: `${plugin.displayName}${verTag}`,
    fullTitle: seoFullTitle,
    description: seoDescription,
    keywords: seoKeywords,
    pathWithoutLocale,
    hreflangLocales: ['zh', 'en'],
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
