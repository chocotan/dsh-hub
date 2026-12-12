import {
  README_LANGS,
  renderSafeMarkdown,
  sha256Hex,
  translateMarkdownReadme,
  type ReadmeLang,
} from '@dsh/core';
import { createDb, pluginReadmes, plugins, savePluginReadme } from '@dsh/db';
import type { APIRoute } from 'astro';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getWebEnv } from '../../lib/env.js';
import { invalidatePluginDetailCache } from '../../lib/kv-cache.js';

const TranslateRequestSchema = z.object({
  plugin_id: z.string().trim().min(2).max(256),
  target_lang: z.enum(README_LANGS),
});

const MAX_TRANSLATIONS_PER_IP_PER_HOUR = 20;
const GLOBAL_RATE_LIMIT_SEC = 60; // Global 1 translation / minute throttle
const LOCK_TTL_SEC = 90;

export const POST: APIRoute = async ({ request }) => {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = TranslateRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: 'Invalid request payload', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { plugin_id: pluginId, target_lang: targetLang } = parsed.data;
  const env = await getWebEnv();
  const db = createDb(env.DB);

  const plugin = await db.select().from(plugins).where(eq(plugins.id, pluginId)).get();
  if (!plugin || plugin.status !== 'active') {
    return Response.json({ error: 'Plugin not found' }, { status: 404 });
  }

  const rows = await db
    .select()
    .from(pluginReadmes)
    .where(eq(pluginReadmes.pluginId, plugin.id))
    .all();

  if (rows.length === 0) {
    return Response.json(
      { error: 'No source README available for this plugin' },
      { status: 404 },
    );
  }

  const repoCtx =
    plugin.owner && plugin.repo
      ? {
          owner: plugin.owner,
          repo: plugin.repo,
          defaultBranch: plugin.defaultBranch || 'main',
          subpath: plugin.subpath || undefined,
        }
      : undefined;

  // Prefer non-translated native README as source of truth
  const nativeRows = rows.filter((r) => r.isTranslated === 0 && r.contentMd.trim().length > 0);
  const sourceRow =
    nativeRows.find((r) => r.lang !== targetLang) ??
    rows.find((r) => r.lang !== targetLang && r.contentMd.trim().length > 0) ??
    rows[0];

  if (!sourceRow?.contentMd?.trim()) {
    return Response.json(
      { error: 'No source README available for translation' },
      { status: 404 },
    );
  }

  const sourceSha = sourceRow.sourceSha256 || (await sha256Hex(sourceRow.contentMd));

  // Idempotent cache hit: return cached native or up-to-date AI translation immediately
  const existingTarget = rows.find((r) => r.lang === targetLang && r.contentMd.trim().length > 0);
  if (
    existingTarget &&
    (existingTarget.isTranslated === 0 || existingTarget.sourceSha256 === sourceSha)
  ) {
    const html = await renderSafeMarkdown(existingTarget.contentMd, repoCtx);
    return Response.json({
      ok: true,
      cached: true,
      lang: targetLang,
      html,
      is_translated: existingTarget.isTranslated === 1,
    });
  }

  if (!env.DEEPSEEK_API_KEY) {
    return Response.json(
      { error: 'On-demand translation service is not configured' },
      { status: 503 },
    );
  }

  // Global 1/min translation throttle (cache hits above bypass this limit)
  const globalThrottleKey = 'rl:tx-readme-global-1m';
  if (env.CACHE_KV) {
    const nextAllowedRaw = await env.CACHE_KV.get(globalThrottleKey);
    const nowSec = Math.floor(Date.now() / 1000);
    const nextAllowed = Number.parseInt(nextAllowedRaw ?? '0', 10) || 0;
    if (nextAllowed > nowSec) {
      const waitSec = Math.max(1, nextAllowed - nowSec);
      return Response.json(
        { error: `Translation rate limit (1/min) active. Please retry in ${waitSec}s.` },
        { status: 429, headers: { 'Retry-After': String(waitSec) } },
      );
    }
  }

  // Per-IP hourly rate limit
  const clientIp =
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  const ipKey = `rl:tx-readme-ip:${clientIp}`;
  if (env.CACHE_KV) {
    const countRaw = await env.CACHE_KV.get(ipKey);
    const count = Number.parseInt(countRaw ?? '0', 10) || 0;
    if (count >= MAX_TRANSLATIONS_PER_IP_PER_HOUR) {
      return Response.json(
        { error: 'Too many translation requests. Please try again later.' },
        { status: 429 },
      );
    }
    await env.CACHE_KV.put(ipKey, String(count + 1), { expirationTtl: 3600 });
    await env.CACHE_KV.put(
      globalThrottleKey,
      String(Math.floor(Date.now() / 1000) + GLOBAL_RATE_LIMIT_SEC),
      { expirationTtl: GLOBAL_RATE_LIMIT_SEC },
    );
  }

  // Per-(plugin, lang) single-flight lock
  const lockKey = `rl:tx-readme-lock:${plugin.id}:${targetLang}`;
  if (env.CACHE_KV) {
    const locked = await env.CACHE_KV.get(lockKey);
    if (locked) {
      return Response.json(
        { error: 'Translation is already in progress. Please retry in a few seconds.' },
        { status: 409 },
      );
    }
    await env.CACHE_KV.put(lockKey, '1', { expirationTtl: LOCK_TTL_SEC });
  }

  try {
    const maxTokens = Number.parseInt(env.DEEPSEEK_MAX_TOKENS ?? '', 10) || 4096;
    const translatedMd = await translateMarkdownReadme(sourceRow.contentMd, targetLang as ReadmeLang, {
      apiKey: env.DEEPSEEK_API_KEY,
      baseUrl: env.DEEPSEEK_BASE_URL,
      model: env.DEEPSEEK_MODEL,
      timeoutMs: 85_000,
      maxSourceChars: 18_000,
      maxChunkChars: 9_000,
      maxTokens,
    });

    const now = Math.floor(Date.now() / 1000);
    await savePluginReadme(env.DB, {
      pluginId: plugin.id,
      lang: targetLang as ReadmeLang,
      sourceSha256: sourceSha,
      contentMd: translatedMd,
      isTranslated: true,
      now,
    });
    await invalidatePluginDetailCache(env.CACHE_KV, plugin.slug);

    const html = await renderSafeMarkdown(translatedMd, repoCtx);
    return Response.json({
      ok: true,
      cached: false,
      lang: targetLang,
      html,
      is_translated: true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return Response.json(
      { error: `Translation failed: ${msg.slice(0, 180)}` },
      { status: 502 },
    );
  } finally {
    if (env.CACHE_KV) {
      await env.CACHE_KV.delete(lockKey).catch(() => {});
    }
  }
};
