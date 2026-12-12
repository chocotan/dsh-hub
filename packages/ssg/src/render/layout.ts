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
    hreflangLocales = ['en', 'zh', 'ja'],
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
  const canonical = urls.absoluteLocalizedUrl(locale, pathWithoutLocale);
  const hreflangs = urls.buildHreflangLinks(pathWithoutLocale, hreflangLocales);
  const homeHref = urls.localizedPath(locale, '/');
  const newsHref = urls.localizedPath(locale === 'ja' ? 'en' : locale, '/news/');
  const dailyHref = urls.localizedPath(locale === 'ja' ? 'en' : locale, '/news/daily/');
  const searchHref = urls.localizedPath(locale, '/search/');
  const submitHref = urls.localizedPath(locale, '/submit/');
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
<meta name="theme-color" content="#f6f3ec" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#161412" media="(prefers-color-scheme: dark)" />
<link rel="icon" type="image/svg+xml" href="${escHtml(urls.withBase('/favicon.svg'))}" />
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
  <div class="wrap header-inner">
    <div class="brand-group">
      <a class="brand-mark" href="${escHtml(homeHref)}">
        <svg class="brand-logo-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.5 21 7.5v9L12 21.5 3 16.5v-9L12 2.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
          <path d="M12 12 21 7.5M12 12v9.5M12 12 3 7.5" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        </svg>
        <span>${escHtml(dict.siteName)}</span>
      </a>
      <nav class="nav-links" aria-label="Primary">
        <a href="${escHtml(homeHref)}"${pathWithoutLocale === '/' ? ' class="active"' : ''}>${escHtml(dict.explore)}</a>
        <a href="${escHtml(newsHref)}"${pathWithoutLocale === '/news/' || (pathWithoutLocale.startsWith('/news/') && !pathWithoutLocale.startsWith('/news/daily')) ? ' class="active"' : ''}>${escHtml(dict.aiNews)}</a>
        <a href="${escHtml(dailyHref)}"${pathWithoutLocale.startsWith('/news/daily') ? ' class="active"' : ''}>${escHtml(dict.aiDailyDigest)}</a>
        <a href="${escHtml(searchHref)}"${pathWithoutLocale.startsWith('/search') ? ' class="active"' : ''}>${escHtml(dict.searchButton)}</a>
        <a href="${escHtml(submitHref)}"${pathWithoutLocale.startsWith('/submit') ? ' class="active"' : ''}>${escHtml(dict.submitPlugin)}</a>
      </nav>
    </div>
    <div class="header-right">
      <div class="lang-switch" aria-label="Language">${langSwitchLinks}</div>
      <button id="theme-toggle" class="icon-btn" type="button" aria-label="Toggle theme" title="Toggle theme">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="4"></circle>
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
        </svg>
      </button>
    </div>
  </div>
</header>
<main class="wrap">
${bodyHtml}
</main>
<footer class="site-footer">
  <div class="wrap" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
    <span>${escHtml(dict.siteName)} · ${escHtml(dict.tagline)}</span>
    <span style="display:flex;gap:16px;flex-wrap:wrap;">
      <a href="${escHtml(newsHref)}">${escHtml(dict.aiNews)}</a>
      <a href="${escHtml(dailyHref)}">${escHtml(dict.aiDailyDigest)}</a>
      <a href="${escHtml(submitHref)}">${escHtml(dict.submitPlugin)}</a>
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
