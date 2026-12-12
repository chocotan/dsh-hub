import {
  classifyDshCategory,
  mergePluginSnapshots,
  sha256Hex,
  type EnrichQueueMessage,
  type SourcePluginSnapshot,
  type SyncQueueMessage,
} from '@dsh/core';
import {
  createDb,
  pluginInsights,
  plugins,
  pluginSources,
  savePluginReadme,
  upsertMergedPlugin,
} from '@dsh/db';
import { eq } from 'drizzle-orm';
import type { FetchFn } from '../http.js';
import { PermanentSourceError } from '../http.js';
import { GitHubSourceAdapter } from '../sources/github.js';
import { NpmSourceAdapter } from '../sources/npm.js';
import { PyPiSourceAdapter } from '../sources/pypi.js';
import type { SourceFetchContext } from '../sources/types.js';

export interface SyncServiceDeps {
  d1: D1Database;
  enrichQueue?: { send(message: EnrichQueueMessage): Promise<unknown> };
  githubToken?: string;
  fetchFn?: FetchFn;
  github?: GitHubSourceAdapter;
  npm?: NpmSourceAdapter;
  pypi?: PyPiSourceAdapter;
}

export interface SyncOutcome {
  status: 'updated' | 'short_circuited' | 'not_modified' | 'unreachable';
  pluginId: string;
  enqueuedEnrich: boolean;
}

export class SyncService {
  readonly #d1: D1Database;
  readonly #enrichQueue?: { send(message: EnrichQueueMessage): Promise<unknown> };
  readonly #githubToken?: string;
  readonly #fetchFn?: FetchFn;
  readonly #github: GitHubSourceAdapter;
  readonly #npm: NpmSourceAdapter;
  readonly #pypi: PyPiSourceAdapter;

  constructor(deps: SyncServiceDeps) {
    this.#d1 = deps.d1;
    this.#enrichQueue = deps.enrichQueue;
    this.#githubToken = deps.githubToken;
    this.#fetchFn = deps.fetchFn;
    this.#github = deps.github ?? new GitHubSourceAdapter();
    this.#npm = deps.npm ?? new NpmSourceAdapter();
    this.#pypi = deps.pypi ?? new PyPiSourceAdapter();
  }

