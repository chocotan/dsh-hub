import {
  PRIORITY,
  sha256Hex,
  validateOverviewQuality,
  type EnrichQueueMessage,
  type ReadmeLang,
} from '@dsh/core';
import { savePluginReadme, type PluginDetail } from '@dsh/db';

const FETCH_TIMEOUT_MS = 4500;
const MAX_README_CHARS = 180_000;
const NATIVE_PROBE_TTL_MS = 3_600_000; // 1 hour in-memory negative cache (0 KV writes)
const MAX_PROBE_ENTRIES = 1000;
const probedReadmesMem = new Map<string, number>();

function detectReadmeLang(md: string): ReadmeLang {
  const sample = md.slice(0, 2500);
  const cjk = (sample.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const kana = (sample.match(/[\u3040-\u30ff]/g) ?? []).length;
  if (kana >= 15) return 'ja';
  if (cjk >= 40 && cjk / Math.max(1, sample.length) > 0.12) return 'zh-CN';
  return 'en';
}

async function fetchTextSafe(url: string, fetchFn: typeof fetch): Promise<string | null> {
  try {
    const res = await fetchFn(url, {
      headers: { 'User-Agent': 'dsh-plugin-store/1.0' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim() || text.trimStart().startsWith('<!DOCTYPE html')) return null;
    return text.slice(0, MAX_README_CHARS);
  } catch {
    return null;
  }
}

async function fetchFirstAvailable(
  urls: readonly string[],
  fetchFn: typeof fetch,
): Promise<string | null> {
  for (const url of urls) {
    const text = await fetchTextSafe(url, fetchFn);
    if (text) return text;
  }
  return null;
}

function encodeNpmName(pkg: string): string {
  const lower = pkg.trim().toLowerCase();
  return lower.startsWith('@')
    ? `@${encodeURIComponent(lower.slice(1))}`
    : encodeURIComponent(lower);
}

export interface EnsureReadmesOptions {
  kv?: KVNamespace;
  fetchFn?: typeof fetch;
}

/**
 * Lazy-hydrates missing native READMEs on first visit from GitHub raw (`README.md`,
 * `README.zh-CN.md`, `README.zh.md`, `README.en.md`, `README_EN.md`, `README-en.md`)
 * or npm packument, and persists them into D1 `plugin_readmes` so subsequent requests
 * are served instantaneously from D1.
 */
export async function ensurePluginReadmes(
  d1: D1Database,
  detail: PluginDetail,
  options: EnsureReadmesOptions | typeof fetch = {},
): Promise<PluginDetail> {
  const opts: EnsureReadmesOptions =
    typeof options === 'function' ? { fetchFn: options } : options;
  const fetchFn = opts.fetchFn ?? globalThis.fetch;

  const hasEn = Boolean(detail.readmes.en?.contentMd);
  const hasZh = Boolean(detail.readmes['zh-CN']?.contentMd);
  const hasAny = hasEn || hasZh || Boolean(detail.readmes.ja?.contentMd);

  // Already have both primary bilingual READMEs cached
  if (hasEn && hasZh) return detail;

  const { plugin, sources } = detail;
  const nowMs = Date.now();

  // If we already have at least one README and already probed native counterparts in this isolate, skip network
  if (hasAny) {
    const exp = probedReadmesMem.get(plugin.id);
    if (exp && exp > nowMs) return detail;
  }

  const fetched: Partial<Record<ReadmeLang, string>> = {};

  if (plugin.owner && plugin.repo) {
    const base = `https://raw.githubusercontent.com/${encodeURIComponent(plugin.owner)}/${encodeURIComponent(plugin.repo)}/HEAD`;
    const sub = plugin.subpath ? `${plugin.subpath.replace(/^\/+|\/+$/g, '')}/` : '';

    const primaryCandidates = sub
      ? [`${base}/${sub}README.md`, `${base}/${sub}readme.md`, `${base}/README.md`, `${base}/readme.md`]
      : [`${base}/README.md`, `${base}/readme.md`];

    const zhCandidates = sub
      ? [
          `${base}/${sub}README.zh-CN.md`,
          `${base}/${sub}README.zh.md`,
          `${base}/${sub}README_zh.md`,
          `${base}/${sub}README_ZH.md`,
          `${base}/README.zh-CN.md`,
          `${base}/README.zh.md`,
        ]
      : [
          `${base}/README.zh-CN.md`,
          `${base}/README.zh.md`,
          `${base}/README_zh.md`,
          `${base}/README_ZH.md`,
          `${base}/README-zh.md`,
        ];

    const enCandidates = sub
      ? [
          `${base}/${sub}README.en.md`,
          `${base}/${sub}README_EN.md`,
          `${base}/${sub}README-en.md`,
          `${base}/${sub}README.en-US.md`,
          `${base}/README.en.md`,
          `${base}/README_EN.md`,
        ]
      : [
          `${base}/README.en.md`,
          `${base}/README_EN.md`,
          `${base}/README-en.md`,
          `${base}/README.en-US.md`,
          `${base}/readme.en.md`,
        ];

    const [primaryMd, zhMd, enMd] = await Promise.all([
      hasAny ? Promise.resolve(null) : fetchFirstAvailable(primaryCandidates, fetchFn),
      hasZh ? Promise.resolve(null) : fetchFirstAvailable(zhCandidates, fetchFn),
      hasEn ? Promise.resolve(null) : fetchFirstAvailable(enCandidates, fetchFn),
    ]);

    if (primaryMd) {
      const lang = detectReadmeLang(primaryMd);
      if (!detail.readmes[lang]?.contentMd) {
        fetched[lang] = primaryMd;
      }
    }
    if (zhMd && !hasZh && !fetched['zh-CN']) {
      fetched['zh-CN'] = zhMd;
    }
    if (enMd && !hasEn && !fetched.en) {
      fetched.en = enMd;
    }
  }

  // Fallback to npm packument `readme` when GitHub raw had nothing at all
  if (!hasAny && Object.keys(fetched).length === 0) {
    const npmSrc = sources.find((s) => s.sourceType === 'npm');
    if (npmSrc?.externalId) {
      try {
        const res = await fetchFn(
          `https://registry.npmjs.org/${encodeNpmName(npmSrc.externalId)}`,
          {
            headers: { Accept: 'application/json', 'User-Agent': 'dsh-plugin-store/1.0' },
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          },
        );
        if (res.ok) {
          const pack = (await res.json()) as { readme?: unknown };
          if (typeof pack.readme === 'string' && pack.readme.trim().length > 20) {
            const md = pack.readme.slice(0, MAX_README_CHARS);
            fetched[detectReadmeLang(md)] = md;
          }
        }
      } catch {
        // non-fatal
      }
    }
  }

  if (probedReadmesMem.size >= MAX_PROBE_ENTRIES) {
    const oldest = probedReadmesMem.keys().next().value;
    if (oldest !== undefined) probedReadmesMem.delete(oldest);
  }
  probedReadmesMem.set(plugin.id, nowMs + NATIVE_PROBE_TTL_MS);

  if (Object.keys(fetched).length === 0) {
    return detail;
  }

  const now = Math.floor(Date.now() / 1000);
  const updatedReadmes = { ...detail.readmes };

  for (const [langKey, md] of Object.entries(fetched) as Array<[ReadmeLang, string]>) {
    const hash = await sha256Hex(md);
    updatedReadmes[langKey] = {
      pluginId: plugin.id,
      lang: langKey,
      contentMd: md,
      isTranslated: 0,
      sourceSha256: hash,
      updatedAt: now,
    };
    try {
      await savePluginReadme(d1, {
        pluginId: plugin.id,
        lang: langKey,
        contentMd: md,
        isTranslated: false,
        sourceSha256: hash,
        now,
      });
    } catch {
      // Cache write failure is non-fatal for rendering
    }
  }

  return {
    ...detail,
    readmes: updatedReadmes,
  };
}

const LAZY_ENRICH_COOLDOWN_MS = 1_800_000; // 30 minutes per plugin (in-memory, 0 KV writes)
const lazyEnrichMem = new Map<string, number>();

/**
 * On-demand lazy trigger for Cloudflare production: when a visitor opens a plugin
 * detail page whose AI editorial overview is missing or below quality bar, enqueue
 * a deduplicated enrichment job on `ENRICH_QUEUE` without blocking SSR or touching KV.
 */
export async function maybeEnqueueOverviewEnrich(
  env: { ENRICH_QUEUE?: Queue<EnrichQueueMessage>; CACHE_KV?: KVNamespace },
  detail: PluginDetail,
): Promise<boolean> {
  if (!env.ENRICH_QUEUE) return false;
  if (detail.plugin.aiStatus === 'running') return false;

  const quality = validateOverviewQuality(detail.insights?.overviewZh, 'zh');
  if (quality.ok) return false;

  const nowMs = Date.now();
  const exp = lazyEnrichMem.get(detail.plugin.id);
  if (exp && exp > nowMs) return false;

  if (lazyEnrichMem.size >= MAX_PROBE_ENTRIES) {
    const oldest = lazyEnrichMem.keys().next().value;
    if (oldest !== undefined) lazyEnrichMem.delete(oldest);
  }
  lazyEnrichMem.set(detail.plugin.id, nowMs + LAZY_ENRICH_COOLDOWN_MS);

  try {
    await env.ENRICH_QUEUE.send({
      pluginId: detail.plugin.id,
      commitSha: detail.plugin.lastCommitSha ?? null,
      priority: PRIORITY.HIGH_STARS,
      enqueuedAt: Math.floor(nowMs / 1000),
    });
    return true;
  } catch {
    return false;
  }
}
