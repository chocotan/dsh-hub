import type { Category, UiLocale } from '@dsh/core';
import type { SiteUrlHelper } from './config.js';
import { escHtml } from './html.js';
import { getDictionary } from './i18n.js';
import type { SsgPluginRecord } from './types.js';

export interface FaqEntry {
  question: string;
  answer: string;
}

/**
 * Safely formats plain-text FAQ answers containing backtick-wrapped inline code
 * into clean HTML `<code>...</code>` without double-escaping angle brackets.
 */
export function formatFaqAnswerHtml(raw: string): string {
  const parts = raw.split(/`([^`]+)`/g);
  return parts
    .map((part, idx) => (idx % 2 === 1 ? `<code>${escHtml(part)}</code>` : escHtml(part)))
    .join('');
}

export function getHomeFaqs(locale: UiLocale, urls: SiteUrlHelper, totalActive = 16000): FaqEntry[] {
  const indexUrl = urls.absoluteUrl('/index.json');
  const countStr = totalActive.toLocaleString();
  if (locale === 'zh') {
    return [
      {
        question: 'DeepSeek 插件（DSH 插件）怎么安装？支持一键安装吗？',
        answer:
          '在终端运行 `dsh plugin --profile web add <npm包名>` 即可一键安装预构建 npm 插件；若插件托管在 GitHub，可运行 `dsh plugin --profile web add github:owner/repo`。更推荐先安装「DeepSeek Guide 客户端商店」插件，装好后即可在 DSH 左侧栏直接浏览、搜索并一键安装全量 npm 与 GitHub 插件，大多数插件与主题免重启即时生效。',
      },
      {
        question: 'DeepSeek 主题推荐有哪些？DSH 主题怎么免重启换肤？',
        answer:
          '本站独立开设了「DSH 主题商店」（/themes/），收录 560+ 款深色暗黑、浅色护眼、毛玻璃与动态壁纸主题（如 dsh-wallpaper-engine、dsh-claude-style、dsh-themes 等）。安装本商店客户端插件后，打开「主题」标签页即可通过 DSH 原生 ctx.theme 接口免重启实时切换已装主题。',
      },
      {
        question: '如何在 DSH 0.2.1+ 中添加本插件市场作为官方索引源？',
        answer: `打开 DeepSeek Harness 设置页 → Plugins → Discover → Index sources，添加本注册表的 Format-1 索引地址 ${indexUrl}，即可在客户端原生发现页中直接检索并安装。`,
      },
      {
        question: '从 npm 安装和从 GitHub 安装有什么区别？遇到 allowBuilds 或 command not found 怎么办？',
        answer:
          'npm 预构建包速度最快、无需本地编译，优先推荐；从 GitHub 源码安装时若触发 pnpm 构建脚本保护（ERR_PNPM_IGNORED_BUILDS），按提示把包名加入对应 profile 的 pnpm-workspace.yaml 的 allowBuilds 列表后重试即可。若终端提示 `dsh: command not found`，先确认已全局安装 `@deepseek-ai/dsh` 并将 npm/pnpm 全局 bin 目录加入 PATH。',
      },
      {
        question: `这里收录的 ${countStr}+ 款 DeepSeek 插件多久更新一次？如何提交新插件？`,
        answer:
          '自动化工作流每日定时扫描 npm 官方库与 GitHub（含 topic:dsh-plugin 专题）上的新 dsh.bundle 插件，自动同步 Stars、周下载量并生成中英 AI 介绍；客户端插件商店每 5 分钟自动拉取最新索引，也可在提交页一键发起 GitHub Issue 自动校验收录。',
      },
    ];
  }
  return [
    {
      question: 'How do I install a DeepSeek plugin (DSH plugin)?',
      answer:
        'Run `dsh plugin --profile web add <npm-package>` for prebuilt npm bundles, or `dsh plugin --profile web add github:owner/repo` for GitHub repositories. You can also install the DeepSeek Guide Plugin Store directly into DSH for one-click browsing and installation of both npm and GitHub plugins—most bundles activate live without restarting.',
    },
    {
      question: 'Where can I find DeepSeek Harness themes and how do I switch skins without restarting?',
      answer:
        'Visit our dedicated DSH Themes Store (/themes/) featuring 560+ dark, light, glassmorphism, and wallpaper themes (such as dsh-wallpaper-engine, dsh-claude-style, and dsh-themes). With the DeepSeek Guide store plugin installed, switch any loaded theme live via ctx.theme with zero restart.',
    },
    {
      question: 'How do I add this DeepSeek Plugin Store as an Index Source in DSH 0.2.1+?',
      answer: `Open DeepSeek Harness Settings → Plugins → Discover → Index sources and add ${indexUrl} (Format-1 catalog JSON) to browse and install verified plugins inside the native DSH UI.`,
    },
    {
      question: 'What is the difference between npm and GitHub install (allowBuilds)?',
      answer:
        'npm packages ship prebuilt bundles and install fastest. Installing straight from GitHub source may trigger pnpm build-script protection (ERR_PNPM_IGNORED_BUILDS) — add the reported package name to allowBuilds in your profile pnpm-workspace.yaml and retry.',
    },
    {
      question: `How often are the ${countStr}+ indexed DeepSeek plugins updated?`,
      answer:
        'Automated daily workflows scan npm and GitHub (including topic:dsh-plugin) for new dsh.bundle packages, refresh Stars and weekly downloads, and publish updated bilingual indexes. The in-DSH store plugin refreshes its catalog automatically every 5 minutes.',
    },
  ];
}

export function getThemesFaqs(locale: UiLocale, themeCount: number): FaqEntry[] {
  const countStr = themeCount.toLocaleString();
  if (locale === 'zh') {
    return [
      {
        question: 'DeepSeek Harness（DSH）热门主题怎么选？',
        answer: `本站共收录 ${countStr}+ 款实测 DSH 主题插件：追求动态视频背景推荐 dsh-wallpaper-engine；偏好极简浅色/仿 Claude 排版推荐 dsh-claude-style；想要上百套昼夜双模与二次元皮肤可关注 dsh-themes 或 dsh-deep-whale。上方可直接按「深色暗黑」「浅色护眼」「壁纸毛玻璃」实时筛选。`,
      },
      {
        question: 'DSH 主题插件怎么安装？需要重启吗？',
        answer:
          '复制任意主题卡片的 `dsh plugin --profile web add ...` 命令在终端运行，或在本地「DeepSeek Guide 客户端商店」内点击一键安装。安装后在客户端商店的「主题」标签页点击即可通过 ctx.theme 免重启实时切换并持久化保存。',
      },
      {
        question: 'npm 主题包和 GitHub 主题仓库有什么区别？',
        answer:
          '带绿色 npm 标签的主题为预构建包，安装最快最稳；GitHub 源码主题同样支持在客户端商店 v0.2.1+ 中一键安装，若包含构建脚本按日志提示在 pnpm-workspace.yaml 放行 allowBuilds 即可。',
      },
    ];
  }
  return [
    {
      question: 'Which DeepSeek Harness (DSH) themes are most popular?',
      answer: `We index ${countStr}+ verified DSH themes: try dsh-wallpaper-engine for animated glassmorphism backgrounds, dsh-claude-style for a clean minimal look, or multi-skin packs like dsh-themes and dsh-deep-whale. Use the style chips above to filter Dark, Light, or Glass & Wallpaper themes instantly.`,
    },
    {
      question: 'How do I install and switch DSH themes without restarting?',
      answer:
        'Copy the `dsh plugin --profile web add ...` command on any theme card or click one-click install inside the DeepSeek Guide DSH plugin. Once installed, switch active themes live in the Themes tab via ctx.theme with zero restart.',
    },
    {
      question: 'Do GitHub-only DSH themes support one-click install?',
      answer:
        'Yes. DeepSeek Guide Plugin Store v0.2.1+ supports one-click installation for both prebuilt npm themes and catalog-verified GitHub repositories (including monorepo subpaths).',
    },
  ];
}

export function buildOgImageUrl(urls: SiteUrlHelper, locale: UiLocale): string {
  return urls.absoluteUrl(locale === 'zh' ? '/og-zh.png' : '/og-en.png');
}

export function buildHomeJsonLd(params: {
  locale: UiLocale;
  urls: SiteUrlHelper;
  topPlugins: readonly SsgPluginRecord[];
  totalActive?: number;
}): Record<string, unknown> {
  const { locale, urls, topPlugins, totalActive = topPlugins.length } = params;
  const dict = getDictionary(locale);
  const homeUrl = urls.absoluteLocalizedUrl(locale, '/');
  const searchUrl = `${urls.absoluteLocalizedUrl(locale, '/search/')}?q={search_term_string}`;
  const faqs = getHomeFaqs(locale, urls, totalActive);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${urls.siteUrl}/#organization`,
        name: dict.siteName,
        url: urls.absoluteLocalizedUrl('zh', '/'),
        logo: {
          '@type': 'ImageObject',
          url: urls.absoluteUrl('/apple-touch-icon.png'),
          width: 180,
          height: 180,
        },
        sameAs: ['https://github.com/chocotan/dsh-hub'],
      },
      {
        '@type': 'WebSite',
        '@id': `${urls.siteUrl}/#website`,
        url: homeUrl,
        name: dict.siteName,
        publisher: { '@id': `${urls.siteUrl}/#organization` },
        alternateName: [
          'DeepSeek 插件市场',
          'DeepSeek Plugin Store',
          'DSH 插件商店',
          'DSH 主题商店',
          'DeepSeek Harness Plugin Registry',
        ],
        description: dict.heroSubtitle,
        inLanguage: locale === 'zh' ? 'zh-CN' : locale,
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: searchUrl,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'ItemList',
        name:
          locale === 'zh'
            ? '热门 DeepSeek Harness (DSH) 插件排行榜'
            : locale === 'ja'
              ? '人気 DeepSeek Harness (DSH) プラグイン一覧'
              : 'Top DeepSeek Harness (DSH) Plugins',
        numberOfItems: Math.min(topPlugins.length, 20),
        itemListElement: topPlugins.slice(0, 20).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: p.displayName,
          url: urls.absoluteLocalizedUrl(locale, `/plugins/${p.slug}/`),
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
    ],
  };
}

