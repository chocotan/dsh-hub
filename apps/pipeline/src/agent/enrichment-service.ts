import {
  PluginInsightsPayloadSchema,
  sha256Hex,
  type OrigLang,
  type ReadmeLang,
} from '@dsh/core';
import {
  createDb,
  pluginInsights,
  pluginReadmes,
  plugins,
  pluginSources,
  savePluginInsights,
  savePluginReadme,
} from '@dsh/db';
import { eq } from 'drizzle-orm';
import type { FetchFn } from '../http.js';
import { GitHubSourceAdapter } from '../sources/github.js';
import {
  ENRICHMENT_PROMPT_VERSION,
  MAX_AUTO_RUNS_24H,
  type EnrichmentRequest,
  type EnrichmentRunner,
  type EnrichmentRunResult,
  type EnrichmentToolContext,
} from './runner.js';
import {
  getMissingReadmeLangs,
  translateMarkdownReadme,
} from './translator.js';

export interface EnrichmentServiceDeps {
  d1: D1Database;
  runner: EnrichmentRunner;
  githubToken?: string;
  deepseekApiKey?: string;
  deepseekBaseUrl?: string;
  deepseekModel?: string;
  deepseekMaxTokens?: number;
  fetchFn?: FetchFn;
  github?: GitHubSourceAdapter;
}

export class EnrichmentService {
  readonly #d1: D1Database;
  readonly #runner: EnrichmentRunner;
  readonly #githubToken?: string;
  readonly #deepseekApiKey?: string;
  readonly #deepseekBaseUrl?: string;
  readonly #deepseekModel?: string;
  readonly #deepseekMaxTokens?: number;
  readonly #fetchFn?: FetchFn;
  readonly #github: GitHubSourceAdapter;

  constructor(deps: EnrichmentServiceDeps) {
    this.#d1 = deps.d1;
    this.#runner = deps.runner;
    this.#githubToken = deps.githubToken;
    this.#deepseekApiKey = deps.deepseekApiKey;
    this.#deepseekBaseUrl = deps.deepseekBaseUrl;
    this.#deepseekModel = deps.deepseekModel;
    this.#deepseekMaxTokens = deps.deepseekMaxTokens;
    this.#fetchFn = deps.fetchFn;
    this.#github = deps.github ?? new GitHubSourceAdapter();
  }

