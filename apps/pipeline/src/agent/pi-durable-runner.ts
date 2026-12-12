import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import type { Credential, CredentialStore } from '@earendil-works/pi-ai';
import { createModels, type Models } from '@earendil-works/pi-ai/models';
import { deepseekProvider } from '@earendil-works/pi-ai/providers/deepseek';
import {
  createRegistry,
  defineExtension,
  defineTool,
  Harness,
  hook,
  MemoryStorage,
  section,
  ToolTask,
  type Storage,
  type Wake,
} from '@earendil-works/pi-durable';
import { arr, bool, lit, num, obj, opt, str, union } from '@earendil-works/pi-schema';
import {
  buildEditorialOverviewInstructions,
  DSH_PRIMARY_CATEGORIES,
  PluginInsightsPayloadSchema,
  README_LANGS,
  RUNTIMES,
  SECURITY_LEVELS,
  type PluginInsightsPayload,
  type ReadmeLang,
} from '@dsh/core';
import {
  MAX_AGENT_TOOL_CALLS,
  MAX_AGENT_TURNS,
  type EnrichmentRequest,
  type EnrichmentRunner,
  type EnrichmentRunResult,
  type EnrichmentToolContext,
} from './runner.js';

export interface PiDurableRunnerConfig {
  /** Provide a custom pi-ai Models instance (e.g. fauxProvider in tests) */
  models?: Models;
  deepseekApiKey?: string;
  deepseekBaseUrl?: string;
  modelProvider?: string;
  modelId?: string;
  /** Per-turn output token cap (includes reasoning tokens on reasoning models) */
  maxTokens?: number;
  /** Storage factory (e.g. openDurableObjectSqliteStorage in DO, MemoryStorage in tests) */
  openStorage?: () => Promise<Storage>;
  onWake?: (wake: Wake) => void;
  maxToolCalls?: number;
  maxTurns?: number;
  turnTimeoutMs?: number;
}

function createStaticApiKeyStore(providerId: string, apiKey: string): CredentialStore {
  const cred: Credential = { type: 'api_key', key: apiKey };
  return {
    async read(id) {
      return id === providerId ? cred : undefined;
    },
    async list() {
      return [{ providerId, type: 'api_key' }];
    },
    async modify(_id, fn) {
      return fn(cred);
    },
    async delete() {},
  };
}

export function createDeepSeekModels(
  apiKey: string,
  baseUrl?: string,
  customModelId?: string,
  maxTokens = 4096,
): Models {
  const models = createModels({
    credentials: createStaticApiKeyStore('deepseek', apiKey),
  });
  const base = deepseekProvider();
  const normalizedBaseUrl = baseUrl?.replace(/\/+$/, '');
  const cappedMaxTokens = Math.min(8192, Math.max(1024, maxTokens));
  const baseModels = base.getModels();
  const overrideModels = baseModels.map((m) => ({
    ...m,
    maxTokens: Math.min(m.maxTokens, cappedMaxTokens),
    ...(normalizedBaseUrl ? { baseUrl: normalizedBaseUrl } : {}),
  }));
  if (customModelId && !overrideModels.some((m) => m.id === customModelId)) {
    const template = overrideModels[0];
    if (template) {
      overrideModels.push({
        ...template,
        id: customModelId,
        name: customModelId,
        maxTokens: cappedMaxTokens,
        ...(normalizedBaseUrl ? { baseUrl: normalizedBaseUrl } : {}),
      });
    }
  }
  models.setProvider({
    ...base,
    ...(normalizedBaseUrl ? { baseUrl: normalizedBaseUrl } : {}),
    getModels: () => overrideModels,
    getAllModels: () => overrideModels,
  });
  return models;
}

const SYSTEM_INSTRUCTIONS = [
  buildEditorialOverviewInstructions(DSH_PRIMARY_CATEGORIES),
  '',
  'Repository inspection workflow:',
  '1. Use the provided read-only tools to inspect the repository directory, package.json (dsh.bundle / engines.dsh), cordis.patch.yml, README, and key source files before summarizing.',
  '2. Call `submit_plugin_insights` with one of the 23 canonical DSH categories, up to 6 clean tags, concise `tldr_zh`/`tldr_en`/`tldr_ja`, the full 5-section `overview_zh` & `overview_en`, exposed capabilities, permissions & security_level, and Tier 4 inferred_runtime/inferred_install if needed.',
  '3. Respect the tool call budget — do not loop endlessly.',
].join('\n');

