import type { EnrichQueueMessage, SyncQueueMessage } from '@dsh/core';
import { PluginEnricherDO } from './agent/enricher-do.js';
import { handleDeadLetterBatch } from './dlq.js';
import type { PipelineEnv } from './env.js';
import { PermanentSourceError, RateLimitError } from './http.js';
import { handleInternalRequest } from './internal-api.js';
import {
  runIncrementalRefreshCron,
  runMultiSourceDiscoveryCron,
} from './sync/scheduler.js';
import { SyncService } from './sync/sync-service.js';

export { PluginEnricherDO };

export default {
  async fetch(request: Request, env: PipelineEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ status: 'ok', service: 'dsh-plugin-pipeline' });
    }
    if (url.pathname.startsWith('/api/internal/')) {
      return handleInternalRequest(request, {
        d1: env.DB,
        syncQueue: env.SYNC_QUEUE,
        enrichQueue: env.ENRICH_QUEUE,
        adminToken: env.ADMIN_TOKEN,
        githubToken: env.GITHUB_TOKEN,
      });
    }
    return Response.json({ error: 'Not Found' }, { status: 404 });
  },

  async scheduled(controller: ScheduledController, env: PipelineEnv): Promise<void> {
    const deps = {
      d1: env.DB,
      syncQueue: env.SYNC_QUEUE,
      githubToken: env.GITHUB_TOKEN,
    };

    if (controller.cron === '0 */6 * * *') {
      const discovered = await runMultiSourceDiscoveryCron(deps);
      console.log(`[cron:discovery] enqueued ${discovered} candidates`);
      return;
    }

    const claimed = await runIncrementalRefreshCron(deps);
    console.log(`[cron:refresh] enqueued ${claimed} due plugins`);
  },

  async queue(
    batch: MessageBatch<SyncQueueMessage | EnrichQueueMessage>,
    env: PipelineEnv,
  ): Promise<void> {
    if (batch.queue === 'sync-dlq' || batch.queue === 'enrich-dlq') {
      await handleDeadLetterBatch(batch, { webhookUrl: env.DLQ_WEBHOOK_URL });
      return;
    }

    if (batch.queue === 'sync-queue') {
      const syncService = new SyncService({
        d1: env.DB,
        enrichQueue: env.ENRICH_QUEUE,
        githubToken: env.GITHUB_TOKEN,
      });

      for (const msg of batch.messages as readonly Message<SyncQueueMessage>[]) {
        try {
          await syncService.syncMessage(msg.body);
          msg.ack();
        } catch (err) {
          if (err instanceof RateLimitError) {
            msg.retry({ delaySeconds: err.retryAfterSec });
          } else if (err instanceof PermanentSourceError) {
            console.error('[sync-queue] permanent error, acking:', msg.body.pluginId, err.message);
            msg.ack();
          } else {
            const backoff = Math.min(60 * 2 ** msg.attempts, 3600);
            console.error('[sync-queue] transient error, retrying:', msg.body.pluginId, err);
            msg.retry({ delaySeconds: backoff });
          }
        }
      }
      return;
    }

    if (batch.queue === 'enrich-queue') {
      const THROTTLE_KEY = 'rl:enrich-queue-1m';
      const THROTTLE_WINDOW_SEC = 60; // 1 task per minute (1 TPM)

      for (const msg of batch.messages as readonly Message<EnrichQueueMessage>[]) {
        try {
          if (env.CACHE_KV) {
            const nowSec = Math.floor(Date.now() / 1000);
            const nextAllowed = Number.parseInt((await env.CACHE_KV.get(THROTTLE_KEY)) ?? '0', 10) || 0;
            if (nextAllowed > nowSec) {
              const delaySeconds = Math.max(5, nextAllowed - nowSec);
              msg.retry({ delaySeconds });
              continue;
            }
            await env.CACHE_KV.put(THROTTLE_KEY, String(nowSec + THROTTLE_WINDOW_SEC), {
              expirationTtl: THROTTLE_WINDOW_SEC,
            });
          }

          const doId = env.PLUGIN_ENRICHER_DO.idFromName(msg.body.pluginId);
          const stub = env.PLUGIN_ENRICHER_DO.get(doId);
          const result = await stub.runEnrichment(msg.body);
          if (result.status === 'failed') {
            const backoff = Math.min(120 * 2 ** msg.attempts, 3600);
            msg.retry({ delaySeconds: backoff });
          } else {
            msg.ack();
          }
        } catch (err) {
          const backoff = Math.min(120 * 2 ** msg.attempts, 3600);
          console.error('[enrich-queue] DO enrichment error, retrying:', msg.body.pluginId, err);
          msg.retry({ delaySeconds: backoff });
        }
      }
      return;
    }

    // Explicitly ack unknown queues to avoid infinite retries
    for (const msg of batch.messages) {
      msg.ack();
    }
  },
} satisfies ExportedHandler<PipelineEnv, SyncQueueMessage | EnrichQueueMessage>;
