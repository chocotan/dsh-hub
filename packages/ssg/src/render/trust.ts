import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml } from '../html.js';
import { getDictionary } from '../i18n.js';
import { buildOgImageUrl } from '../seo.js';
import { renderLayout } from './layout.js';

export type TrustPageKind = 'about' | 'privacy' | 'terms';

export function renderTrustPage(params: {
  kind: TrustPageKind;
  locale: UiLocale;
  totalPlugins: number;
  urls: SiteUrlHelper;
  config: SsgConfig;
  cssHref: string;
  jsHref: string;
}): string {
  const { kind, locale, totalPlugins, urls, config, cssHref, jsHref } = params;
  const isZh = locale === 'zh';
  const dict = getDictionary(locale);
  const pathWithoutLocale = `/${kind}/`;
  const countStr = totalPlugins.toLocaleString();
  const repoHref = 'https://github.com/chocotan/dsh-hub';

  if (kind === 'about') {
    const title = isZh ? '关于我们 — DeepSeek Guide 开源插件市场' : 'About DeepSeek Guide — Open DSH Plugin Store';
    const description = isZh
      ? `了解 DeepSeek Guide：由开源社区维护的 DeepSeek Harness (DSH) 插件市场与主题商店，每日自动索引并验证 ${countStr}+ 款 npm 与 GitHub 插件。`
      : `About DeepSeek Guide: an independent open-source plugin store and theme directory for DeepSeek Harness (DSH), indexing ${countStr}+ verified npm and GitHub plugins daily.`;

    const bodyHtml = `<article class="trust-page-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${isZh ? '关于我们' : 'About'}</span>
  </nav>
  <h1>${isZh ? '关于 DeepSeek Guide' : 'About DeepSeek Guide'}</h1>
  <p>${
    isZh
      ? `<strong>DeepSeek Guide</strong>（<code>deepseek.guide</code>）是一个独立、完全开源的 <strong>DeepSeek 插件市场</strong>与 <strong>DeepSeek Harness (DSH) 插件商店</strong>，致力于帮助开发者与普通用户快速发现、筛选并一键安装高质量的 DSH 插件与主题皮肤。`
      : `<strong>DeepSeek Guide</strong> (<code>deepseek.guide</code>) is an independent, open-source <strong>DeepSeek plugin store</strong> and <strong>DeepSeek Harness (DSH) marketplace</strong> built to help users discover, compare, and install verified DSH plugins and themes.`
  }</p>
  <h2>${isZh ? '数据来源与每日自动化校验' : 'Data Sources &amp; Daily Automated Indexing'}</h2>
  <ul>
    <li>${isZh ? `全网聚合 npm 官方注册表与 GitHub（含 <code>topic:dsh-plugin</code> 专题仓库），当前已索引 <strong>${countStr}+</strong> 款插件与主题。` : `Aggregates packages from npm and GitHub (including <code>topic:dsh-plugin</code>), currently indexing <strong>${countStr}+</strong> plugins and themes.`}</li>
    <li>${isZh ? '每条收录均校验 <code>package.json</code> 中的 <code>dsh.bundle</code> 声明、版本兼容矩阵与仓库活跃度，过滤低质量或无效项目。' : 'Validates <code>dsh.bundle</code> manifests, compatibility ranges, Stars, and weekly download metrics automatically every day.'}</li>
    <li>${isZh ? '提供开源的客户端内嵌商店插件 <code>dsh-store-plugin</code>，支持 DSH 侧边栏免重启换肤、AI 选插件与装前权限静态扫描。' : 'Ships the open-source in-app <code>dsh-store-plugin</code> bundle for live theme switching, AI plugin search, and pre-install permission audits.'}</li>
  </ul>
  <h2>${isZh ? '独立社区声明与联系反馈' : 'Independence &amp; Contact'}</h2>
  <p>${
    isZh
      ? `DeepSeek Guide 为独立开源社区项目，与 DeepSeek 官方（深度求索）无隶属或商业代理关系。全部网站构建代码与客户端插件源码均公开托管在 <a class="link" href="${repoHref}" target="_blank" rel="noopener noreferrer">GitHub (chocotan/dsh-hub)</a>。如需提交新插件、纠错或下架请求，请直接在 GitHub 提交 Issue。`
      : `DeepSeek Guide is an independent community project not affiliated with or endorsed by DeepSeek AI. All source code is open on <a class="link" href="${repoHref}" target="_blank" rel="noopener noreferrer">GitHub (chocotan/dsh-hub)</a>. Submit plugins, corrections, or takedown requests via GitHub Issues.`
  }</p>
</article>`;

    return renderLayout({
      locale,
      title,
      fullTitle: title,
      description,
      pathWithoutLocale,
      ogImage: buildOgImageUrl(urls, locale),
      cssHref,
      jsHref,
      urls,
      config,
      bodyHtml,
    });
  }

  if (kind === 'privacy') {
    const title = isZh ? '隐私政策 — DeepSeek Guide' : 'Privacy Policy — DeepSeek Guide';
    const description = isZh
      ? 'DeepSeek Guide 隐私政策：全站为纯静态网站，无登录追踪、无第三方广告 Cookie，仅记录匿名页面访问统计。'
      : 'Privacy Policy for DeepSeek Guide: static site with no tracking cookies, no personal data collection, and anonymous aggregate analytics only.';

    const bodyHtml = `<article class="trust-page-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${isZh ? '隐私政策' : 'Privacy Policy'}</span>
  </nav>
  <h1>${isZh ? '隐私政策' : 'Privacy Policy'}</h1>
  <p>${
    isZh
      ? 'DeepSeek Guide（deepseek.guide）是一个静态内容与插件索引网站。我们高度重视用户隐私，遵循最小化数据原则：'
      : 'DeepSeek Guide (deepseek.guide) is a static directory site designed with privacy by default:'
  }</p>
  <h2>${isZh ? '1. 我们收集的信息' : '1. Information We Collect'}</h2>
  <ul>
    <li>${isZh ? '<strong>无账号与个人数据</strong>：本站不提供注册登录，不收集姓名、邮箱、手机号或支付信息。' : '<strong>No personal accounts</strong>: We do not collect names, emails, or account credentials.'}</li>
    <li>${isZh ? '<strong>匿名访问统计</strong>：本站使用轻量自托管统计（pvuv）记录页面浏览量与安装命令复制事件，不写入跨站追踪 Cookie，不进行广告画像。' : '<strong>Aggregate analytics</strong>: We use lightweight privacy-friendly analytics (pvuv) to measure page views and copy events without advertising cookies.'}</li>
    <li>${isZh ? '<strong>本地浏览器偏好</strong>：深浅色主题、卡片/列表视图偏好及自定义本地 DSH 端口仅保存在你的浏览器 <code>localStorage</code> 中，不会上传至服务器。' : '<strong>Local preferences</strong>: Theme choice, card/table view mode, and custom local DSH port are stored solely in your browser <code>localStorage</code>.'}</li>
  </ul>
  <h2>${isZh ? '2. 外部链接与第三方服务' : '2. Third-Party Links'}</h2>
  <p>${
    isZh
      ? '插件卡片头像直接从 GitHub（avatars.githubusercontent.com）加载，点击 GitHub 或 npm 链接将跳转至对应第三方平台并受其隐私政策约束。'
      : 'Author avatars load directly from GitHub (avatars.githubusercontent.com). External links to GitHub and npm are governed by their respective privacy policies.'
  }</p>
</article>`;

    return renderLayout({
      locale,
      title,
      fullTitle: title,
      description,
      pathWithoutLocale,
      ogImage: buildOgImageUrl(urls, locale),
      cssHref,
      jsHref,
      urls,
      config,
      bodyHtml,
    });
  }

  const title = isZh ? '服务条款与免责声明 — DeepSeek Guide' : 'Terms of Service — DeepSeek Guide';
  const description = isZh
    ? 'DeepSeek Guide 服务条款与第三方开源插件安全免责声明。'
    : 'Terms of Service and third-party open-source plugin disclaimer for DeepSeek Guide.';

  const bodyHtml = `<article class="trust-page-wrap">
  <nav class="page-breadcrumb mono" aria-label="Breadcrumb">
    <a href="${escHtml(urls.localizedPath(locale, '/'))}">${escHtml(dict.siteName)}</a>
    <span class="sep">/</span>
    <span class="sec-text">${isZh ? '服务条款' : 'Terms'}</span>
  </nav>
  <h1>${isZh ? '服务条款与免责声明' : 'Terms of Service &amp; Disclaimer'}</h1>
  <h2>${isZh ? '1. 开源插件索引与安全提示' : '1. Third-Party Open-Source Plugins'}</h2>
  <p>${
    isZh
      ? '本站索引的全部 DeepSeek Harness (DSH) 插件与主题均来自公开的 npm 仓库与 GitHub 开源项目，其代码版权与许可证归各自原作者所有。安装任何第三方社区插件（特别是需要放行 pnpm allowBuilds 构建脚本或执行本地命令的插件）前，请务必自行审阅源代码并评估安全风险。'
      : 'All indexed DeepSeek Harness (DSH) plugins and themes originate from public npm packages and GitHub repositories owned by their respective authors. Please review source code and build scripts carefully before installing third-party plugins.'
  }</p>
  <h2>${isZh ? '2. 版权与移除请求' : '2. Attribution &amp; Removal'}</h2>
  <p>${
    isZh
      ? `如您是某插件仓库作者并希望更新展示信息或从索引中移除，请通过 <a class="link" href="${repoHref}/issues" target="_blank" rel="noopener noreferrer">GitHub Issues</a> 联系我们，我们会在核实仓库归属后尽快处理。`
      : `If you are a repository owner and wish to update metadata or request removal from the index, please open an issue at <a class="link" href="${repoHref}/issues" target="_blank" rel="noopener noreferrer">GitHub Issues</a>.`
  }</p>
</article>`;

  return renderLayout({
    locale,
    title,
    fullTitle: title,
    description,
    pathWithoutLocale,
    ogImage: buildOgImageUrl(urls, locale),
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  });
}
