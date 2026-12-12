import {
  AdminBlockRequestSchema,
  AdminReenrichRequestSchema,
  buildSearchKey,
  CATEGORIES,
  DSH_PRIMARY_CATEGORIES,
  escapeXml,
  IngestRequestSchema,
  parseSubmissionTarget,
  PRIORITY,
  renderVersionBadgeSvg,
  SearchQuerySchema,
  SubmitRequestSchema,
  type Category,
  type EnrichQueueMessage,
  type SyncQueueMessage,
  type UiLocale,
} from '@dsh/core';
import {
  countActivePlugins,
  getPluginDetailBySlug,
  ingestPluginSnapshot,
  listCatalogPlugins,
  listRecentFeedEntries,
  listSitemapEntries,
  searchPlugins,
} from '@dsh/db';
import { CACHE_HEADERS } from './cache.js';
import { buildHreflangLinks, localizedPath } from './i18n.js';
import { ensurePluginReadmes } from './readme-fallback.js';

export interface WebApiDeps {
  d1: D1Database;
  kv?: Pick<KVNamespace, 'get' | 'put'>;
  syncQueue?: { send(msg: SyncQueueMessage): Promise<unknown> };
  enrichQueue?: { send(msg: EnrichQueueMessage): Promise<unknown> };
  turnstileSecretKey?: string;
  adminToken?: string;
  siteOrigin?: string;
  fetchFn?: typeof fetch;
}

function json(data: unknown, status = 200, cachePolicy: keyof typeof CACHE_HEADERS = 'NO_STORE', extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_HEADERS[cachePolicy],
      ...extraHeaders,
    },
  });
}

const PUBLIC_CORS = { 'Access-Control-Allow-Origin': '*' };

export async function handleCatalogApi(request: Request, d1: D1Database): Promise<Response> {
  const url = new URL(request.url);
  const rawCategory = url.searchParams.get('category') || undefined;
  const category =
    rawCategory && (CATEGORIES as readonly string[]).includes(rawCategory)
      ? (rawCategory as Category)
      : undefined;
  if (rawCategory && !category) {
    return json({ error: 'Invalid category parameter' }, 400, 'NO_STORE');
  }
  const rawSort = url.searchParams.get('sort') || 'popular';
  const sort =
    rawSort === 'downloads' || rawSort === 'new' || rawSort === 'name' ? rawSort : 'popular';
  const npmOnly = url.searchParams.get('npm') === '1' || url.searchParams.get('npm') === 'true';
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') ?? '50', 10) || 50));
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100) || undefined;

  const result = await listCatalogPlugins(d1, { q, category, npmOnly, sort, page, limit });
  return json(result, 200, 'API_READ', PUBLIC_CORS);
}

export async function handleSearchApi(request: Request, d1: D1Database): Promise<Response> {
  const url = new URL(request.url);
  const parsed = SearchQuerySchema.safeParse({
    q: url.searchParams.get('q') ?? '',
    category: url.searchParams.get('category') || undefined,
    runtime: url.searchParams.get('runtime') || undefined,
    page: url.searchParams.get('page') || 1,
    limit: url.searchParams.get('limit') || 20,
  });

  if (!parsed.success) {
    return json({ error: 'Invalid search parameters', details: parsed.error.flatten() }, 400, 'NO_STORE');
  }

  const result = await searchPlugins(d1, parsed.data);
  return json(result, 200, 'API_READ', PUBLIC_CORS);
}

export async function handlePluginJsonApi(
  slug: string,
  d1: D1Database,
  fetchFn?: typeof fetch,
): Promise<Response> {
  const rawDetail = await getPluginDetailBySlug(d1, slug);
  if (!rawDetail) {
    return json({ error: 'Plugin not found' }, 404, 'NO_STORE');
  }
  const detail = await ensurePluginReadmes(d1, rawDetail, fetchFn);
  return json(
    {
      plugin: detail.plugin,
      sources: detail.sources,
      latest_version: detail.selectedVersion,
      versions: detail.versions,
      insights: detail.insights,
      readmes: {
        en: detail.readmes.en?.contentMd ?? null,
        'zh-CN': detail.readmes['zh-CN']?.contentMd ?? null,
        ja: detail.readmes.ja?.contentMd ?? null,
      },
    },
    200,
    'API_READ',
    PUBLIC_CORS,
  );
}