  async enrichPlugin(req: EnrichmentRequest): Promise<EnrichmentRunResult> {
    const now = req.now ?? Math.floor(Date.now() / 1000);
    const db = createDb(this.#d1);

    const plugin = await db.select().from(plugins).where(eq(plugins.id, req.pluginId)).get();
    if (!plugin) {
      return {
        status: 'failed',
        toolCallsUsed: 0,
        insightsSubmitted: false,
        translatedLangs: [],
        error: `Plugin not found: ${req.pluginId}`,
      };
    }

    const existingInsight = await db
      .select()
      .from(pluginInsights)
      .where(eq(pluginInsights.pluginId, plugin.id))
      .get();

    // High-fidelity local-agent protection (SPEC.md §4.3)
    const targetCommitSha = req.commitSha ?? plugin.lastCommitSha ?? null;
    if (
      !req.force &&
      existingInsight?.enrichmentSource === 'local-agent' &&
      existingInsight.auditedCommitSha &&
      targetCommitSha &&
      existingInsight.auditedCommitSha === targetCommitSha
    ) {
      return {
        status: 'skipped_local_protected',
        toolCallsUsed: 0,
        insightsSubmitted: false,
        translatedLangs: [],
      };
    }

    // 24h auto-run cap (SPEC.md §4.3: ai_runs_24h <= 3 unless force)
    const within24h = Boolean(plugin.aiLastRunAt && now - plugin.aiLastRunAt < 86_400);
    const runs24h = within24h ? plugin.aiRuns24h : 0;
    if (!req.force && runs24h >= MAX_AUTO_RUNS_24H) {
      return {
        status: 'skipped_rate_limit',
        toolCallsUsed: 0,
        insightsSubmitted: false,
        translatedLangs: [],
      };
    }

    // Mark running & bump 24h counter
    await this.#d1
      .prepare(
        `UPDATE plugins SET ai_status = 'running', ai_runs_24h = ?, ai_last_run_at = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(runs24h + 1, now, now, plugin.id)
      .run();

    const sources = await db
      .select()
      .from(pluginSources)
      .where(eq(pluginSources.pluginId, plugin.id))
      .all();

    const existingReadmes = await db
      .select()
      .from(pluginReadmes)
      .where(eq(pluginReadmes.pluginId, plugin.id))
      .all();

    const origReadmeRow =
      existingReadmes.find((r) => r.isTranslated === 0) ?? existingReadmes[0];
    const origReadmeText = origReadmeRow?.contentMd ?? '';
    const origReadmeSha = origReadmeRow?.sourceSha256 ?? (await sha256Hex(origReadmeText));
    const contextHash = await sha256Hex(
      `${plugin.id}:${targetCommitSha ?? ''}:${origReadmeSha}:${ENRICHMENT_PROMPT_VERSION}`,
    );

    const subpathPrefix = plugin.subpath ? `${plugin.subpath.replace(/^\/+|\/+$/g, '')}/` : '';
    const translatedLangs: ReadmeLang[] = [];
    let insightsSubmitted = false;

    const tools: EnrichmentToolContext = {
      listRepoDir: async (path: string) => {
        if (!plugin.owner || !plugin.repo) return [];
        const clean = path.replace(/^\/+|\/+$/g, '');
        const effectivePath = subpathPrefix ? `${subpathPrefix}${clean}`.replace(/\/+$/, '') : clean;
        return this.#github.listRepoDir(
          plugin.owner,
          plugin.repo,
          plugin.defaultBranch || 'main',
          effectivePath,
          { fetchFn: this.#fetchFn, githubToken: this.#githubToken },
        );
      },

      readRepoFile: async (path: string, startLine?: number, endLine?: number) => {
        if (!plugin.owner || !plugin.repo) return null;
        const clean = path.replace(/^\/+/, '');
        const effectivePath = subpathPrefix ? `${subpathPrefix}${clean}` : clean;
        const raw = await this.#github.readRepoFile(
          plugin.owner,
          plugin.repo,
          plugin.defaultBranch || 'main',
          effectivePath,
          { fetchFn: this.#fetchFn, githubToken: this.#githubToken },
        );
        if (raw === null) return null;
        if (startLine != null || endLine != null) {
          const lines = raw.split('\n');
          const start = Math.max(0, (startLine ?? 1) - 1);
          const end = endLine != null ? Math.min(lines.length, endLine) : lines.length;
          return lines.slice(start, end).join('\n');
        }
        return raw;
      },

      getPackageRegistryInfo: async (sourceType, externalId) => {
        const hit = sources.find(
          (s) =>
            s.sourceType === sourceType &&
            s.externalId.toLowerCase() === externalId.toLowerCase(),
        );
        if (!hit) return null;
        return JSON.stringify({
          sourceType: hit.sourceType,
          externalId: hit.externalId,
          externalUrl: hit.externalUrl,
          weeklyDownloads: hit.weeklyDownloads,
          rawMeta: hit.rawMetaJson ? JSON.parse(hit.rawMetaJson) : null,
        });
      },

      submitPluginInsights: async (rawPayload) => {
        const parsed = PluginInsightsPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          return { ok: false, error: parsed.error.message };
        }
        await savePluginInsights(this.#d1, {
          pluginId: plugin.id,
          contextHash,
          auditedCommitSha: targetCommitSha,
          promptVersion: ENRICHMENT_PROMPT_VERSION,
          enrichmentSource: 'cloud-agent',
          payload: parsed.data,
          now,
        });
        insightsSubmitted = true;
        return { ok: true };
      },

      submitReadmeTranslation: async (lang, contentMd) => {
        const existingLang = existingReadmes.find((r) => r.lang === lang);
        if (existingLang && existingLang.sourceSha256 === origReadmeSha && !req.force) {
          return { ok: true, skipped: true };
        }
        await savePluginReadme(this.#d1, {
          pluginId: plugin.id,
          lang,
          sourceSha256: origReadmeSha,
          contentMd,
          isTranslated: true,
          now,
        });
        translatedLangs.push(lang);
        return { ok: true };
      },
    };

    try {
      const result = await this.#runner.run(req, tools);

      // Ensure missing multilingual README translations are completed with H2 chunking (idempotent by source_sha256)
      if (origReadmeText && this.#deepseekApiKey) {
        const missingLangs = getMissingReadmeLangs(plugin.origLang as OrigLang | null);
        for (const targetLang of missingLangs) {
          if (translatedLangs.includes(targetLang)) continue;
          const existingLang = existingReadmes.find((r) => r.lang === targetLang);
          if (existingLang && existingLang.sourceSha256 === origReadmeSha && !req.force) {
            continue;
          }
          const translated = await translateMarkdownReadme(origReadmeText, targetLang, {
            apiKey: this.#deepseekApiKey,
            baseUrl: this.#deepseekBaseUrl,
            model: this.#deepseekModel,
            maxTokens: this.#deepseekMaxTokens,
            fetchFn: this.#fetchFn,
          });
          await savePluginReadme(this.#d1, {
            pluginId: plugin.id,
            lang: targetLang,
            sourceSha256: origReadmeSha,
            contentMd: translated,
            isTranslated: true,
            now,
          });
          translatedLangs.push(targetLang);
        }
      }

      if (!insightsSubmitted) {
        await this.#d1
          .prepare(`UPDATE plugins SET ai_status = 'failed', last_error = ?, updated_at = ? WHERE id = ?`)
          .bind(result.error ?? 'Agent ended without submitting insights', now, plugin.id)
          .run();
        return {
          ...result,
          status: 'failed',
          insightsSubmitted: false,
          translatedLangs,
        };
      }

      return {
        ...result,
        status: 'completed',
        insightsSubmitted: true,
        translatedLangs,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.#d1
        .prepare(`UPDATE plugins SET ai_status = 'failed', last_error = ?, updated_at = ? WHERE id = ?`)
        .bind(msg.slice(0, 500), now, plugin.id)
        .run();
      return {
        status: 'failed',
        toolCallsUsed: 0,
        insightsSubmitted,
        translatedLangs,
        error: msg,
      };
    }
  }
}
