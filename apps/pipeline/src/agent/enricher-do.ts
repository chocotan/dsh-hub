import type { EnrichQueueMessage } from '@dsh/core';
import type { Wake } from '@earendil-works/pi-durable';
import {
  openDurableObjectSqliteStorage,
  type DurableObjectSqliteStorage,
} from '@earendil-works/pi-durable/storage/sqlite/cloudflare';
import { DurableObject } from 'cloudflare:workers';
import type { PipelineEnv } from '../env.js';
import { EnrichmentService } from './enrichment-service.js';
import { PiDurableEnrichmentRunner } from './pi-durable-runner.js';
import type { EnrichmentRunResult } from './runner.js';

interface LastRunSummary {
  pluginId: string;
  commitSha: string | null;
  status: EnrichmentRunResult['status'];
  toolCallsUsed: number;
  finishedAt: number;
}

const LAST_RUN_KEY = 'dsh:last_run_summary';
const PENDING_MSG_KEY = 'dsh:pending_enrich_msg';

/**
 * SQLite-backed Durable Object running @earendil-works/pi-durable per plugin (SPEC.md §4.3).
 * Provides single-flight mutual exclusion per plugin_id, alarm-based recovery, and post-commit
 * DO SQLite transcript cleanup to prevent dormant DO storage bloat.
 */
export class PluginEnricherDO extends DurableObject<PipelineEnv> {
  async #armAlarm(wake: Wake): Promise<void> {
    const heartbeat = wake.active ? Date.now() + 60_000 : undefined;
    const at =
      heartbeat === undefined || wake.at === undefined
        ? (heartbeat ?? wake.at)
        : Math.min(heartbeat, wake.at);
    if (at === undefined) {
      await this.ctx.storage.deleteAlarm();
    } else {
      await this.ctx.storage.setAlarm(at);
    }
  }

  /**
   * Prunes pi-durable SQLite transcript tables after successful D1 commit, keeping only compact metadata.
   */
  async #pruneTranscriptStorage(summary: LastRunSummary): Promise<void> {
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.put(LAST_RUN_KEY, summary);
  }

  async runEnrichment(msg: EnrichQueueMessage): Promise<EnrichmentRunResult> {
    await this.ctx.storage.put(PENDING_MSG_KEY, msg);
    // Arm fallback recovery alarm before starting work
    await this.ctx.storage.setAlarm(Date.now() + 60_000);

    const maxTokens = Number.parseInt(this.env.DEEPSEEK_MAX_TOKENS ?? '', 10) || 4096;
    const runner = new PiDurableEnrichmentRunner({
      deepseekApiKey: this.env.DEEPSEEK_API_KEY,
      deepseekBaseUrl: this.env.DEEPSEEK_BASE_URL,
      modelId: this.env.DEEPSEEK_MODEL,
      maxTokens,
      openStorage: () =>
        openDurableObjectSqliteStorage(
          this.ctx.storage as unknown as DurableObjectSqliteStorage,
          { prefix: 'pi_enrich_' },
        ),
      onWake: (wake) => {
        void this.#armAlarm(wake).catch(() => this.ctx.abort('Alarm write failed'));
      },
    });

    const service = new EnrichmentService({
      d1: this.env.DB,
      runner,
      githubToken: this.env.GITHUB_TOKEN,
      deepseekApiKey: this.env.DEEPSEEK_API_KEY,
      deepseekBaseUrl: this.env.DEEPSEEK_BASE_URL,
      deepseekModel: this.env.DEEPSEEK_MODEL,
      deepseekMaxTokens: maxTokens,
    });

    const result = await service.enrichPlugin({
      pluginId: msg.pluginId,
      commitSha: msg.commitSha,
      force: msg.force,
    });

    const summary: LastRunSummary = {
      pluginId: msg.pluginId,
      commitSha: msg.commitSha ?? null,
      status: result.status,
      toolCallsUsed: result.toolCallsUsed,
      finishedAt: Math.floor(Date.now() / 1000),
    };

    if (
      result.status === 'completed' ||
      result.status === 'skipped_local_protected' ||
      result.status === 'skipped_rate_limit'
    ) {
      await this.#pruneTranscriptStorage(summary);
      await this.ctx.storage.deleteAlarm();
    } else {
      await this.ctx.storage.put(LAST_RUN_KEY, summary);
      await this.ctx.storage.delete(PENDING_MSG_KEY);
      await this.ctx.storage.deleteAlarm();
    }

    return result;
  }

  async getLastRunSummary(): Promise<LastRunSummary | null> {
    return (await this.ctx.storage.get<LastRunSummary>(LAST_RUN_KEY)) ?? null;
  }

  override async alarm(): Promise<void> {
    const pending = await this.ctx.storage.get<EnrichQueueMessage>(PENDING_MSG_KEY);
    if (!pending) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.runEnrichment(pending);
  }
}
