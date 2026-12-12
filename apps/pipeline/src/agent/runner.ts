import {
  OVERVIEW_PROMPT_VERSION,
  type PluginInsightsPayload,
  type ReadmeLang,
} from '@dsh/core';

export const ENRICHMENT_PROMPT_VERSION = OVERVIEW_PROMPT_VERSION;
export const MAX_AGENT_TOOL_CALLS = 12;
export const MAX_AGENT_TURNS = 15;
export const MAX_AUTO_RUNS_24H = 3;

export interface EnrichmentRequest {
  pluginId: string;
  commitSha?: string | null;
  force?: boolean;
  now?: number;
}

export interface EnrichmentToolContext {
  listRepoDir(path: string): Promise<Array<{ name: string; type: 'file' | 'dir' }>>;
  readRepoFile(path: string, startLine?: number, endLine?: number): Promise<string | null>;
  getPackageRegistryInfo(sourceType: 'npm' | 'pypi' | 'mcp-registry', externalId: string): Promise<string | null>;
  submitPluginInsights(payload: PluginInsightsPayload): Promise<{ ok: boolean; error?: string }>;
  submitReadmeTranslation(lang: ReadmeLang, contentMd: string): Promise<{ ok: boolean; skipped?: boolean }>;
}

export interface EnrichmentRunResult {
  status: 'completed' | 'skipped_rate_limit' | 'skipped_local_protected' | 'failed';
  toolCallsUsed: number;
  insightsSubmitted: boolean;
  translatedLangs: ReadmeLang[];
  error?: string;
}

/**
 * Abstraction layer isolating @earendil-works/pi-durable (experimental) behind a stable contract
 * per SPEC.md §4.3.
 */
export interface EnrichmentRunner {
  run(
    request: EnrichmentRequest,
    tools: EnrichmentToolContext,
  ): Promise<EnrichmentRunResult>;
}
