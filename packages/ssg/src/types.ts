import type { Capability, Category, ConfigSchemaItem, ReadmeLang, Runtime } from '@dsh/core';

export interface SsgSourceRecord {
  sourceType: string;
  externalId: string;
  externalUrl: string;
}

export interface SsgVersionRecord {
  version: string;
  semverNum: number;
  isPrerelease: boolean;
  publishedAt: number | null;
  runtime: Runtime;
  harnessCompat: string | null;
  packageVerified: boolean;
  installSnippets: Record<string, string>;
  configSchema: ConfigSchemaItem[];
  releaseNotes: string | null;
}

export interface SsgReadmeRecord {
  lang: ReadmeLang;
  contentMd: string;
  isTranslated: boolean;
  updatedAt: number;
}

export interface SsgInsightRecord {
  promptVersion: string;
  category: Category;
  tags: string[];
  tldrZh: string;
  tldrEn: string;
  tldrJa: string | null;
  overviewZh: string | null;
  overviewEn: string | null;
  overviewJa: string | null;
  capabilities: Capability[];
  updatedAt: number;
}

export interface SsgPluginRecord {
  id: string;
  slug: string;
  displayName: string;
  searchKey: string;
  owner: string | null;
  repo: string | null;
  subpath: string;
  repoUrl: string | null;
  description: string | null;
  license: string | null;
  defaultBranch: string;
  stars: number;
  forks: number;
  weeklyDownloads: number;
  latestVersion: string | null;
  latestPublishedAt: number | null;
  aiStatus: string;
  createdAt: number;
  updatedAt: number;
  npmPackageName: string | null;
  npmUrl: string | null;
  githubUrl: string | null;
  category: Category;
  hasEditorialOverview: boolean;
  isIndexable: boolean;
  sources: SsgSourceRecord[];
  versions: SsgVersionRecord[];
  insights: SsgInsightRecord | null;
  readmes: Partial<Record<ReadmeLang, SsgReadmeRecord>>;
}

export interface CategoryStat {
  category: Category;
  count: number;
}

export interface SsgCatalogData {
  plugins: SsgPluginRecord[];
  categories: CategoryStat[];
  byCategory: Map<Category, SsgPluginRecord[]>;
  totalActive: number;
  indexableCount: number;
  editorialOverviewCount: number;
  generatedAtIso: string;
}

/**
 * Minified client-side catalog entry emitted into `/data/catalog.<lang>.json`
 * and `/data/cat/<category>.json` for instant zero-backend search/sort/filter.
 */
export interface CompactCatalogItem {
  /** slug */
  s: string;
  /** display name */
  n: string;
  /** localized 1-line description */
  d: string;
  /** primary category */
  c: Category;
  /** GitHub stars */
  st: number;
  /** npm weekly downloads */
  dl: number;
  /** npm package name (optional) */
  npm?: string;
  /** GitHub owner/repo (optional) */
  gh?: string;
  /** subpath (optional) */
  sub?: string;
  /** latest version (optional) */
  v?: string;
  /** default branch (optional if not 'main') */
  br?: string;
  /** published unix timestamp */
  p?: number;
  /** tags */
  t?: string[];
  /** has v3-editorial overview (1 = yes) */
  ov?: 1;
}

export interface BuildSummary {
  totalPlugins: number;
  indexablePlugins: number;
  editorialOverviews: number;
  filesWritten: number;
  totalBytes: number;
  durationMs: number;
  cssFile: string;
  catalogEnBytes: number;
  catalogZhBytes: number;
}
