import type { UiLocale } from '@dsh/core';
import type { SiteUrlHelper, SsgConfig } from '../config.js';
import { escHtml, safeJsonLd } from '../html.js';
import { getDictionary, localeToHtmlLang } from '../i18n.js';

export interface LayoutProps {
  locale: UiLocale;
  title: string;
  fullTitle?: string;
  description: string;
  keywords?: string;
  pathWithoutLocale: string;
  canonicalUrlOverride?: string;
  hreflangLocales?: readonly UiLocale[];
  jsonLd?: Record<string, unknown>;
  ogImage?: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  cssHref: string;
  jsHref: string;
  urls: SiteUrlHelper;
  config: SsgConfig;
  bodyHtml: string;
}

export function renderLayout(props: LayoutProps): string {
  const {
    locale,
    title,
    fullTitle,
    description,
    keywords,
    pathWithoutLocale,
    canonicalUrlOverride,
    hreflangLocales = ['zh', 'en'],
    jsonLd,
    ogImage,
    ogType = 'website',
    noindex = false,
    cssHref,
    jsHref,
    urls,
    config,
    bodyHtml,
  } = props;

  const dict = getDictionary(locale);
  const htmlLang = localeToHtmlLang(locale);
  const canonical = canonicalUrlOverride ?? urls.absoluteLocalizedUrl(locale, pathWithoutLocale);
  const hreflangs = urls.buildHreflangLinks(pathWithoutLocale, hreflangLocales);
  const homeHref = urls.localizedPath(locale, '/');
  const themesHref = urls.localizedPath(locale, '/themes/');
  const guideHref = urls.localizedPath(locale, '/guide/');
  const storeGuideHref = urls.localizedPath(locale, '/guide/install-store/');
  const newsHref = urls.localizedPath(locale, '/news/');
  const dailyHref = urls.localizedPath(locale, '/news/daily/');
  const searchHref = urls.localizedPath(locale, '/search/');
  const submitHref = urls.localizedPath(locale, '/submit/');
  const aboutHref = urls.localizedPath(locale, '/about/');
  const privacyHref = urls.localizedPath(locale, '/privacy/');
  const termsHref = urls.localizedPath(locale, '/terms/');
  const themesLabel = locale === 'zh' ? '主题' : 'Themes';
  const guideLabel = locale === 'zh' ? '指南' : 'Guide';
  const clientStoreLabel = locale === 'zh' ? '客户端商店' : 'DSH App';
  const aboutLabel = locale === 'zh' ? '关于我们' : 'About';
  const privacyLabel = locale === 'zh' ? '隐私政策' : 'Privacy';
  const termsLabel = locale === 'zh' ? '服务条款' : 'Terms';
  const resolvedTitle = fullTitle ?? `${title} — ${dict.siteName}`;
  const resolvedDescription = description.replace(/\s+/g, ' ').trim().slice(0, 165);
  const resolvedOgImage = ogImage ?? urls.absoluteUrl(locale === 'zh' ? '/og-zh.png' : '/og-en.png');
  const ogLocale = locale === 'zh' ? 'zh_CN' : locale === 'ja' ? 'ja_JP' : 'en_US';
  const robotsDirective = noindex
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1';

  const pvuvTag =
    config.pvuvSiteId && config.pvuvScriptUrl
      ? `<script defer src="${escHtml(config.pvuvScriptUrl)}" data-site="${escHtml(config.pvuvSiteId)}"${
          config.pvuvIngestUrl ? ` data-api="${escHtml(config.pvuvIngestUrl)}"` : ''
        }></script>`
      : '';

  const langSwitchLinks = hreflangLocales
    .map((loc) => {
      const label = loc === 'en' ? 'EN' : loc === 'zh' ? '中文' : '日本語';
      const active = loc === locale ? ' class="active"' : '';
      return `<a href="${escHtml(urls.localizedPath(loc, pathWithoutLocale))}"${active}>${label}</a>`;
    })
    .join('');

  return `<!doctype html>
<html lang="${htmlLang}" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escHtml(resolvedTitle)}</title>
<meta name="description" content="${escHtml(resolvedDescription)}" />
${keywords ? `<meta name="keywords" content="${escHtml(keywords)}" />` : ''}
<meta name="robots" content="${robotsDirective}" />
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0b1120" media="(prefers-color-scheme: dark)" />
<link rel="icon" href="${escHtml(urls.withBase('/favicon.ico'))}" sizes="48x48" />
<link rel="icon" type="image/png" sizes="48x48" href="${escHtml(urls.withBase('/favicon-48.png'))}" />
<link rel="icon" type="image/svg+xml" href="${escHtml(urls.withBase('/favicon.svg'))}" />
<link rel="apple-touch-icon" sizes="180x180" href="${escHtml(urls.withBase('/apple-touch-icon.png'))}" />
<link rel="canonical" href="${escHtml(canonical)}" />
${hreflangs.map((h) => `<link rel="alternate" hreflang="${h.hreflang}" href="${escHtml(h.href)}" />`).join('\n')}
<link rel="alternate" type="application/rss+xml" title="${escHtml(dict.siteName)}" href="${escHtml(urls.localizedPath(locale, '/feed.xml'))}" />
<meta property="og:site_name" content="${escHtml(dict.siteName)}" />
<meta property="og:locale" content="${ogLocale}" />
<meta property="og:title" content="${escHtml(resolvedTitle)}" />
<meta property="og:description" content="${escHtml(resolvedDescription)}" />
<meta property="og:url" content="${escHtml(canonical)}" />
<meta property="og:type" content="${ogType}" />
<meta property="og:image" content="${escHtml(resolvedOgImage)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escHtml(resolvedTitle)}" />
<meta name="twitter:description" content="${escHtml(resolvedDescription)}" />
<meta name="twitter:image" content="${escHtml(resolvedOgImage)}" />
${jsonLd ? `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>` : ''}
${pvuvTag}
<link rel="stylesheet" href="${escHtml(cssHref)}" />
<script>(()=>{try{const s=localStorage.getItem('dsh-theme');if(s==='light'||s==='dark')document.documentElement.setAttribute('data-theme',s);}catch{}})();</script>
</head>
<body>
<header class="site-header">
  <div class="header-inner">
    <a class="brand-mark" href="${escHtml(homeHref)}">
      <svg class="brand-logo-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.5 22 20.5H2L12 2.5Z" />
      </svg>
      <span class="brand-slash" aria-hidden="true">/</span>
      <span>${escHtml(dict.siteName)}</span>
    </a>
    <div class="header-nav-group">
      <nav class="nav-links" aria-label="Primary">
        <a href="${escHtml(homeHref)}"${pathWithoutLocale === '/' ? ' class="active"' : ''}>${escHtml(dict.explore)}</a>
        <a href="${escHtml(themesHref)}"${pathWithoutLocale.startsWith('/themes') ? ' class="active"' : ''}>${escHtml(themesLabel)}</a>
        <a href="${escHtml(guideHref)}"${pathWithoutLocale.startsWith('/guide') ? ' class="active"' : ''}>${escHtml(guideLabel)}</a>
        <a href="${escHtml(newsHref)}"${pathWithoutLocale === '/news/' || (pathWithoutLocale.startsWith('/news/') && !pathWithoutLocale.startsWith('/news/daily')) ? ' class="active"' : ''}>${escHtml(dict.aiNews)}</a>
        <a href="${escHtml(dailyHref)}"${pathWithoutLocale.startsWith('/news/daily') ? ' class="active"' : ''}>${escHtml(dict.aiDailyDigest)}</a>
        <a href="${escHtml(searchHref)}"${pathWithoutLocale.startsWith('/search') ? ' class="active"' : ''}>${escHtml(dict.searchButton)}</a>
        <a href="${escHtml(submitHref)}"${pathWithoutLocale.startsWith('/submit') ? ' class="active"' : ''}>${escHtml(dict.submitPlugin)}</a>
        <a class="nav-pill-cta" href="${escHtml(storeGuideHref)}">${escHtml(clientStoreLabel)}</a>
      </nav>
      <span class="header-sep" aria-hidden="true"></span>
      <div class="header-right">
        <div class="lang-switch" aria-label="Language">${langSwitchLinks}</div>
        <button id="theme-toggle" class="icon-btn" type="button" aria-label="Toggle theme" title="Toggle theme">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"></circle>
            <path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"></path>
          </svg>
        </button>
      </div>
    </div>
  </div>
</header>
<nav class="mobile-nav-strip" aria-label="Mobile Navigation">
  <a href="${escHtml(homeHref)}"${pathWithoutLocale === '/' ? ' class="active"' : ''}>${escHtml(dict.explore)}</a>
  <a href="${escHtml(themesHref)}"${pathWithoutLocale.startsWith('/themes') ? ' class="active"' : ''}>${escHtml(themesLabel)}</a>
  <a href="${escHtml(guideHref)}"${pathWithoutLocale.startsWith('/guide') ? ' class="active"' : ''}>${escHtml(guideLabel)}</a>
  <a href="${escHtml(newsHref)}"${pathWithoutLocale.startsWith('/news') && !pathWithoutLocale.startsWith('/news/daily') ? ' class="active"' : ''}>${escHtml(dict.aiNews)}</a>
  <a href="${escHtml(dailyHref)}"${pathWithoutLocale.startsWith('/news/daily') ? ' class="active"' : ''}>${escHtml(dict.aiDailyDigest)}</a>
  <a href="${escHtml(searchHref)}"${pathWithoutLocale.startsWith('/search') ? ' class="active"' : ''}>${escHtml(dict.searchButton)}</a>
  <a href="${escHtml(submitHref)}"${pathWithoutLocale.startsWith('/submit') ? ' class="active"' : ''}>${escHtml(dict.submitPlugin)}</a>
  <a href="${escHtml(storeGuideHref)}">${escHtml(clientStoreLabel)}</a>
</nav>
<main class="wrap">
${bodyHtml}
</main>
<footer class="site-footer">
  <div class="wrap" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
    <span>${escHtml(dict.siteName)} · ${escHtml(dict.tagline)}</span>
    <span style="display:flex;gap:16px;flex-wrap:wrap;">
      <a href="${escHtml(themesHref)}">${escHtml(themesLabel)}</a>
      <a href="${escHtml(guideHref)}">${escHtml(guideLabel)}</a>
      <a href="${escHtml(newsHref)}">${escHtml(dict.aiNews)}</a>
      <a href="${escHtml(dailyHref)}">${escHtml(dict.aiDailyDigest)}</a>
      <a href="${escHtml(submitHref)}">${escHtml(dict.submitPlugin)}</a>
      <a href="${escHtml(aboutHref)}">${escHtml(aboutLabel)}</a>
      <a href="${escHtml(privacyHref)}">${escHtml(privacyLabel)}</a>
      <a href="${escHtml(termsHref)}">${escHtml(termsLabel)}</a>
      <a href="https://github.com/chocotan/dsh-hub" target="_blank" rel="noopener noreferrer">GitHub</a>
      <a href="${escHtml(urls.withBase('/index.json'))}">index.json</a>
      <a href="${escHtml(urls.withBase('/llms.txt'))}">llms.txt</a>
      <a href="${escHtml(urls.localizedPath(locale, '/feed.xml'))}">RSS</a>
      <a href="${escHtml(urls.withBase('/sitemap.xml'))}">Sitemap</a>
    </span>
  </div>
</footer>
<script defer src="${escHtml(jsHref)}"></script>
</body>
</html>`;
}