  async syncMessage(msg: SyncQueueMessage, now = Math.floor(Date.now() / 1000)): Promise<SyncOutcome> {
    const db = createDb(this.#d1);
    const existing = await db.select().from(plugins).where(eq(plugins.id, msg.pluginId)).get();
    const existingSources = existing
      ? await db
          .select()
          .from(pluginSources)
          .where(eq(pluginSources.pluginId, existing.id))
          .all()
      : [];

    const verifyPackage = async (registry: 'npm' | 'pypi', name: string): Promise<boolean> => {
      const ctx: SourceFetchContext = { fetchFn: this.#fetchFn, githubToken: this.#githubToken };
      return registry === 'npm'
        ? this.#npm.verifyPackageExists(name, ctx)
        : this.#pypi.verifyPackageExists(name, ctx);
    };

    const snapshots: SourcePluginSnapshot[] = [];
    let primaryReadmeMd: string | null = null;

    const baseCtx: SourceFetchContext = {
      fetchFn: this.#fetchFn,
      githubToken: this.#githubToken,
      existingPushedAt: msg.force ? null : existing?.pushedAt ?? null,
      existingCommitSha: msg.force ? null : existing?.lastCommitSha ?? null,
      subpath: msg.subpath ?? existing?.subpath ?? '',
      verifyPackage,
    };

    try {
      const linkedToFetch: Array<{ sourceType: 'github' | 'npm' | 'pypi'; externalId: string; subpath?: string }> = [];

      // 1. Fetch primary source
      if (msg.sourceType === 'github') {
        const ghRes = await this.#github.fetchSnapshot(msg.externalId, baseCtx);
        if (ghRes.shortCircuited && ghRes.snapshot) {
          await this.#d1
            .prepare(
              `UPDATE plugins SET stars = ?, forks = ?, next_check_at = ?, sync_locked_until = 0, updated_at = ? WHERE id = ?`,
            )
            .bind(
              ghRes.snapshot.stars ?? existing?.stars ?? 0,
              ghRes.snapshot.forks ?? existing?.forks ?? 0,
              now + (existing?.checkIntervalSec ?? 7200),
              now,
              msg.pluginId,
            )
            .run();
          return { status: 'short_circuited', pluginId: msg.pluginId, enqueuedEnrich: false };
        }
        if (ghRes.snapshot) snapshots.push(ghRes.snapshot);
        if (ghRes.readmeMd) primaryReadmeMd = ghRes.readmeMd;
        for (const lp of ghRes.linkedPackages ?? []) {
          linkedToFetch.push(lp);
        }
      } else if (msg.sourceType === 'npm') {
        const npmSrc = existingSources.find((s) => s.sourceType === 'npm');
        const npmRes = await this.#npm.fetchSnapshot(msg.externalId, {
          ...baseCtx,
          etag: msg.force ? null : npmSrc?.etag ?? null,
        });
        if (npmRes.notModified) {
          return { status: 'not_modified', pluginId: msg.pluginId, enqueuedEnrich: false };
        }
        if (npmRes.snapshot) {
          snapshots.push(npmRes.snapshot);
          if (npmRes.snapshot.owner && npmRes.snapshot.repo) {
            linkedToFetch.push({
              sourceType: 'github',
              externalId: `${npmRes.snapshot.owner}/${npmRes.snapshot.repo}`,
              subpath: npmRes.snapshot.subpath,
            });
          }
        }
      } else if (msg.sourceType === 'pypi') {
        const pypiSrc = existingSources.find((s) => s.sourceType === 'pypi');
        const pypiRes = await this.#pypi.fetchSnapshot(msg.externalId, {
          ...baseCtx,
          etag: msg.force ? null : pypiSrc?.etag ?? null,
        });
        if (pypiRes.notModified) {
          return { status: 'not_modified', pluginId: msg.pluginId, enqueuedEnrich: false };
        }
        if (pypiRes.snapshot) {
          snapshots.push(pypiRes.snapshot);
          if (pypiRes.snapshot.owner && pypiRes.snapshot.repo) {
            linkedToFetch.push({
              sourceType: 'github',
              externalId: `${pypiRes.snapshot.owner}/${pypiRes.snapshot.repo}`,
              subpath: pypiRes.snapshot.subpath,
            });
          }
        }
      }

      // 2. Also refresh any already-associated companion sources in DB
      for (const s of existingSources) {
        if (s.sourceType === msg.sourceType && s.externalId.toLowerCase() === msg.externalId.toLowerCase()) {
          continue;
        }
        if (s.sourceType === 'github' || s.sourceType === 'npm' || s.sourceType === 'pypi') {
          linkedToFetch.push({ sourceType: s.sourceType, externalId: s.externalId });
        }
      }

