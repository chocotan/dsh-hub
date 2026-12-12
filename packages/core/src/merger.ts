import { buildSearchKey } from './search-key.js';
import { compareVersionsDesc, parseVersion, pickLatestVersion } from './semver.js';
import type {
  ConfigSchemaItem,
  InstallSnippets,
  OrigLang,
  PluginStatus,
  Runtime,
  SourceType,
} from './types.js';

export interface SourceVersionSnapshot {
  sourceType: SourceType;
  version: string;
  gitTag?: string | null;
  commitSha?: string | null;
  publishedAt: number;
  runtime: Runtime;
  harnessCompat?: string | null;
  packageVerified: boolean;
  installSnippets: InstallSnippets;
  configSchema?: ConfigSchemaItem[];
  dependencies?: string[];
  releaseNotes?: string | null;
  rawManifestJson?: string | null;
}

export interface SourcePluginSnapshot {
  sourceType: SourceType;
  externalId: string;
  externalUrl: string;
  etag?: string | null;
  displayName?: string;
  owner?: string | null;
  repo?: string | null;
  subpath?: string;
  githubRepoId?: number | null;
  repoUrl?: string | null;
  homepageUrl?: string | null;
  description?: string | null;
  license?: string | null;
  defaultBranch?: string;
  stars?: number;
  forks?: number;
  weeklyDownloads?: number;
  origLang?: OrigLang | null;
  lastCommitSha?: string | null;
  pushedAt?: number | null;
  status?: PluginStatus;
  rawMetaJson?: string | null;
  versions: SourceVersionSnapshot[];
}

export interface MergedVersionRecord {
  id: string;
  pluginId: string;
  version: string;
  semverNum: number;
  isPrerelease: boolean;
  gitTag: string | null;
  commitSha: string | null;
  publishedAt: number;
  runtime: Runtime;
  harnessCompat: string | null;
  packageVerified: boolean;
  installSnippets: InstallSnippets;
  configSchema: ConfigSchemaItem[] | null;
  dependencies: string[] | null;
  releaseNotes: string | null;
  rawManifestJson: string | null;
}

export interface MergedSourceRecord {
  sourceType: SourceType;
  externalId: string;
  externalUrl: string;
  etag: string | null;
  weeklyDownloads: number;
  rawMetaJson: string | null;
}

export interface MergedPluginSnapshot {
  id: string;
  slug: string;
  displayName: string;
  searchKey: string;
  owner: string | null;
  repo: string | null;
  subpath: string;
  githubRepoId: number | null;
  repoUrl: string | null;
  homepageUrl: string | null;
  description: string | null;
  license: string | null;
  defaultBranch: string;
  stars: number;
  forks: number;
  weeklyDownloads: number;
  origLang: OrigLang | null;
  latestVersion: string | null;
  latestPublishedAt: number | null;
  lastCommitSha: string | null;
  pushedAt: number | null;
  status: PluginStatus;
  sources: MergedSourceRecord[];
  versions: MergedVersionRecord[];
}

const DESCRIPTION_PRECEDENCE: Record<SourceType, number> = {
  github: 3,
  npm: 2,
  pypi: 2,
  'mcp-registry': 1,
};

const HOMEPAGE_PRECEDENCE: Record<SourceType, number> = {
  github: 3,
  npm: 2,
  pypi: 2,
  'mcp-registry': 1,
};

function cleanSubpath(subpath?: string): string {
  if (!subpath) return '';
  return subpath.replace(/^\/+|\/+$/g, '');
}

export function buildCanonicalPluginId(input: {
  owner?: string | null;
  repo?: string | null;
  subpath?: string;
  sourceType: SourceType;
  externalId: string;
}): { id: string; slug: string } {
  const sub = cleanSubpath(input.subpath);
  if (input.owner && input.repo) {
    const ownerLower = input.owner.toLowerCase();
    const repoLower = input.repo.toLowerCase();
    const id = sub
      ? `gh/${ownerLower}/${repoLower}/${sub.toLowerCase()}`
      : `gh/${ownerLower}/${repoLower}`;
    const slug = sub
      ? `${ownerLower}/${repoLower}/${sub.toLowerCase()}`
      : `${ownerLower}/${repoLower}`;
    return { id, slug };
  }

  const extLower = input.externalId.toLowerCase();
  if (input.sourceType === 'npm') {
    return { id: `npm/${extLower}`, slug: `npm/${extLower}` };
  }
  if (input.sourceType === 'pypi') {
    return { id: `pypi/${extLower}`, slug: `pypi/${extLower}` };
  }
  return { id: `${input.sourceType}/${extLower}`, slug: `${input.sourceType}/${extLower}` };
}