export function buildCategoryJsonLd(params: {
  locale: UiLocale;
  urls: SiteUrlHelper;
  category: Category;
  label: string;
  description: string;
  total: number;
  items: readonly SsgPluginRecord[];
}): Record<string, unknown> {
  const { locale, urls, category, label, description, total, items } = params;
  const dict = getDictionary(locale);
  const catUrl = urls.absoluteLocalizedUrl(locale, `/categories/${category}/`);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: label,
        description,
        url: catUrl,
        inLanguage: locale === 'zh' ? 'zh-CN' : locale,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: total,
          itemListElement: items.slice(0, 20).map((p, idx) => ({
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
            name: label,
            item: catUrl,
          },
        ],
      },
    ],
  };
}

/**
 * Builds deduplicated alternate identifiers for a plugin (npm package, owner/repo, repo name, slug)
 * used in Schema.org `alternateName` and keyword derivation.
 */
export function buildPluginAlternateNames(plugin: SsgPluginRecord): string[] {
  const repoFull = plugin.owner && plugin.repo ? `${plugin.owner}/${plugin.repo}` : null;
  const baseName = plugin.displayName.includes('#') ? plugin.displayName.split('#')[0]!.trim() : null;
  const candidates = [
    plugin.npmPackageName,
    repoFull,
    plugin.repo,
    baseName,
    plugin.slug,
  ];
  const seen = new Set<string>([plugin.displayName.toLowerCase()]);
  const out: string[] = [];
  for (const c of candidates) {
    const val = (c ?? '').trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
}

/**
 * Generates clean, high-intent long-tail SEO keywords per plugin (e.g. `dsh-test-plugin`,
 * `dsh-test-plugin github`, `dsh-test-plugin npm`, `dsh-test-plugin 安装`, `owner/repo`)
 * shared by both `<meta name="keywords">` and Schema.org JSON-LD `keywords`.
 */
export function buildPluginSeoKeywords(
  plugin: SsgPluginRecord,
  locale: UiLocale,
  categoryLabel: string,
): string[] {
  const name = plugin.displayName.trim();
  const repoFull = plugin.owner && plugin.repo ? `${plugin.owner}/${plugin.repo}` : null;
  const hasGithub = Boolean(plugin.githubUrl || repoFull);
  const pkg = plugin.npmPackageName?.trim() || null;

  const list: string[] = [name];
  if (hasGithub) list.push(`${name} github`);
  if (pkg) {
    list.push(`${name} npm`);
    if (pkg.toLowerCase() !== name.toLowerCase()) {
      list.push(pkg, `${pkg} npm`);
    }
  }
  if (repoFull) list.push(repoFull);
  if (plugin.repo && plugin.repo.toLowerCase() !== name.toLowerCase()) {
    list.push(plugin.repo);
    if (hasGithub) list.push(`${plugin.repo} github`);
  }

  if (locale === 'zh') {
    list.push(
      `${name} 插件`,
      `${name} 介绍`,
      `${name} 简介`,
      `${name} 安装`,
      `${name} dsh`,
      'DeepSeek Harness',
      'DSH 插件',
      'dsh.bundle',
      categoryLabel,
    );
  } else {
    list.push(
      `${name} plugin`,
      `${name} overview`,
      `${name} install`,
      `${name} dsh`,
      'DeepSeek Harness',
      'DSH plugin',
      'dsh plugin add',
      'dsh.bundle',
      categoryLabel,
    );
  }

  for (const tag of plugin.insights?.tags ?? []) {
    if (tag) list.push(tag);
  }

  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const kw of list) {
    const clean = kw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
  }
  return deduped;
}