      // Deduplicate companion fetches
      const fetchedKeys = new Set<string>([`${msg.sourceType}:${msg.externalId.toLowerCase()}`]);
      for (const comp of linkedToFetch) {
        const k = `${comp.sourceType}:${comp.externalId.toLowerCase()}`;
        if (fetchedKeys.has(k)) continue;
        fetchedKeys.add(k);

        try {
          if (comp.sourceType === 'github') {
            const res = await this.#github.fetchSnapshot(comp.externalId, {
              ...baseCtx,
              subpath: comp.subpath ?? baseCtx.subpath,
            });
            if (res.snapshot) snapshots.push(res.snapshot);
            if (!primaryReadmeMd && res.readmeMd) primaryReadmeMd = res.readmeMd;
          } else if (comp.sourceType === 'npm') {
            const res = await this.#npm.fetchSnapshot(comp.externalId, baseCtx);
            if (res.snapshot) {
              // Anti-squatting guard (from awesome-dsh-plugin probe-npm):
              // When syncing from a GitHub primary repo, accept the linked npm package only if
              // its repository metadata points back to the same GitHub owner/repo (or is unset).
              const ghPrimary = snapshots.find((s) => s.sourceType === 'github');
              const npmPointsElsewhere =
                ghPrimary?.owner &&
                ghPrimary?.repo &&
                res.snapshot.owner &&
                res.snapshot.repo &&
                (res.snapshot.owner.toLowerCase() !== ghPrimary.owner.toLowerCase() ||
                  res.snapshot.repo.toLowerCase() !== ghPrimary.repo.toLowerCase());
              if (!npmPointsElsewhere) {
                snapshots.push(res.snapshot);
              }
            }
          } else if (comp.sourceType === 'pypi') {
            const res = await this.#pypi.fetchSnapshot(comp.externalId, baseCtx);
            if (res.snapshot) snapshots.push(res.snapshot);
          }
        } catch {
          // Companion source failure does not fail the primary sync
        }
      }

      if (snapshots.length === 0) {
        return { status: 'not_modified', pluginId: msg.pluginId, enqueuedEnrich: false };
      }

      const merged = mergePluginSnapshots(snapshots);
      const { pluginId, isNew, commitChanged } = await upsertMergedPlugin(this.#d1, merged, {
        now,
        priority: msg.priority,
      });

      // Persist original README directly if available
      if (primaryReadmeMd) {
        const sha = await sha256Hex(primaryReadmeMd);
        const lang =
          merged.origLang === 'zh-CN' || merged.origLang === 'ja' ? merged.origLang : 'en';
        await savePluginReadme(this.#d1, {
          pluginId,
          lang,
          sourceSha256: sha,
          contentMd: primaryReadmeMd,
          isTranslated: false,
          now,
        });
      }

      // Tier-1 zero-latency rule pre-classification (preserved until Tier-2 DeepSeek Agent upgrades it)
      const preCls = classifyDshCategory({
        name: merged.displayName,
        slug: merged.slug,
        description: merged.description,
        readmeSnippet: primaryReadmeMd,
      });
      const fallbackTldr = (merged.description ?? merged.displayName).slice(0, 240);
      await this.#d1
        .prepare(
          `INSERT OR IGNORE INTO plugin_insights (
            plugin_id, context_hash, prompt_version, enrichment_source,
            category, tags_json, tldr_zh, tldr_en, tldr_ja,
            use_cases_json, capabilities_json, security_level, permissions_json,
            security_note_zh, security_note_en, updated_at
          ) VALUES (?, ?, 'rule-v1', 'cloud-agent', ?, '[]', ?, ?, NULL, '[]', '[]', 'low', '[]', '', '', ?)`,
        )
        .bind(
          pluginId,
          `rule:${pluginId}`,
          preCls.category,
          fallbackTldr,
          fallbackTldr,
          now,
        )
        .run();

      // Decide whether to enqueue AI enrichment
      let enqueuedEnrich = false;
      if (this.#enrichQueue && (isNew || commitChanged || msg.force)) {
        const insight = await db
          .select()
          .from(pluginInsights)
          .where(eq(pluginInsights.pluginId, pluginId))
          .get();

        // High-fidelity local-agent protection (SPEC.md §4.3)
        const protectedLocal =
          !msg.force &&
          insight?.enrichmentSource === 'local-agent' &&
          insight.auditedCommitSha &&
          insight.auditedCommitSha === merged.lastCommitSha;

        if (!protectedLocal) {
          await this.#enrichQueue.send({
            pluginId,
            commitSha: merged.lastCommitSha,
            priority: msg.priority,
            force: msg.force,
            enqueuedAt: now,
          });
          enqueuedEnrich = true;
        }
      }

      return { status: 'updated', pluginId, enqueuedEnrich };
    } catch (err) {
      if (err instanceof PermanentSourceError) {
        if (existing) {
          await this.#d1
            .prepare(
              `UPDATE plugins SET status = 'unreachable', last_error = ?, sync_locked_until = 0, updated_at = ? WHERE id = ?`,
            )
            .bind(err.message.slice(0, 500), now, existing.id)
            .run();
        }
        return { status: 'unreachable', pluginId: msg.pluginId, enqueuedEnrich: false };
      }
      throw err;
    }
  }
}
