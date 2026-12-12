import { z } from 'zod';

export const SOURCE_TYPES = ['github', 'npm', 'pypi', 'mcp-registry'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const RUNTIMES = [
  'node',
  'python',
  'binary',
  'mcp-http',
  'mcp-sse',
  'docker',
  'unknown',
] as const;
export type Runtime = (typeof RUNTIMES)[number];

export const CATEGORIES = [
  'agi',
  'ui',
  'usage',
  'theme',
  'model',
  'identity',
  'session',
  'memory',
  'tools',
  'wsl',
  'browser',
  'vision',
  'voice',
  'docs',
  'skill',
  'workflow',
  'git',
  'notify',
  'dev',
  'security',
  'remote',
  'market',
  'fun',
  // Legacy / broad compatibility categories
  'coding',
  'devops',
  'database',
  'search',
  'filesystem',
  'productivity',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const SECURITY_LEVELS = ['low', 'medium', 'high'] as const;
export type SecurityLevel = (typeof SECURITY_LEVELS)[number];

export const PLUGIN_STATUSES = ['active', 'archived', 'unreachable', 'blocked'] as const;
export type PluginStatus = (typeof PLUGIN_STATUSES)[number];

export const AI_STATUSES = ['pending', 'running', 'ready', 'failed'] as const;
export type AiStatus = (typeof AI_STATUSES)[number];

export const ENRICHMENT_SOURCES = ['cloud-agent', 'local-agent'] as const;
export type EnrichmentSource = (typeof ENRICHMENT_SOURCES)[number];

export const README_LANGS = ['zh-CN', 'en', 'ja'] as const;
export type ReadmeLang = (typeof README_LANGS)[number];

export const ORIG_LANGS = ['zh-CN', 'en', 'ja', 'other'] as const;
export type OrigLang = (typeof ORIG_LANGS)[number];

export const UI_LOCALES = ['en', 'zh', 'ja'] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export const SEED_TYPES = [
  'awesome-list',
  'dsh-catalog',
  'mcp-registry',
  'github-topic',
  'github-keyword',
  'github-code',
  'npm-keyword',
  'npm-search',
  'pypi-keyword',
] as const;
export type SeedType = (typeof SEED_TYPES)[number];

export const PRIORITY = {
  USER_SUBMIT: 100,
  HIGH_STARS: 50,
  NORMAL: 10,
} as const;

export const InstallSnippetsSchema = z.object({
  cli: z.string().min(1).optional(),
  tgz: z.string().min(1).optional(),
  npx: z.string().min(1).optional(),
  uvx: z.string().min(1).optional(),
  mcp_json: z.string().min(1).optional(),
  git: z.string().min(1).optional(),
});
export type InstallSnippets = z.infer<typeof InstallSnippetsSchema>;

export const ConfigSchemaItemSchema = z.object({
  key: z.string().min(1),
  required: z.boolean().default(false),
  default: z.string().nullable().optional(),
  description: z.string().default(''),
});
export type ConfigSchemaItem = z.infer<typeof ConfigSchemaItemSchema>;

export const UseCaseSchema = z.object({
  title_zh: z.string().min(1),
  title_en: z.string().min(1),
  desc_zh: z.string().min(1),
  desc_en: z.string().min(1),
});
export type UseCase = z.infer<typeof UseCaseSchema>;

export const CapabilitySchema = z.object({
  tool_name: z.string().min(1),
  desc_zh: z.string().min(1),
  desc_en: z.string().min(1),
});
export type Capability = z.infer<typeof CapabilitySchema>;

export const PluginInsightsPayloadSchema = z.object({
  category: z.enum(CATEGORIES),
  tags: z.array(z.string().min(1).max(40)).max(6),
  tldr_zh: z.string().min(1).max(160),
  tldr_en: z.string().min(1).max(240),
  tldr_ja: z.string().min(1).max(240).optional(),
  overview_zh: z.string().min(1).max(8000).optional(),
  overview_en: z.string().min(1).max(8000).optional(),
  overview_ja: z.string().min(1).max(8000).optional(),
  use_cases: z.array(UseCaseSchema).min(1).max(6),
  capabilities: z.array(CapabilitySchema).max(50),
  security_level: z.enum(SECURITY_LEVELS),
  permissions: z.array(z.string().min(1)).max(20),
  security_note_zh: z.string().min(1),
  security_note_en: z.string().min(1),
  inferred_runtime: z.enum(RUNTIMES).nullable().optional(),
  inferred_install: InstallSnippetsSchema.nullable().optional(),
});
export type PluginInsightsPayload = z.infer<typeof PluginInsightsPayloadSchema>;

export const SubmitRequestSchema = z.object({
  target: z.string().trim().min(2).max(256),
  source_hint: z.enum(['github', 'npm', 'pypi']).optional(),
  turnstile_token: z.string().min(1),
});
export type SubmitRequest = z.infer<typeof SubmitRequestSchema>;

export const SearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  category: z.enum(CATEGORIES).optional(),
  runtime: z.enum(RUNTIMES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

export const IngestPluginSchema = z.object({
  id: z.string().min(2).max(256),
  slug: z.string().min(2).max(256),
  display_name: z.string().min(1).max(160),
  owner: z.string().nullable().optional(),
  repo: z.string().nullable().optional(),
  subpath: z.string().default(''),
  github_repo_id: z.number().int().positive().nullable().optional(),
  repo_url: z.string().url().nullable().optional(),
  homepage_url: z.string().url().nullable().optional(),
  description: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
  default_branch: z.string().default('main'),
  stars: z.number().int().min(0).default(0),
  forks: z.number().int().min(0).default(0),
  weekly_downloads: z.number().int().min(0).default(0),
  orig_lang: z.enum(ORIG_LANGS).nullable().optional(),
  latest_version: z.string().nullable().optional(),
  latest_published_at: z.number().int().nullable().optional(),
  last_commit_sha: z.string().nullable().optional(),
  pushed_at: z.number().int().nullable().optional(),
  priority: z.number().int().min(0).max(1000).optional(),
  status: z.enum(PLUGIN_STATUSES).default('active'),
});

export const IngestSourceSchema = z.object({
  source_type: z.enum(SOURCE_TYPES),
  external_id: z.string().min(1),
  external_url: z.string().url(),
  etag: z.string().nullable().optional(),
  weekly_downloads: z.number().int().min(0).default(0),
  raw_meta_json: z.string().nullable().optional(),
});

export const IngestVersionSchema = z.object({
  version: z.string().min(1),
  git_tag: z.string().nullable().optional(),
  commit_sha: z.string().nullable().optional(),
  published_at: z.number().int(),
  runtime: z.enum(RUNTIMES),
  harness_compat: z.string().nullable().optional(),
  package_verified: z.boolean().default(false),
  install_snippets: InstallSnippetsSchema,
  config_schema: z.array(ConfigSchemaItemSchema).optional(),
  dependencies: z.array(z.string()).optional(),
  release_notes: z.string().nullable().optional(),
  raw_manifest_json: z.string().nullable().optional(),
});

export const IngestReadmeSchema = z.object({
  lang: z.enum(README_LANGS),
  source_sha256: z.string().min(8),
  content_md: z.string(),
  is_translated: z.boolean().default(false),
});

export const IngestRequestSchema = z.object({
  plugin: IngestPluginSchema,
  sources: z.array(IngestSourceSchema).optional(),
  versions: z.array(IngestVersionSchema).optional(),
  insights: PluginInsightsPayloadSchema.extend({
    context_hash: z.string().min(8),
    audited_commit_sha: z.string().nullable().optional(),
    prompt_version: z.string().default('local-v1'),
  }).optional(),
  readmes: z.array(IngestReadmeSchema).optional(),
  expected_commit_sha: z.string().optional(),
  expected_updated_at: z.number().int().optional(),
  force: z.boolean().default(false),
});
export type IngestRequest = z.infer<typeof IngestRequestSchema>;

export const AdminBlockRequestSchema = z.object({
  plugin_id: z.string().min(1),
  reason: z.string().max(500).optional(),
});

export const AdminReenrichRequestSchema = z.object({
  plugin_id: z.string().min(1),
  force: z.boolean().default(true),
});

export interface NormalizedManifest {
  tier: 1 | 2 | 3 | 4;
  isDshBundle?: boolean;
  dshPlatform?: string;
  sourceFile?: string;
  name?: string;
  version?: string;
  runtime: Runtime;
  harnessCompat?: string;
  packageVerified: boolean;
  installSnippets: InstallSnippets;
  configSchema: ConfigSchemaItem[];
  dependencies: string[];
  rawManifest?: unknown;
}

export interface SyncQueueMessage {
  pluginId: string;
  sourceType: SourceType;
  externalId: string;
  subpath?: string;
  priority: number;
  force?: boolean;
  enqueuedAt: number;
}

export interface EnrichQueueMessage {
  pluginId: string;
  commitSha?: string | null;
  contextHash?: string;
  priority: number;
  force?: boolean;
  enqueuedAt: number;
}

export interface PluginSummary {
  id: string;
  slug: string;
  display_name: string;
  owner: string | null;
  repo: string | null;
  subpath: string;
  default_branch: string;
  description: string | null;
  license: string | null;
  stars: number;
  forks: number;
  weekly_downloads: number;
  latest_version: string | null;
  latest_published_at: number | null;
  created_at: number;
  ai_status: AiStatus;
  category: Category | null;
  tags: string[];
  tldr_zh: string | null;
  tldr_en: string | null;
  tldr_ja: string | null;
  security_level: SecurityLevel | null;
  permissions: string[];
  runtime: Runtime | null;
  npm_package_name: string | null;
  cli_command: string | null;
  repo_url?: string | null;
  harness_compat?: string | null;
  has_overview?: boolean;
}