function pickByPrecedence<T>(
  snapshots: readonly SourcePluginSnapshot[],
  precedence: Record<SourceType, number>,
  extractor: (s: SourcePluginSnapshot) => T | null | undefined,
): T | null {
  let bestVal: T | null = null;
  let bestScore = -1;
  for (const snap of snapshots) {
    const val = extractor(snap);
    if (val == null || val === '') continue;
    const score = precedence[snap.sourceType] ?? 0;
    if (score > bestScore) {
      bestScore = score;
      bestVal = val;
    }
  }
  return bestVal;
}

/**
 * Merges multi-source snapshots into one canonical plugin entity following SPEC.md §4.1 Conflict Precedence Matrix:
 * - GitHub wins: repo_url, stars, forks, license, default_branch, last_commit_sha, pushed_at, release_notes
 * - npm / PyPI wins: package_verified, weekly_downloads (independent of stars), verified npx/uvx snippets
 * - Description: GitHub > npm/PyPI > MCP Registry
 * - Homepage: GitHub > npm/PyPI
 * - Versions: merged by normalized version preserving GitHub commit/tag/notes + registry install snippets
 */
export function mergePluginSnapshots(
  snapshots: readonly SourcePluginSnapshot[],
  overrideIdentity?: { id?: string; slug?: string },
): MergedPluginSnapshot {
  if (snapshots.length === 0) {
    throw new Error('Cannot merge empty snapshots list');
  }

  const gh = snapshots.find((s) => s.sourceType === 'github');
  const npm = snapshots.find((s) => s.sourceType === 'npm');
  const pypi = snapshots.find((s) => s.sourceType === 'pypi');
  const primary = gh ?? npm ?? pypi ?? snapshots[0]!;

  const owner = gh?.owner ?? snapshots.find((s) => s.owner)?.owner ?? null;
  const repo = gh?.repo ?? snapshots.find((s) => s.repo)?.repo ?? null;
  const subpath = cleanSubpath(
    gh?.subpath ?? snapshots.find((s) => s.subpath)?.subpath ?? '',
  );

  const canonical = buildCanonicalPluginId({
    owner,
    repo,
    subpath,
    sourceType: primary.sourceType,
    externalId: primary.externalId,
  });

  const id = overrideIdentity?.id ?? canonical.id;
  const slug = overrideIdentity?.slug ?? canonical.slug;

  const displayName =
    npm?.displayName ??
    pypi?.displayName ??
    gh?.displayName ??
    (subpath ? subpath.split('/').pop() : null) ??
    repo ??
    primary.externalId;

  // Weekly downloads aggregated independently across package registries (never overwrites stars)
  const weeklyDownloads = snapshots
    .filter((s) => s.sourceType === 'npm' || s.sourceType === 'pypi')
    .reduce((sum, s) => sum + (s.weeklyDownloads ?? 0), 0);

  const sources: MergedSourceRecord[] = [];
  const seenSourceKeys = new Set<string>();
  for (const snap of snapshots) {
    const extId =
      snap.sourceType === 'github' && subpath && !snap.externalId.includes('#')
        ? `${snap.externalId}#${subpath}`
        : snap.externalId;
    const key = `${snap.sourceType}:${extId.toLowerCase()}`;
    if (seenSourceKeys.has(key)) continue;
    seenSourceKeys.add(key);
    sources.push({
      sourceType: snap.sourceType,
      externalId: extId,
      externalUrl: snap.externalUrl,
      etag: snap.etag ?? null,
      weeklyDownloads: snap.weeklyDownloads ?? 0,
      rawMetaJson: snap.rawMetaJson ?? null,
    });
  }

  // Merge versions by normalized version string
  const versionMap = new Map<string, MergedVersionRecord>();
  for (const snap of snapshots) {
    for (const v of snap.versions) {
      const parsed = parseVersion(v.version);
      const norm = parsed.normalized;
      const existing = versionMap.get(norm);

      if (!existing) {
        versionMap.set(norm, {
          id: `${id}@${norm}`,
          pluginId: id,
          version: norm,
          semverNum: parsed.semverNum,
          isPrerelease: parsed.isPrerelease,
          gitTag: v.gitTag ?? null,
          commitSha: v.commitSha ?? null,
          publishedAt: v.publishedAt,
          runtime: v.runtime,
          harnessCompat: v.harnessCompat ?? null,
          packageVerified: v.packageVerified,
          installSnippets: { ...v.installSnippets },
          configSchema: v.configSchema ?? null,
          dependencies: v.dependencies ?? null,
          releaseNotes: v.releaseNotes ?? null,
          rawManifestJson: v.rawManifestJson ?? null,
        });
        continue;
      }

      const isFromGh = v.sourceType === 'github';
      const isFromRegistry = v.sourceType === 'npm' || v.sourceType === 'pypi';

      // GitHub wins for git_tag, commit_sha, release_notes
      if (isFromGh) {
        if (v.gitTag) existing.gitTag = v.gitTag;
        if (v.commitSha) existing.commitSha = v.commitSha;
        if (v.releaseNotes) existing.releaseNotes = v.releaseNotes;
      } else {
        if (!existing.gitTag && v.gitTag) existing.gitTag = v.gitTag;
        if (!existing.commitSha && v.commitSha) existing.commitSha = v.commitSha;
        if (!existing.releaseNotes && v.releaseNotes) existing.releaseNotes = v.releaseNotes;
      }

      // Package registry wins for packageVerified and verified npx/uvx snippets
      if (isFromRegistry && v.packageVerified) {
        existing.packageVerified = true;
      } else {
        existing.packageVerified = existing.packageVerified || v.packageVerified;
      }

      existing.installSnippets = {
        ...existing.installSnippets,
        ...v.installSnippets,
        // Preserve registry-verified DSH CLI / npx / uvx over unverified GitHub guess
        ...(isFromRegistry && v.installSnippets.cli ? { cli: v.installSnippets.cli } : {}),
        ...(isFromRegistry && v.installSnippets.npx ? { npx: v.installSnippets.npx } : {}),
        ...(isFromRegistry && v.installSnippets.uvx ? { uvx: v.installSnippets.uvx } : {}),
      };

      if (existing.runtime === 'unknown' && v.runtime !== 'unknown') {
        existing.runtime = v.runtime;
      }
      if (!existing.harnessCompat && v.harnessCompat) {
        existing.harnessCompat = v.harnessCompat;
      }
      if ((!existing.configSchema || existing.configSchema.length === 0) && v.configSchema?.length) {
        existing.configSchema = v.configSchema;
      }
      if ((!existing.dependencies || existing.dependencies.length === 0) && v.dependencies?.length) {
        existing.dependencies = v.dependencies;
      }
      if (!existing.rawManifestJson && v.rawManifestJson) {
        existing.rawManifestJson = v.rawManifestJson;
      }
      if (v.publishedAt > existing.publishedAt) {
        existing.publishedAt = v.publishedAt;
      }
    }
  }

  const mergedVersions = Array.from(versionMap.values()).sort(compareVersionsDesc);
  const latest = pickLatestVersion(mergedVersions);

  const searchKey = buildSearchKey({
    displayName,
    slug,
    owner,
    repo,
    externalIds: sources.map((s) => s.externalId),
  });

  return {
    id,
    slug,
    displayName,
    searchKey,
    owner,
    repo,
    subpath,
    githubRepoId: gh?.githubRepoId ?? null,
    repoUrl:
      gh?.repoUrl ??
      (owner && repo ? `https://github.com/${owner}/${repo}` : null),
    homepageUrl: pickByPrecedence(snapshots, HOMEPAGE_PRECEDENCE, (s) => s.homepageUrl),
    description: pickByPrecedence(snapshots, DESCRIPTION_PRECEDENCE, (s) => s.description),
    license: gh?.license ?? snapshots.find((s) => s.license)?.license ?? null,
    defaultBranch: gh?.defaultBranch ?? 'main',
    stars: gh?.stars ?? 0,
    forks: gh?.forks ?? 0,
    weeklyDownloads,
    origLang: gh?.origLang ?? snapshots.find((s) => s.origLang)?.origLang ?? null,
    latestVersion: latest?.version ?? null,
    latestPublishedAt: latest?.publishedAt ?? null,
    lastCommitSha: gh?.lastCommitSha ?? null,
    pushedAt: gh?.pushedAt ?? null,
    status: gh?.status ?? primary.status ?? 'active',
    sources,
    versions: mergedVersions,
  };
}
