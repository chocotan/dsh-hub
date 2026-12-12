import type { Category, PluginSummary, UiLocale } from '@dsh/core';
import type { PluginDetail } from '@dsh/db';
import { getDictionary, localizedPath } from './i18n.js';

export interface FaqEntry {
  question: string;
  answer: string;
}

export function getHomeFaqs(locale: UiLocale, siteOrigin: string): FaqEntry[] {
  const indexUrl = `${siteOrigin.replace(/\/+$/, '')}/index.json`;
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
        question: '这里收录的 15,000+ DSH 插件多久更新一次？',
        answer:
          '后台管道每 6 小时自动扫描 npm 官方库与 GitHub 上的新 dsh.bundle 插件并双向关联 Stars 与周下载量，每 15 分钟增量刷新版本与活跃度；你也可以在提交页手动提交任意仓库或 npm 包立即入库。',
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
        'Our automated Cloudflare pipeline scans npm and GitHub every 6 hours for new dsh.bundle plugins, cross-links repositories with npm weekly downloads, and refreshes releases every 15 minutes. You can also submit any plugin directly on the Submit page.',
    },
  ];
}

export function buildHomeJsonLd(params: {
  locale: UiLocale;
  siteOrigin: string;
  totalActive: number;
  topPlugins: readonly PluginSummary[];
}): Record<string, unknown> {
  const origin = params.siteOrigin.replace(/\/+$/, '');
  const dict = getDictionary(params.locale);
  const homeUrl = `${origin}${localizedPath(params.locale, '/')}`;
  const searchUrl = `${origin}${localizedPath(params.locale, '/search')}?q={search_term_string}`;
  const faqs = getHomeFaqs(params.locale, origin);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: homeUrl,
        name: dict.siteName,
        alternateName: ['DeepSeek Harness Plugin Store', 'DSH Plugin Registry', 'DSH 插件商店'],
        description: dict.heroSubtitle,
        inLanguage: params.locale === 'zh' ? 'zh-CN' : params.locale,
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
          params.locale === 'zh'
            ? '热门 DeepSeek Harness (DSH) 插件排行榜'
            : params.locale === 'ja'
              ? '人気 DeepSeek Harness (DSH) プラグイン一覧'
              : 'Top DeepSeek Harness (DSH) Plugins',
        numberOfItems: Math.min(params.topPlugins.length, 20),
        itemListElement: params.topPlugins.slice(0, 20).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: p.display_name,
          url: `${origin}${localizedPath(params.locale, `/plugins/${p.slug}`)}`,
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

export function buildPluginDetailJsonLd(
  detail: PluginDetail,
  canonicalUrl: string,
  locale: UiLocale,
  siteOrigin: string,
): Record<string, unknown> {
  const origin = siteOrigin.replace(/\/+$/, '');
  const dict = getDictionary(locale);
  const { plugin, selectedVersion, insights, sources } = detail;
  const category = (insights?.category ?? 'other') as Category;
  const catLabel = dict.categoryLabels[category] ?? category;
  const npmSource = sources.find((s) => s.sourceType === 'npm');

  const localizedDesc =
    locale === 'zh'
      ? insights?.tldrZh ?? insights?.tldrEn ?? plugin.description ?? `${plugin.displayName} DeepSeek Harness 插件`
      : locale === 'ja'
        ? insights?.tldrJa ?? insights?.tldrEn ?? plugin.description ?? `${plugin.displayName} DeepSeek Harness プラグイン`
        : insights?.tldrEn ?? plugin.description ?? `${plugin.displayName} plugin for DeepSeek Harness`;

  const keywords = [
    plugin.displayName,
    'DeepSeek Harness',
    'DSH plugin',
    'dsh.bundle',
    catLabel,
    ...(npmSource?.externalId ? [npmSource.externalId] : []),
    ...(insights?.tags ?? []),
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['SoftwareApplication', 'SoftwareSourceCode'],
        name: plugin.displayName,
        alternateName: npmSource?.externalId ?? plugin.slug,
        identifier: plugin.id,
        url: canonicalUrl,
        applicationCategory: 'DeveloperApplication',
        applicationSubCategory: catLabel,
        operatingSystem: 'Linux, macOS, Windows',
        ...(plugin.repoUrl ? { codeRepository: plugin.repoUrl } : {}),
        ...(npmSource?.externalUrl ? { downloadUrl: npmSource.externalUrl } : {}),
        description: localizedDesc,
        inLanguage: locale === 'zh' ? 'zh-CN' : locale,
        ...(selectedVersion?.version ? { softwareVersion: selectedVersion.version, version: selectedVersion.version } : {}),
        ...(plugin.license ? { license: plugin.license } : {}),
        ...(selectedVersion?.runtime && selectedVersion.runtime !== 'unknown'
          ? { runtimePlatform: selectedVersion.runtime }
          : {}),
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
        dateModified: new Date(plugin.updatedAt * 1000).toISOString(),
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
            item: `${origin}${localizedPath(locale, '/')}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: catLabel,
            item: `${origin}${localizedPath(locale, `/categories/${category}`)}`,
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

/** Backwards-compatible alias used by unit tests */
export function buildSoftwareSourceCodeJsonLd(
  detail: PluginDetail,
  canonicalUrl: string,
): Record<string, unknown> {
  const { plugin, selectedVersion, insights } = detail;
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: plugin.displayName,
    identifier: plugin.id,
    url: canonicalUrl,
    ...(plugin.repoUrl ? { codeRepository: plugin.repoUrl } : {}),
    description: insights?.tldrEn ?? plugin.description ?? `${plugin.displayName} plugin for DeepSeek Harness`,
    ...(selectedVersion?.version ? { version: selectedVersion.version } : {}),
    ...(plugin.license ? { license: plugin.license } : {}),
    ...(selectedVersion?.runtime && selectedVersion.runtime !== 'unknown'
      ? { runtimePlatform: selectedVersion.runtime }
      : {}),
    ...(insights?.tags.length ? { keywords: insights.tags.join(', ') } : {}),
    dateModified: new Date(plugin.updatedAt * 1000).toISOString(),
  };
}

export function buildCategoryJsonLd(params: {
  locale: UiLocale;
  category: Category;
  label: string;
  description: string;
  total: number;
  items: readonly PluginSummary[];
  siteOrigin: string;
}): Record<string, unknown> {
  const origin = params.siteOrigin.replace(/\/+$/, '');
  const dict = getDictionary(params.locale);
  const catUrl = `${origin}${localizedPath(params.locale, `/categories/${params.category}`)}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: params.label,
        description: params.description,
        url: catUrl,
        inLanguage: params.locale === 'zh' ? 'zh-CN' : params.locale,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: params.total,
          itemListElement: params.items.slice(0, 20).map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: p.display_name,
            url: `${origin}${localizedPath(params.locale, `/plugins/${p.slug}`)}`,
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
            item: `${origin}${localizedPath(params.locale, '/')}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: params.label,
            item: catUrl,
          },
        ],
      },
    ],
  };
}

export function buildTagJsonLd(params: {
  locale: UiLocale;
  tag: string;
  items: readonly PluginSummary[];
  siteOrigin: string;
}): Record<string, unknown> {
  const origin = params.siteOrigin.replace(/\/+$/, '');
  const dict = getDictionary(params.locale);
  const tagUrl = `${origin}${localizedPath(params.locale, `/tags/${encodeURIComponent(params.tag)}`)}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `#${params.tag}`,
        url: tagUrl,
        inLanguage: params.locale === 'zh' ? 'zh-CN' : params.locale,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: params.items.length,
          itemListElement: params.items.slice(0, 20).map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: p.display_name,
            url: `${origin}${localizedPath(params.locale, `/plugins/${p.slug}`)}`,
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
            item: `${origin}${localizedPath(params.locale, '/')}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: `#${params.tag}`,
            item: tagUrl,
          },
        ],
      },
    ],
  };
}

export function buildOgImageUrl(
  siteOrigin: string,
  params: { locale?: UiLocale; title?: string; subtitle?: string; badge?: string } = {},
): string {
  const origin = siteOrigin.replace(/\/+$/, '');
  return params.locale === 'zh' ? `${origin}/og-zh.png` : `${origin}/og-en.png`;
}