const CategorySchema = union(DSH_PRIMARY_CATEGORIES.map((c) => lit(c)));
const SecurityLevelSchema = union(SECURITY_LEVELS.map((s) => lit(s)));
const RuntimeSchema = union(RUNTIMES.map((r) => lit(r)));
const LangSchema = union(README_LANGS.map((l) => lit(l)));

/**
 * Isolated @earendil-works/pi-durable adapter implementing EnrichmentRunner (SPEC.md §4.3).
 */
export class PiDurableEnrichmentRunner implements EnrichmentRunner {
  readonly #config: PiDurableRunnerConfig;

  constructor(config: PiDurableRunnerConfig) {
    this.#config = config;
  }

  async run(
    request: EnrichmentRequest,
    tools: EnrichmentToolContext,
  ): Promise<EnrichmentRunResult> {
    const maxToolCalls = this.#config.maxToolCalls ?? MAX_AGENT_TOOL_CALLS;
    const maxTurns = this.#config.maxTurns ?? MAX_AGENT_TURNS;
    const turnTimeoutMs = this.#config.turnTimeoutMs ?? 60_000;

    const models =
      this.#config.models ??
      (this.#config.deepseekApiKey
        ? createDeepSeekModels(
            this.#config.deepseekApiKey,
            this.#config.deepseekBaseUrl,
            this.#config.modelId,
            this.#config.maxTokens,
          )
        : null);

    if (!models) {
      return {
        status: 'failed',
        toolCallsUsed: 0,
        insightsSubmitted: false,
        translatedLangs: [],
        error: 'No DeepSeek API key or Models instance configured',
      };
    }

    let toolCallsUsed = 0;
    let insightsSubmitted = false;
    const translatedLangs: ReadmeLang[] = [];

    const listRepoDirTool = defineTool({
      name: 'list_repo_dir',
      description: 'List files and folders inside the plugin repository directory (relative to plugin root).',
      parameters: obj({ path: opt(str()) }),
      execute: async (args) => {
        const entries = await tools.listRepoDir(args.path ?? '');
        return {
          output: [{ type: 'text', text: JSON.stringify(entries) }],
        };
      },
    });

    const readRepoFileTool = defineTool({
      name: 'read_repo_file',
      description: 'Read a file from the plugin repository with optional 1-based line range.',
      parameters: obj({
        path: str(),
        start_line: opt(num()),
        end_line: opt(num()),
      }),
      execute: async (args) => {
        const content = await tools.readRepoFile(args.path, args.start_line, args.end_line);
        if (content === null) {
          return { output: [{ type: 'text', text: `File not found: ${args.path}` }] };
        }
        const bounded = content.length > 24_000 ? `${content.slice(0, 24_000)}\n...[truncated]` : content;
        return { output: [{ type: 'text', text: bounded }] };
      },
    });

    const getPackageInfoTool = defineTool({
      name: 'get_package_registry_info',
      description: 'Read linked npm, PyPI, or MCP Registry metadata for this plugin.',
      parameters: obj({
        source_type: union([lit('npm'), lit('pypi'), lit('mcp-registry')]),
        external_id: str(),
      }),
      execute: async (args) => {
        const info = await tools.getPackageRegistryInfo(args.source_type, args.external_id);
        return {
          output: [{ type: 'text', text: info ?? 'No registry metadata found.' }],
        };
      },
    });

    const submitInsightsTool = defineTool({
      name: 'submit_plugin_insights',
      description: 'Submit validated structured encyclopedia insights and security boundary notes for the plugin.',
      parameters: obj({
        category: CategorySchema,
        tags: arr(str()),
        tldr_zh: str(),
        tldr_en: str(),
        tldr_ja: opt(str()),
        overview_zh: opt(str()),
        overview_en: opt(str()),
        overview_ja: opt(str()),
        use_cases: arr(
          obj({
            title_zh: str(),
            title_en: str(),
            desc_zh: str(),
            desc_en: str(),
          }),
        ),
        capabilities: arr(
          obj({
            tool_name: str(),
            desc_zh: str(),
            desc_en: str(),
          }),
        ),
        security_level: SecurityLevelSchema,
        permissions: arr(str()),
        security_note_zh: str(),
        security_note_en: str(),
        inferred_runtime: opt(RuntimeSchema),
        inferred_install: opt(
          obj({
            cli: opt(str()),
            npx: opt(str()),
            uvx: opt(str()),
            mcp_json: opt(str()),
            git: opt(str()),
          }),
        ),
      }),
      execute: async (args) => {
        const parsed = PluginInsightsPayloadSchema.safeParse(args);
        if (!parsed.success) {
          return {
            output: [
              {
                type: 'text',
                text: `Validation error: ${parsed.error.message}. Fix and resubmit.`,
              },
            ],
          };
        }
        const res = await tools.submitPluginInsights(parsed.data as PluginInsightsPayload);
        if (!res.ok) {
          return { output: [{ type: 'text', text: `Save failed: ${res.error}` }] };
        }
        insightsSubmitted = true;
        return {
          output: [{ type: 'text', text: 'Plugin insights saved successfully.' }],
          control: { terminate: true },
        };
      },
    });

    const submitTranslationTool = defineTool({
      name: 'submit_readme_translation',
      description: 'Submit a translated Markdown README for a specific target language.',
      parameters: obj({
        lang: LangSchema,
        content_md: str(),
        preserve_code: opt(bool()),
      }),
      execute: async (args) => {
        const res = await tools.submitReadmeTranslation(args.lang, args.content_md);
        if (res.ok && !res.skipped) {
          translatedLangs.push(args.lang);
        }
        return {
          output: [
            {
              type: 'text',
              text: res.skipped ? `Translation for ${args.lang} already up to date.` : `Saved ${args.lang} README.`,
            },
          ],
        };
      },
    });

    const enrichmentExtension = defineExtension({
      name: 'dsh-enrichment',
      sections: [section('system-instructions', () => SYSTEM_INSTRUCTIONS, { tag: false })],
      tools: [
        listRepoDirTool,
        readRepoFileTool,
        getPackageInfoTool,
        submitInsightsTool,
        submitTranslationTool,
      ],
      hooks: [
        hook(ToolTask, {
          beforeTool: () => {
            if (toolCallsUsed >= maxToolCalls) {
              return {
                block: `Hard tool call limit (${maxToolCalls}) reached. Stop exploring and finalize immediately.`,
              };
            }
            toolCallsUsed++;
            return undefined;
          },
        }),
      ],
    });

    const registry = createRegistry();
    registry.install(enrichmentExtension);

    const storage = this.#config.openStorage
      ? await this.#config.openStorage()
      : new MemoryStorage();

    const context = BACKGROUND_CONTEXT;
    const provider = this.#config.modelProvider ?? 'deepseek';
    const modelId = this.#config.modelId ?? 'deepseek-chat';

    const harness = await Harness.open(
      storage,
      {
        models,
        registry,
        onWake: this.#config.onWake,
        settings: {
          stream: { timeoutMs: turnTimeoutMs },
          afterFailedRun: 'withdraw',
          restartLimit: 3,
        },
      },
      context,
    );

    try {
      const root = await harness.root(context, {
        agent: {
          model: { provider, modelId },
          maxTurns,
        },
      });

      const requestId = `enrich:${request.pluginId}:${request.commitSha ?? 'head'}:${request.now ?? Date.now()}`;
      const prompt = [
        `Inspect and enrich plugin "${request.pluginId}" (commit: ${request.commitSha ?? 'latest'}).`,
        'Start by listing the repository root directory and reading README.md and manifest/source files, then call submit_plugin_insights.',
      ].join('\n');

      const submission = await root.submit(
        { type: 'input', content: prompt, requestId },
        context,
      );
      const settled = await submission.wait(context);

      if (!insightsSubmitted && settled.status !== 'done') {
        return {
          status: 'failed',
          toolCallsUsed,
          insightsSubmitted: false,
          translatedLangs,
          error: `Agent run ended with status=${settled.status}`,
        };
      }

      return {
        status: insightsSubmitted ? 'completed' : 'failed',
        toolCallsUsed,
        insightsSubmitted,
        translatedLangs,
        ...(insightsSubmitted ? {} : { error: 'Agent finished without calling submit_plugin_insights' }),
      };
    } finally {
      await harness.close(context);
    }
  }
}