export function buildPluginDetailJsonLd(params: {
  plugin: SsgPluginRecord;
  canonicalUrl: string;
  locale: UiLocale;
  urls: SiteUrlHelper;
}): Record<string, unknown> {
  const { plugin, canonicalUrl, locale, urls } = params;
  const dict = getDictionary(locale);
  const catLabel = dict.categoryLabels[plugin.category] ?? plugin.category;
  const latestVer = plugin.versions[0];

  const localizedDesc =
    locale === 'zh'
      ? plugin.insights?.tldrZh || plugin.insights?.tldrEn || plugin.description || `${plugin.displayName} DeepSeek Harness 插件`
      : locale === 'ja'
        ? plugin.insights?.tldrJa || plugin.insights?.tldrEn || plugin.description || `${plugin.displayName} DeepSeek Harness プラグイン`
        : plugin.insights?.tldrEn || plugin.description || `${plugin.displayName} plugin for DeepSeek Harness`;

  const keywords = buildPluginSeoKeywords(plugin, locale, catLabel);
  const alternateNames = buildPluginAlternateNames(plugin);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['SoftwareApplication', 'SoftwareSourceCode'],
        name: plugin.displayName,
        ...(alternateNames.length > 0
          ? { alternateName: alternateNames.length === 1 ? alternateNames[0] : alternateNames }
          : {}),
        identifier: plugin.id,
        url: canonicalUrl,
        applicationCategory: 'DeveloperApplication',
        applicationSubCategory: catLabel,
        operatingSystem: 'Linux, macOS, Windows',
        ...(plugin.repoUrl ? { codeRepository: plugin.repoUrl } : {}),
        ...(plugin.npmUrl ? { downloadUrl: plugin.npmUrl } : {}),
        description: localizedDesc,
        inLanguage: locale === 'zh' ? 'zh-CN' : locale,
        ...(plugin.latestVersion ? { softwareVersion: plugin.latestVersion, version: plugin.latestVersion } : {}),
        ...(plugin.license ? { license: plugin.license } : {}),
        ...(latestVer?.runtime && latestVer.runtime !== 'unknown' ? { runtimePlatform: latestVer.runtime } : {}),
        ...(plugin.owner
          ? {
              author: {
                '@type': 'Person',
                name: plugin.owner,
                url: `https://github.com/${encodeURIComponent(plugin.owner)}`,
              },
            }
          : {}),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        ...(plugin.stars > 0
          ? {
              interactionStatistic: {
                '@type': 'InteractionCounter',
                interactionType: 'https://schema.org/LikeAction',
                userInteractionCount: plugin.stars,
              },
            }
          : {}),
        keywords: Array.from(new Set(keywords)).join(', '),
        ...(plugin.updatedAt ? { dateModified: new Date(plugin.updatedAt * 1000).toISOString() } : {}),
        ...(plugin.latestPublishedAt
          ? { datePublished: new Date(plugin.latestPublishedAt * 1000).toISOString() }
          : {}),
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
            name: catLabel,
            item: urls.absoluteLocalizedUrl(locale, `/categories/${plugin.category}/`),
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: plugin.displayName,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };
}