export async function handleBadgeSvg(rawSlugParam: string, d1: D1Database): Promise<Response> {
  const slug = rawSlugParam.replace(/\.svg$/i, '').replace(/^\/+|\/+$/g, '');
  const detail = await getPluginDetailBySlug(d1, slug);
  const version = detail?.plugin.latestVersion ?? (detail ? 'unreleased' : 'not found');
  const color = detail
    ? detail.plugin.latestVersion
      ? '#2563eb'
      : '#64748b'
    : '#94a3b8';

  const svg = renderVersionBadgeSvg({
    label: 'dsh-plugin',
    version,
    color,
  });

  return new Response(svg, {
    status: detail ? 200 : 404,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': detail ? CACHE_HEADERS.BADGE : CACHE_HEADERS.NO_STORE,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function verifyTurnstile(
  token: string,
  secret: string,
  remoteIp: string | null,
  fetchFn: typeof fetch,
): Promise<boolean> {
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (remoteIp) form.set('remoteip', remoteIp);

  const res = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form,
  });
  if (!res.ok) return false;
  const body = (await res.json()) as { success?: boolean };
  return body.success === true;
}

export async function handleSubmitApi(
  request: Request,
  deps: WebApiDeps,
  now = Math.floor(Date.now() / 1000),
): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'Invalid JSON payload' }, 400);
  }

  const parsed = SubmitRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return json({ error: 'Invalid submission request', details: parsed.error.flatten() }, 400);
  }

  const ip =
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';

  // Server-side Turnstile verification (required whenever secret is configured)
  if (deps.turnstileSecretKey) {
    const valid = await verifyTurnstile(
      parsed.data.turnstile_token,
      deps.turnstileSecretKey,
      ip === 'unknown' ? null : ip,
      deps.fetchFn ?? fetch,
    );
    if (!valid) {
      return json({ error: 'Turnstile verification failed' }, 403);
    }
  }

  const target = parseSubmissionTarget(parsed.data.target, parsed.data.source_hint);
  if (!target) {
    return json(
      { error: 'Unsupported target format. Provide a GitHub URL, npm package, or PyPI URL.' },
      400,
    );
  }

  // IP rate limit (max 10 submissions / 10 min) & per-target 10-min dedup cooldown via KV
  if (deps.kv) {
    const ipKey = `rl:submit:ip:${ip}`;
    const currentCount = Number.parseInt((await deps.kv.get(ipKey)) ?? '0', 10);
    if (currentCount >= 10) {
      return json({ error: 'Too many submissions from this IP. Please try later.' }, 429, 'NO_STORE', {
        'Retry-After': '600',
      });
    }

    const dedupKey = `rl:submit:target:${target.pluginId}`;
    const already = await deps.kv.get(dedupKey);
    if (already) {
      return json(
        { status: 'already_queued', plugin_id: target.pluginId, slug: target.slug },
        200,
      );
    }

    await deps.kv.put(ipKey, String(currentCount + 1), { expirationTtl: 600 });
    await deps.kv.put(dedupKey, String(now), { expirationTtl: 600 });
  }

  const displayName =
    target.subpath?.split('/').pop() ??
    target.repo ??
    target.externalId;

  const searchKey = buildSearchKey({
    displayName,
    slug: target.slug,
    owner: target.owner,
    repo: target.repo,
    externalIds: [target.externalId],
  });

  // Upsert placeholder plugin row with priority = 100
  await deps.d1.batch([
    deps.d1
      .prepare(
        `INSERT INTO plugins (
          id, slug, display_name, search_key, owner, repo, subpath, repo_url,
          priority, next_check_at, sync_locked_until, ai_status, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', 'active', ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          priority = MAX(plugins.priority, excluded.priority),
          next_check_at = MIN(plugins.next_check_at, excluded.next_check_at),
          updated_at = excluded.updated_at`,
      )
      .bind(
        target.pluginId,
        target.slug,
        displayName,
        searchKey,
        target.owner ?? null,
        target.repo ?? null,
        target.subpath ?? '',
        target.sourceType === 'github' ? target.externalUrl : null,
        PRIORITY.USER_SUBMIT,
        now,
        now,
        now,
      ),
    deps.d1
      .prepare(
        `INSERT INTO plugin_sources (plugin_id, source_type, external_id, external_url)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(source_type, external_id) DO NOTHING`,
      )
      .bind(target.pluginId, target.sourceType, target.externalId, target.externalUrl),
  ]);

  if (deps.syncQueue) {
    await deps.syncQueue.send({
      pluginId: target.pluginId,
      sourceType: target.sourceType,
      externalId: target.externalId,
      subpath: target.subpath,
      priority: PRIORITY.USER_SUBMIT,
      force: true,
      enqueuedAt: now,
    });
  }

  return json(
    { status: 'queued', plugin_id: target.pluginId, slug: target.slug },
    202,
  );
}

