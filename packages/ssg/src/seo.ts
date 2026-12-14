import type { Category, UiLocale } from '@dsh/core';
import type { SiteUrlHelper } from './config.js';
import { getDictionary } from './i18n.js';
import type { SsgPluginRecord } from './types.js';

export interface FaqEntry {
  question: string;
  answer: string;
}

export function getHomeFaqs(locale: UiLocale, urls: SiteUrlHelper): FaqEntry[] {
  const indexUrl = urls.absoluteUrl('/index.json');
  if (locale === 'zh') {
    return [
      {
        question: 'DeepSeek Harness（DSH）插件怎么安装？',
        answer:
          '在终端运行 `dsh plugin --profile web add <npm包名>` 即可一键安装预构建插件（例如 `dsh plugin --profile web add dshmarket`）。若插件仅发布在 GitHub，可使用 `dsh plugin --profile web add github:owner/repo` 安装，装完后重启 dsh web 即可生效。',
      },
      {
        question: '如何在 DSH 0.2.1+ 中添加本插件商店作为官方索引源？',
        answer: `打开 DeepSeek Harness 设置页 → Plugins → Discover → Index sources，添加本注册表的 Format-1 索引地址 ${indexUrl}，即可在客户端界面内直接搜索并一键安装。`,
      },
      {
        question: '从 npm 安装和从 GitHub 安装有什么区别？遇到 allowBuilds 怎么办？',
        answer:
          'npm 安装的是已构建产物，速度最快且免本地编译，优先推荐。从 GitHub 源码安装时若触发 pnpm 构建安全拦截（ERR_PNPM_IGNORED_BUILDS），按终端提示把包名加入对应 profile 的 pnpm-workspace.yaml 的 allowBuilds 列表后重新执行安装即可。',
      },
      {
        question: '这里收录的 15,000+ DSH 插件多久更新一次？如何提交新插件或请求翻译？',
        answer:
          '自动化工作流每日定时扫描 npm 官方库与 GitHub 上的新 dsh.bundle 插件并同步 Stars 与周下载量，同时批量生成 5 段式 AI 项目精评与双语 README；你也可以在提交页或插件详情页一键发起 GitHub Issue 自动收录与翻译。',
      },
    ];
  }
  if (locale === 'ja') {
    return [
      {
        question: 'DeepSeek Harness (DSH) プラグインのインストール方法は？',
        answer:
          'ターミナルで `dsh plugin --profile web add <npmパッケージ名>` を実行します（例：`dsh plugin --profile web add dshmarket`）。GitHub リポジトリから導入する場合は `dsh plugin --profile web add github:owner/repo` を使用し、完了後に dsh web を再起動してください。',
      },
      {
        question: 'DSH 0.2.1+ にこのレジストリをインデックスソースとして追加するには？',
        answer: `DSH 設定 → Plugins → Discover → Index sources に ${indexUrl} を登録すると、UI から直接プラグインを検索・インストールできます。`,
      },
      {
        question: 'npm インストールと GitHub ソースインストールの違いは？',
        answer:
          'npm パッケージはビルド済みで高速かつ安定しているため推奨されます。GitHub から導入する際に pnpm の allowBuilds 警告が出た場合は、表示されたパッケージ名をプロファイルの pnpm-workspace.yaml に追記して再実行してください。',
      },
    ];
  }
  return [
    {
      question: 'How do I install a DeepSeek Harness (DSH) plugin?',
      answer:
        'Run `dsh plugin --profile web add <npm-package>` in your terminal for prebuilt npm bundles (for example, `dsh plugin --profile web add dshmarket`). For GitHub-only plugins, run `dsh plugin --profile web add github:owner/repo` and restart dsh web.',
    },
    {
      question: 'How do I add this DSH Plugin Store as an Index Source in DSH 0.2.1+?',
      answer: `Open DeepSeek Harness Settings → Plugins → Discover → Index sources and add ${indexUrl} (Format-1 catalog JSON) to browse and install verified plugins directly inside the UI.`,
    },
    {
      question: 'What is the difference between npm install and GitHub install (allowBuilds)?',
      answer:
        'npm packages ship prebuilt bundles and install immediately without local compilation. Installing straight from GitHub source may trigger pnpm build-script protection (ERR_PNPM_IGNORED_BUILDS) — add the printed package name to allowBuilds in your profile pnpm-workspace.yaml and re-run.',
    },
    {
      question: 'How often are new GitHub and npm DSH plugins indexed?',
      answer:
        'Automated GitHub Actions workflows scan npm and GitHub daily for new dsh.bundle plugins, refresh Stars and weekly downloads, and generate bilingual AI editorial guides. You can also submit any plugin or request README translation directly via GitHub Issues.',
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
}): Record<string, unknown> {
  const { locale, urls, topPlugins } = params;
  const dict = getDictionary(locale);
  const homeUrl = urls.absoluteLocalizedUrl(locale, '/');
  const searchUrl = `${urls.absoluteLocalizedUrl(locale, '/search/')}?q={search_term_string}`;
  const faqs = getHomeFaqs(locale, urls);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${urls.siteUrl}/#website`,
        url: homeUrl,
        name: dict.siteName,
        alternateName: ['DeepSeek Harness Plugin Store', 'DSH Plugin Registry', 'DSH 插件商店'],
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
