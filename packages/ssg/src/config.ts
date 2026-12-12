import type { UiLocale } from '@dsh/core';

export interface SsgConfig {
  /** Absolute origin + optional basePath without trailing slash, e.g. https://user.github.io/dsh-plugin-store */
  siteUrl: string;
  /** Origin only, e.g. https://user.github.io */
  origin: string;
  /** Normalized base path: '' for root domain, or '/repo-name' (leading slash, no trailing slash) */
  basePath: string;
  /** GitHub repository in owner/repo format for Issue submission & translation links */
  githubRepo: string;
  /** Optional custom domain to emit into dist/CNAME */
  customDomain: string;
  /** Optional pvuv.ai analytics snippet settings */
  pvuvSiteId: string;
  pvuvScriptUrl: string;
  pvuvIngestUrl: string;
  /** Output directory path */
  outDir: string;
  /** Input SQLite database path */
  dbPath: string;
  /** Public assets directory (favicon.svg, og-en.png, og-zh.png) */
  publicAssetsDir: string;
}

export function normalizeBasePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '/') return '';
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}`;
}

export function createSiteUrlHelper(siteUrlInput: string, explicitBasePath?: string) {
  const cleanSite = siteUrlInput.trim().replace(/\/+$/, '') || 'https://dsh-plugin-store.github.io';
  const parsed = new URL(cleanSite);
  const derivedBase = normalizeBasePath(parsed.pathname);
  const basePath = explicitBasePath !== undefined ? normalizeBasePath(explicitBasePath) : derivedBase;
  const origin = parsed.origin;
  const siteUrl = `${origin}${basePath}`;

  function withBase(path: string): string {
    const clean = path.startsWith('/') ? path : `/${path}`;
    if (!basePath) return clean;
    if (clean === '/') return `${basePath}/`;
    return `${basePath}${clean}`;
  }

  function localizedPath(locale: UiLocale, pathWithoutLocale: string): string {
    const clean = pathWithoutLocale.startsWith('/') ? pathWithoutLocale : `/${pathWithoutLocale}`;
    if (locale === 'zh') return withBase(clean);
    const prefixed = clean === '/' ? `/${locale}/` : `/${locale}${clean}`;
    return withBase(prefixed);
  }

  function absoluteUrl(pathWithOptionalLocale: string): string {
    const clean = pathWithOptionalLocale.startsWith('/') ? pathWithOptionalLocale : `/${pathWithOptionalLocale}`;
    if (basePath && (clean === basePath || clean.startsWith(`${basePath}/`))) {
      return `${origin}${clean}`;
    }
    return `${siteUrl}${clean}`;
  }

  function absoluteLocalizedUrl(locale: UiLocale, pathWithoutLocale: string): string {
    return `${origin}${localizedPath(locale, pathWithoutLocale)}`;
  }

  function buildHreflangLinks(
    pathWithoutLocale: string,
    locales: readonly UiLocale[] = ['zh', 'en', 'ja'],
  ): Array<{ hreflang: string; href: string }> {
    const links: Array<{ hreflang: string; href: string }> = [];
    for (const loc of locales) {
      links.push({
        hreflang: loc === 'zh' ? 'zh-CN' : loc,
        href: absoluteLocalizedUrl(loc, pathWithoutLocale),
      });
    }
    links.push({
      hreflang: 'x-default',
      href: absoluteLocalizedUrl('zh', pathWithoutLocale),
    });
    return links;
  }

  return {
    origin,
    basePath,
    siteUrl,
    withBase,
    localizedPath,
    absoluteUrl,
    absoluteLocalizedUrl,
    buildHreflangLinks,
  };
}

export type SiteUrlHelper = ReturnType<typeof createSiteUrlHelper>;