function isAdminAuthorized(request: Request, adminToken?: string): boolean {
  if (!adminToken) return false;
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return false;
  return auth.slice('Bearer '.length).trim() === adminToken;
}

export async function handleWebInternalApi(
  request: Request,
  deps: WebApiDeps,
  now = Math.floor(Date.now() / 1000),
): Promise<Response> {
  if (!isAdminAuthorized(request, deps.adminToken)) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const url = new URL(request.url);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  if (url.pathname === '/api/internal/ingest') {
    const parsed = IngestRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }
    const res = await ingestPluginSnapshot(deps.d1, parsed.data, now);
    if (!res.ok) {
      return json(
        { error: res.error },
        res.status,
        'NO_STORE',
        res.retryAfterSec ? { 'Retry-After': String(res.retryAfterSec) } : undefined,
      );
    }
    return json({ status: 'ingested', plugin_id: res.pluginId, slug: res.slug, updated_at: res.updatedAt }, 200);
  }

  if (url.pathname === '/api/internal/admin/block') {
    const parsed = AdminBlockRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }
    const res = await deps.d1
      .prepare(`UPDATE plugins SET status = 'blocked', last_error = ?, updated_at = ? WHERE id = ?`)
      .bind(parsed.data.reason ?? 'Blocked by admin', now, parsed.data.plugin_id)
      .run();
    if ((res.meta?.changes ?? 0) === 0) return json({ error: 'Plugin not found' }, 404);
    return json({ status: 'blocked', plugin_id: parsed.data.plugin_id }, 200);
  }

  if (url.pathname === '/api/internal/admin/reenrich') {
    const parsed = AdminReenrichRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }
    const row = await deps.d1
      .prepare(`SELECT id, last_commit_sha FROM plugins WHERE id = ?`)
      .bind(parsed.data.plugin_id)
      .first<{ id: string; last_commit_sha: string | null }>();
    if (!row) return json({ error: 'Plugin not found' }, 404);

    await deps.d1
      .prepare(`UPDATE plugins SET ai_runs_24h = 0, ai_status = 'pending', priority = ?, updated_at = ? WHERE id = ?`)
      .bind(PRIORITY.USER_SUBMIT, now, row.id)
      .run();

    if (deps.enrichQueue) {
      await deps.enrichQueue.send({
        pluginId: row.id,
        commitSha: row.last_commit_sha,
        priority: PRIORITY.USER_SUBMIT,
        force: parsed.data.force,
        enqueuedAt: now,
      });
    }
    return json({ status: 'reenrich_queued', plugin_id: row.id }, 202);
  }

  return json({ error: 'Not Found' }, 404);
}

const SITEMAP_PAGE_SIZE = 5000;

