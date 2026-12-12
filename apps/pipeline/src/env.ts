import type { EnrichQueueMessage, SyncQueueMessage } from '@dsh/core';
import type { PluginEnricherDO } from './agent/enricher-do.js';

export interface PipelineEnv {
  DB: D1Database;
  CACHE_KV: KVNamespace;
  SYNC_QUEUE: Queue<SyncQueueMessage>;
  ENRICH_QUEUE: Queue<EnrichQueueMessage>;
  PLUGIN_ENRICHER_DO: DurableObjectNamespace<PluginEnricherDO>;

  GITHUB_TOKEN?: string;
  DEEPSEEK_API_KEY?: string;
  DEEPSEEK_BASE_URL?: string;
  DEEPSEEK_MODEL?: string;
  DEEPSEEK_MAX_TOKENS?: string;
  ADMIN_TOKEN?: string;
  DLQ_WEBHOOK_URL?: string;
}
