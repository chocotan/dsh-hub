import {
  buildCanonicalPluginId,
  PRIORITY,
  type SyncQueueMessage,
} from '@dsh/core';
import { claimDuePluginsForSync, listEnabledSeeds } from '@dsh/db';
import type { FetchFn } from '../http.js';
import { GitHubSourceAdapter } from '../sources/github.js';
import { NpmSourceAdapter } from '../sources/npm.js';
import {
  discoverFromAwesomeDshCatalog,
  discoverFromAwesomeList,
  discoverFromMcpRegistry,
} from '../sources/registry-seeds.js';
import type { DiscoveredCandidate } from '../sources/types.js';

export interface DiscoverySeedReport {
  seedId: string;
  sourceType: string;
  target: string;
  discovered: number;
  error?: string;
}

export interface DiscoveryRunSummary {
  totalDiscovered: number;
  enqueued: number;
  perSeed: DiscoverySeedReport[];
}

export interface SchedulerDeps {
  d1: D1Database;
  syncQueue: {
    send(message: SyncQueueMessage): Promise<unknown>;
    sendBatch(messages: Iterable<{ body: SyncQueueMessage }>): Promise<unknown>;
  };
  githubToken?: string;
  fetchFn?: FetchFn;
}

/**
 * 15-minute Cron: claims due plugins with sync_locked_until lease and enqueues them by priority.
 */
export async function runIncrementalRefreshCron(
  deps: SchedulerDeps,
  now = Math.floor(Date.now() / 1000),
): Promise<number> {
  const claimed = await claimDuePluginsForSync(deps.d1, { now, limit: 30, leaseSec: 1800 });
  if (claimed.length === 0) return 0;

  const messages: Array<{ body: SyncQueueMessage }> = [];
  for (const { plugin, sources } of claimed) {
    const primary =
      sources.find((s) => s.sourceType === 'github') ??
      sources.find((s) => s.sourceType === 'npm') ??
      sources.find((s) => s.sourceType === 'pypi') ??
      sources[0];

    if (!primary) continue;
    messages.push({
      body: {
        pluginId: plugin.id,
        sourceType: primary.sourceType as SyncQueueMessage['sourceType'],
        externalId: primary.externalId,
        subpath: plugin.subpath || undefined,
        priority: plugin.priority,
        enqueuedAt: now,
      },
    });
  }

  if (messages.length > 0) {
    await deps.syncQueue.sendBatch(messages);
  }
  return messages.length;
}

/**
 * 6-hour Cron (also callable on-demand via POST /api/internal/discover):
 * runs multi-source discovery across all enabled discovery_seeds.
 */
