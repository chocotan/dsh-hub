import type { EnrichQueueMessage, SyncQueueMessage } from '@dsh/core';

export interface WebEnv {
  DB: D1Database;
  CACHE_KV: KVNamespace;
  SYNC_QUEUE?: Queue<SyncQueueMessage>;
  ENRICH_QUEUE?: Queue<EnrichQueueMessage>;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  ADMIN_TOKEN?: string;
  SITE_ORIGIN?: string;
  DEEPSEEK_API_KEY?: string;
  DEEPSEEK_BASE_URL?: string;
  DEEPSEEK_MODEL?: string;
  DEEPSEEK_MAX_TOKENS?: string;
  PVUV_SITE_ID?: string;
  PVUV_SCRIPT_URL?: string;
  PVUV_INGEST_URL?: string;
}

/**
 * Resolves Cloudflare Workers bindings under Astro 7 + @astrojs/cloudflare 14.
 */
export async function getWebEnv(): Promise<WebEnv> {
  const mod = await import('cloudflare:workers');
  return mod.env as unknown as WebEnv;
}