export async function handleSitemapXml(
  request: Request,
  d1: D1Database,
  siteOrigin: string,
): Promise<Response> {
  const origin = siteOrigin.replace(/\/+$/, '');
  const url = new URL(request.url);
  const pageParam = url.searchParams.get('page');
  const total = await countActivePlugins(d1);

  if (!pageParam && total > SITEMAP_PAGE_SIZE) {
    const pages = Math.ceil(total / SITEMAP_PAGE_SIZE);
    const entries = Array.from({ length: pages }, (_, i) =>
      `  <sitemap><loc>${origin}/sitemap.xml?page=${i + 1}</loc></sitemap>`,
    ).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>`;
    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': CACHE_HEADERS.SITEMAP,
      },
    });
  }

  const page = Math.max(1, Number.parseInt(pageParam ?? '1', 10) || 1);
  const entries = await listSitemapEntries(d1, SITEMAP_PAGE_SIZE, (page - 1) * SITEMAP_PAGE_SIZE);
  const todayIso = new Date().toISOString().slice(0, 10);

  const staticPaths =
    page === 1
      ? [
          { path: '/', priority: '1.0', changefreq: 'hourly' },
          { path: '/submit', priority: '0.6', changefreq: 'weekly' },
          ...DSH_PRIMARY_CATEGORIES.map((c) => ({
            path: `/categories/${c}`,
            priority: '0.85',
            changefreq: 'daily',
          })),
        ]
      : [];
  const urlsXml: string[] = [];

  for (const sp of staticPaths) {
    const alts = buildHreflangLinks(origin, sp.path)
      .map((h) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(h.hreflang)}" href="${escapeXml(h.href)}"/>`)
      .join('\n');
    // Emit explicit <loc> for both EN and ZH landing pages (better Baidu/Bing/Google discovery)
    for (const locLang of ['en', 'zh'] as const) {
      const loc = escapeXml(`${origin}${localizedPath(locLang, sp.path)}`);
      urlsXml.push(
        `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>${sp.changefreq}</changefreq>\n    <priority>${sp.priority}</priority>\n${alts}\n  </url>`,
      );
    }
  }

  for (const entry of entries) {
    const relPath = `/plugins/${entry.slug}`;
    const lastmod = new Date(entry.updatedAt * 1000).toISOString().slice(0, 10);
    const alts = buildHreflangLinks(origin, relPath)
      .map((h) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(h.hreflang)}" href="${escapeXml(h.href)}"/>`)
      .join('\n');
    const loc = escapeXml(`${origin}${relPath}`);
    urlsXml.push(
      `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n${alts}\n  </url>`,
    );
  }

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
    ...urlsXml,
    `</urlset>`,
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.SITEMAP,
    },
  });
}

export function handleRobotsTxt(siteOrigin: string): Response {
  const origin = siteOrigin.replace(/\/+$/, '');
  const text = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /search?',
    'Disallow: /zh/search?',
    'Disallow: /ja/search?',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(text, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.SITEMAP,
    },
  });
}

/**
 * Outputs a DeepSeek Harness 0.2.1+ compatible format-1 plugin market index (`GET /index.json`),
 * allowing users to add this registry directly under DSH Settings -> Plugins -> Discover -> Index sources.
 */