export async function runMultiSourceDiscoveryDetailed(
  deps: SchedulerDeps,
  now = Math.floor(Date.now() / 1000),
): Promise<DiscoveryRunSummary> {
  const seeds = await listEnabledSeeds(deps.d1);
  if (seeds.length === 0) {
    return { totalDiscovered: 0, enqueued: 0, perSeed: [] };
  }

  const gh = new GitHubSourceAdapter();
  const npm = new NpmSourceAdapter();
  const discovered: DiscoveredCandidate[] = [];
  const perSeed: DiscoverySeedReport[] = [];

  for (const seed of seeds) {
    let etag: string | null = seed.etag ?? null;
    // Incremental time window (1-day overlap) to bypass GitHub Search 1,000-result cap
    const pushedSince = seed.lastFetchedAt
      ? new Date(Math.max(0, seed.lastFetchedAt - 86_400) * 1000).toISOString().slice(0, 10)
      : undefined;
    const publishedAfter = seed.lastFetchedAt ? Math.max(0, seed.lastFetchedAt - 86_400) : undefined;
    let seedCount = 0;
    let seedError: string | undefined;

    try {
      if (seed.sourceType === 'github-topic') {
        const items = await gh.discoverByTopic(
          seed.target,
          { fetchFn: deps.fetchFn, githubToken: deps.githubToken },
          { pushedSince },
        );
        seedCount = items.length;
        discovered.push(...items);
      } else if (seed.sourceType === 'github-keyword') {
        const items = await gh.discoverByKeyword(
          seed.target,
          { fetchFn: deps.fetchFn, githubToken: deps.githubToken },
          { pushedSince },
        );
        seedCount = items.length;
        discovered.push(...items);
      } else if (seed.sourceType === 'github-code') {
        const items = await gh.discoverByCodeSearch(seed.target, {
          fetchFn: deps.fetchFn,
          githubToken: deps.githubToken,
        });
        seedCount = items.length;
        discovered.push(...items);
      } else if (seed.sourceType === 'npm-keyword') {
        const items = await npm.discoverByKeyword(
          seed.target,
          { fetchFn: deps.fetchFn },
          { publishedAfter },
        );
        seedCount = items.length;
        discovered.push(...items);
      } else if (seed.sourceType === 'npm-search') {
        const items = await npm.discoverRecentByQuery(
          seed.target,
          { fetchFn: deps.fetchFn },
          { size: 100, pages: 2, publishedAfter },
        );
        seedCount = items.length;
        discovered.push(...items);
      } else if (seed.sourceType === 'awesome-list') {
        const res = await discoverFromAwesomeList(seed.target, {
          fetchFn: deps.fetchFn,
          etag: seed.etag,
        });
        etag = res.etag;
        seedCount = res.candidates.length;
        discovered.push(...res.candidates);
      } else if (seed.sourceType === 'dsh-catalog') {
        const res = await discoverFromAwesomeDshCatalog(seed.target, {
          fetchFn: deps.fetchFn,
          etag: seed.etag,
        });
        etag = res.etag;
        seedCount = res.candidates.length;
        discovered.push(...res.candidates);
      } else if (seed.sourceType === 'mcp-registry') {
        const res = await discoverFromMcpRegistry(seed.target, {
          fetchFn: deps.fetchFn,
          etag: seed.etag,
        });
        etag = res.etag;
        seedCount = res.candidates.length;
        discovered.push(...res.candidates);
      }
    } catch (err) {
      seedError = err instanceof Error ? err.message : String(err);
      console.error(`Discovery seed failed (${seed.id}):`, err);
    }

    perSeed.push({
      seedId: seed.id,
      sourceType: seed.sourceType,
      target: seed.target,
      discovered: seedCount,
      ...(seedError ? { error: seedError } : {}),
    });

    await deps.d1
      .prepare(`UPDATE discovery_seeds SET etag = ?, last_fetched_at = ? WHERE id = ?`)
      .bind(etag, now, seed.id)
      .run();
  }

  const deduped = new Map<string, SyncQueueMessage>();
  for (const cand of discovered) {
    const [repoPart, hashSub] = cand.externalId.split('#');
    const [owner, repo] = cand.sourceType === 'github' ? (repoPart ?? '').split('/') : [null, null];
    const subpath = cand.subpath ?? hashSub ?? '';
    const canonical = buildCanonicalPluginId({
      owner,
      repo,
      subpath,
      sourceType: cand.sourceType,
      externalId: cand.externalId,
    });

    if (deduped.has(canonical.id)) continue;
    deduped.set(canonical.id, {
      pluginId: canonical.id,
      sourceType: cand.sourceType,
      externalId: cand.externalId,
      subpath: subpath || undefined,
      priority: (cand.starsHint ?? 0) >= 100 ? PRIORITY.HIGH_STARS : PRIORITY.NORMAL,
      enqueuedAt: now,
    });
  }

  const allMsgs = Array.from(deduped.values());
  // Chunk sendBatch into <= 100 messages per Cloudflare Queues limit
  for (let i = 0; i < allMsgs.length; i += 100) {
    await deps.syncQueue.sendBatch(allMsgs.slice(i, i + 100).map((body) => ({ body })));
  }

  return {
    totalDiscovered: discovered.length,
    enqueued: allMsgs.length,
    perSeed,
  };
}

export async function runMultiSourceDiscoveryCron(
  deps: SchedulerDeps,
  now = Math.floor(Date.now() / 1000),
): Promise<number> {
  const summary = await runMultiSourceDiscoveryDetailed(deps, now);
  return summary.enqueued;
}