export async function handleDshMarketIndexJson(
  d1: D1Database,
  siteOrigin: string,
): Promise<Response> {
  const origin = siteOrigin.replace(/\/+$/, '');
  const rows = await d1
    .prepare(
      `SELECT
        p.id, p.slug, p.display_name, p.repo_url, p.description, p.latest_version, p.latest_published_at,
        i.category, i.tldr_en, i.tldr_zh, i.tags_json,
        (SELECT ps.external_id FROM plugin_sources ps WHERE ps.plugin_id = p.id AND ps.source_type = 'npm' LIMIT 1) AS npm_name,
        (SELECT pv.harness_compat FROM plugin_versions pv WHERE pv.plugin_id = p.id ORDER BY pv.semver_num DESC, pv.published_at DESC LIMIT 1) AS harness_compat
       FROM plugins p
       LEFT JOIN plugin_insights i ON i.plugin_id = p.id
       WHERE p.status = 'active'
       ORDER BY p.stars DESC, p.weekly_downloads DESC
       LIMIT 1000`,
    )
    .all<{
      id: string;
      slug: string;
      display_name: string;
      repo_url: string | null;
      description: string | null;
      latest_version: string | null;
      latest_published_at: number | null;
      category: string | null;
      tldr_en: string | null;
      tldr_zh: string | null;
      tags_json: string | null;
      npm_name: string | null;
      harness_compat: string | null;
    }>();

  const catalog = {
    format: 1,
    title: {
      en: 'DSH Plugin Registry',
      zh: 'DSH 插件注册表',
    },
    description: {
      en: 'Community DeepSeek Harness (dsh) plugins discovered from npm and GitHub.',
      zh: '聚合 npm 官方库与 GitHub 的 DeepSeek Harness (dsh) 插件注册表。',
    },
    metadata: {
      categories: {
        agi: { title: { en: 'AGI Architecture', zh: 'AGI 架构探索' } },
        ui: { title: { en: 'UI Enhancements', zh: 'UI 增强' } },
        usage: { title: { en: 'Usage & Billing', zh: '用量与计费' } },
        theme: { title: { en: 'Themes & Appearance', zh: '主题与外观' } },
        model: { title: { en: 'Models & Providers', zh: '模型与账号接入' } },
        identity: { title: { en: 'Identity & Communication', zh: '身份与通信' } },
        session: { title: { en: 'Sessions & Messages', zh: '会话与消息' } },
        memory: { title: { en: 'Memory', zh: '记忆' } },
        tools: { title: { en: 'Tools & Capabilities', zh: '工具与能力' } },
        wsl: { title: { en: 'WSL & Windows Interop', zh: 'WSL 与 Windows 互操作' } },
        browser: { title: { en: 'Browser & Web', zh: '浏览器与网页' } },
        vision: { title: { en: 'Vision & Multimodal', zh: '视觉与多模态' } },
        voice: { title: { en: 'Voice & Audio', zh: '语音与音频' } },
        docs: { title: { en: 'Docs & Rendering', zh: '文档与渲染' } },
        skill: { title: { en: 'Skills', zh: '技能包' } },
        workflow: { title: { en: 'Workflow & Automation', zh: '工作流与自动化' } },
        git: { title: { en: 'Git & Code Review', zh: 'Git 与代码评审' } },
        notify: { title: { en: 'Notifications & Integrations', zh: '通知与集成' } },
        dev: { title: { en: 'Development & Runtime', zh: '开发与运行时' } },
        security: { title: { en: 'Security & Permissions', zh: '安全与权限' } },
        remote: { title: { en: 'Remote & Mobile', zh: '远程与移动端' } },
        market: { title: { en: 'Plugin Markets & Managers', zh: '插件市场与管理' } },
        fun: { title: { en: 'Just for Fun', zh: '娱乐' } },
        other: { title: { en: 'Other', zh: '其他' } },
      },
      labels: {},
      sortKeys: {},
    },
    plugins: (rows.results ?? [])
      .filter((r) => Boolean(r.npm_name && r.latest_version))
      .map((r) => {
        let keywords: string[] = [];
        try {
          keywords = r.tags_json ? (JSON.parse(r.tags_json) as string[]) : [];
        } catch {}
        return {
          name: r.npm_name!,
          title: r.display_name,
          description: {
            en: r.tldr_en ?? r.description ?? '',
            zh: r.tldr_zh ?? r.description ?? '',
          },
          homepage: `${origin}/plugins/${r.slug}`,
          ...(r.repo_url ? { repository: { url: r.repo_url } } : {}),
          metadata: {
            category: r.category ?? 'other',
            keywords,
            labels: [],
            sortKeys: {},
          },
          versions: [
            {
              version: r.latest_version!,
              publishTimestamp: r.latest_published_at ?? Math.floor(Date.now() / 1000),
              source: { type: 'npm' },
              engines: r.harness_compat ? { dsh: r.harness_compat } : {},
            },
          ],
        };
      }),
  };

  return json(catalog, 200, 'LISTING', PUBLIC_CORS);
}

/**
 * Outputs RSS 2.0 feed of recently indexed DSH plugins (`/feed.xml`, `/zh/feed.xml`, `/ja/feed.xml`).
 */
export async function handleRssFeedXml(
  d1: D1Database,
  siteOrigin: string,
  locale: UiLocale = 'en',
): Promise<Response> {
  const origin = siteOrigin.replace(/\/+$/, '');
  const items = await listRecentFeedEntries(d1, 50);
  const channelLink = `${origin}${localizedPath(locale, '/')}`;
  const channelTitle =
    locale === 'zh'
      ? 'DSH 插件注册表 — 最新收录'
      : locale === 'ja'
        ? 'DSH プラグイン登録簿 — 新着'
        : 'DSH Plugin Registry — New Plugins';

  const itemsXml = items
    .map((p) => {
      const link = `${origin}${localizedPath(locale, `/plugins/${p.slug}`)}`;
      const desc =
        locale === 'zh'
          ? p.tldr_zh ?? p.tldr_en ?? p.description ?? ''
          : locale === 'ja'
            ? p.tldr_ja ?? p.tldr_en ?? p.description ?? ''
            : p.tldr_en ?? p.description ?? '';
      const pubDate = new Date((p.latest_published_at ?? p.created_at) * 1000).toUTCString();
      return [
        '    <item>',
        `      <title>${escapeXml(p.display_name)}${p.latest_version ? ` v${escapeXml(p.latest_version)}` : ''}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${escapeXml(desc)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${escapeXml(channelTitle)}</title>`,
    `    <link>${escapeXml(channelLink)}</link>`,
    `    <description>${escapeXml(channelTitle)}</description>`,
    `    <language>${locale === 'zh' ? 'zh-CN' : locale}</language>`,
    itemsXml,
    '  </channel>',
    '</rss>',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.SITEMAP,
    },
  });
}
