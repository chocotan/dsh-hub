import {
  parseVersion,
  sniffPluginManifest,
  type OrigLang,
  type SourcePluginSnapshot,
  type SourceVersionSnapshot,
} from '@dsh/core';
import {
  checkGitHubRateLimit,
  fetchWithTimeout,
  PermanentSourceError,
  TransientSourceError,
} from '../http.js';
import type {
  DiscoveredCandidate,
  SourceAdapter,
  SourceFetchContext,
  SourceFetchResult,
} from './types.js';

const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const GITHUB_REST_BASE = 'https://api.github.com';

const REPO_GRAPHQL_QUERY = `
query RepoSync($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    databaseId
    name
    owner { login }
    url
    homepageUrl
    description
    stargazerCount
    forkCount
    isArchived
    isFork
    pushedAt
    licenseInfo { spdxId }
    defaultBranchRef {
      name
      target {
        ... on Commit { oid }
      }
    }
    releases(first: 10, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes {
        tagName
        isPrerelease
        isDraft
        publishedAt
        createdAt
        description
        tagCommit { oid }
      }
    }
    refs(refPrefix: "refs/tags/", first: 10, orderBy: { field: TAG_COMMIT_DATE, direction: DESC }) {
      nodes {
        name
        target {
          __typename
          ... on Commit {
            oid
            committedDate
          }
          ... on Tag {
            tagger { date }
            target {
              ... on Commit {
                oid
                committedDate
              }
            }
          }
        }
      }
    }
  }
}
`;

interface GraphQLRepoResponse {
  data?: {
    repository?: {
      databaseId: number;
      name: string;
      owner: { login: string };
      url: string;
      homepageUrl?: string | null;
      description?: string | null;
      stargazerCount: number;
      forkCount: number;
      isArchived: boolean;
      isFork: boolean;
      pushedAt?: string | null;
      licenseInfo?: { spdxId?: string | null } | null;
      defaultBranchRef?: {
        name: string;
        target?: { oid?: string };
      } | null;
      releases?: {
        nodes?: Array<{
          tagName: string;
          isPrerelease: boolean;
          isDraft: boolean;
          publishedAt?: string | null;
          createdAt?: string | null;
          description?: string | null;
          tagCommit?: { oid?: string | null } | null;
        }>;
      };
      refs?: {
        nodes?: Array<{
          name: string;
          target?: {
            __typename?: string;
            oid?: string;
            committedDate?: string;
            tagger?: { date?: string };
            target?: { oid?: string; committedDate?: string };
          };
        }>;
      };
    } | null;
  };
  errors?: Array<{ message: string; type?: string }>;
}

const MANIFEST_FILENAMES = new Set([
  'deepseek-plugin.json',
  'plugin.json',
  'manifest.json',
  'manifest.yaml',
  'manifest.yml',
  'mcp.json',
  'smithery.yaml',
  'smithery.yml',
  'server.json',
  'package.json',
  'pyproject.toml',
  'readme.md',
  'readme.rst',
]);

function toUnixSec(iso?: string | null): number {
  if (!iso) return Math.floor(Date.now() / 1000);
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? Math.floor(Date.now() / 1000) : Math.floor(ms / 1000);
}

export function detectReadmeLanguage(text: string): OrigLang {
  const sample = text.slice(0, 3000);
  const hiraganaKatakana = (sample.match(/[\u3040-\u30ff]/g) ?? []).length;
  if (hiraganaKatakana >= 12) return 'ja';
  const cjk = (sample.match(/[\u4e00-\u9fff]/g) ?? []).length;
  if (cjk >= 20) return 'zh-CN';
  const latin = (sample.match(/[A-Za-z]/g) ?? []).length;
  if (latin >= 30) return 'en';
  return 'other';
}

function splitOwnerRepoSubpath(externalId: string, ctxSubpath?: string): {
  owner: string;
  repo: string;
  subpath: string;
} {
  const [repoPart, hashSubpath] = externalId.split('#');
  const [owner, repo] = (repoPart ?? '').split('/');
  if (!owner || !repo) {
    throw new PermanentSourceError(`Invalid GitHub externalId: ${externalId}`, 400);
  }
  const subpath = (ctxSubpath ?? hashSubpath ?? '').replace(/^\/+|\/+$/g, '');
  return { owner, repo, subpath };
}

export class GitHubSourceAdapter implements SourceAdapter {
  readonly sourceType = 'github' as const;

  #headers(token?: string): Record<string, string> {
    const h: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }

  async #fetchDirectoryTree(
    owner: string,
    repo: string,
    ref: string,
    subpath: string,
    ctx: SourceFetchContext,
  ): Promise<Array<{ path: string; type: 'blob' | 'tree'; sha: string }>> {
    // Non-recursive root tree fetch first (SPEC.md §4.1), then targeted subpath if needed
    const treeRef = subpath ? `${encodeURIComponent(ref)}:${subpath}` : encodeURIComponent(ref);
    const url = `${GITHUB_REST_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${treeRef}`;
    const res = await fetchWithTimeout(
      url,
      { headers: this.#headers(ctx.githubToken) },
      { fetchFn: ctx.fetchFn },
    );
    checkGitHubRateLimit(res);
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new TransientSourceError(`GitHub tree fetch failed (${res.status})`, res.status);
    }
    const body = (await res.json()) as {
      tree?: Array<{ path: string; type: 'blob' | 'tree'; sha: string }>;
    };
    return body.tree ?? [];
  }

  async #fetchRawFile(
    owner: string,
    repo: string,
    branch: string,
    filePath: string,
    ctx: SourceFetchContext,
  ): Promise<string | null> {
    const cleanPath = filePath.replace(/^\/+/, '');
    const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${cleanPath}`;
    const res = await fetchWithTimeout(
      url,
      { headers: ctx.githubToken ? { Authorization: `Bearer ${ctx.githubToken}` } : {} },
      { fetchFn: ctx.fetchFn },
    );
    if (res.status === 404) return null;
    if (!res.ok) return null;
    return res.text();
  }

  async listRepoDir(
    owner: string,
    repo: string,
    branch: string,
    path: string,
    ctx: SourceFetchContext,
  ): Promise<Array<{ name: string; type: 'file' | 'dir' }>> {
    const tree = await this.#fetchDirectoryTree(owner, repo, branch, path, ctx);
    return tree.map((item) => ({
      name: item.path,
      type: item.type === 'tree' ? 'dir' : 'file',
    }));
  }

  async readRepoFile(
    owner: string,
    repo: string,
    branch: string,
    path: string,
    ctx: SourceFetchContext,
  ): Promise<string | null> {
    return this.#fetchRawFile(owner, repo, branch, path, ctx);
  }

  async fetchSnapshot(externalId: string, ctx: SourceFetchContext): Promise<SourceFetchResult> {
    const { owner, repo, subpath } = splitOwnerRepoSubpath(externalId, ctx.subpath);

    const gqlRes = await fetchWithTimeout(
      GITHUB_GRAPHQL_URL,
      {
        method: 'POST',
        headers: {
          ...this.#headers(ctx.githubToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: REPO_GRAPHQL_QUERY,
          variables: { owner, name: repo },
        }),
      },
      { fetchFn: ctx.fetchFn },
    );

    checkGitHubRateLimit(gqlRes);
    if (gqlRes.status === 401) {
      throw new PermanentSourceError('GitHub token unauthorized (401)', 401);
    }
    if (!gqlRes.ok) {
      throw new TransientSourceError(`GitHub GraphQL error (${gqlRes.status})`, gqlRes.status);
    }

    const gqlBody = (await gqlRes.json()) as GraphQLRepoResponse;
    if (gqlBody.errors?.some((e) => e.type === 'NOT_FOUND')) {
      throw new PermanentSourceError(`GitHub repo not found: ${owner}/${repo}`, 404);
    }

    const repoData = gqlBody.data?.repository;
    if (!repoData) {
      throw new PermanentSourceError(`GitHub repo unreachable: ${owner}/${repo}`, 404);
    }

    const defaultBranch = repoData.defaultBranchRef?.name ?? 'main';
    const headSha = repoData.defaultBranchRef?.target?.oid ?? null;
    const pushedAt = repoData.pushedAt ? toUnixSec(repoData.pushedAt) : null;
    const actualOwner = repoData.owner.login;
    const actualRepo = repoData.name;
    const canonicalExtId = subpath ? `${actualOwner}/${actualRepo}#${subpath}` : `${actualOwner}/${actualRepo}`;

    // Incremental short-circuit: skip tree & manifest fetches if pushedAt & commit SHA are unchanged
    if (
      ctx.existingPushedAt != null &&
      pushedAt != null &&
      ctx.existingPushedAt === pushedAt &&
      ctx.existingCommitSha &&
      headSha &&
      ctx.existingCommitSha === headSha
    ) {
      const lightSnapshot: SourcePluginSnapshot = {
        sourceType: 'github',
        externalId: canonicalExtId,
        externalUrl: repoData.url,
        displayName: subpath ? subpath.split('/').pop() : actualRepo,
        owner: actualOwner,
        repo: actualRepo,
        subpath,
        githubRepoId: repoData.databaseId,
        repoUrl: repoData.url,
        homepageUrl: repoData.homepageUrl ?? null,
        description: repoData.description ?? null,
        license: repoData.licenseInfo?.spdxId ?? null,
        defaultBranch,
        stars: repoData.stargazerCount,
        forks: repoData.forkCount,
        lastCommitSha: headSha,
        pushedAt,
        status: repoData.isArchived ? 'archived' : 'active',
        versions: [],
      };
      return { shortCircuited: true, snapshot: lightSnapshot };
    }

    // Fetch non-recursive tree for plugin root (or subpath)
    const treeEntries = await this.#fetchDirectoryTree(
      actualOwner,
      actualRepo,
      headSha ?? defaultBranch,
      subpath,
      ctx,
    );

    const filesMap: Record<string, string> = {};
    const wantedFiles = treeEntries.filter(
      (e) => e.type === 'blob' && MANIFEST_FILENAMES.has(e.path.toLowerCase()),
    );

    await Promise.all(
      wantedFiles.map(async (entry) => {
        const fullPath = subpath ? `${subpath}/${entry.path}` : entry.path;
        const content = await this.#fetchRawFile(
          actualOwner,
          actualRepo,
          headSha ?? defaultBranch,
          fullPath,
          ctx,
        );
        if (content !== null) {
          filesMap[entry.path] = content;
        }
      }),
    );

    const manifest = await sniffPluginManifest({
      files: filesMap,
      repoUrl: repoData.url,
      defaultBranch,
      verifyPackage: ctx.verifyPackage,
    });

    if (ctx.requireDshBundle && !manifest.isDshBundle) {
      throw new PermanentSourceError(
        `GitHub repo "${actualOwner}/${actualRepo}" does not declare a dsh.bundle manifest`,
        422,
      );
    }

    const readmeEntry = Object.entries(filesMap).find(([name]) =>
      name.toLowerCase().startsWith('readme'),
    );
    const readmeMd = readmeEntry?.[1] ?? null;
    const origLang = readmeMd ? detectReadmeLanguage(readmeMd) : null;

    // Resolve versions: Releases -> Tags -> Manifest version -> 0.0.0-sha.<7>
    const versions: SourceVersionSnapshot[] = [];
    const releases = (repoData.releases?.nodes ?? []).filter((r) => !r.isDraft);

    if (releases.length > 0) {
      for (const rel of releases) {
        const parsed = parseVersion(rel.tagName);
        versions.push({
          sourceType: 'github',
          version: parsed.normalized,
          gitTag: rel.tagName,
          commitSha: rel.tagCommit?.oid ?? headSha,
          publishedAt: toUnixSec(rel.publishedAt ?? rel.createdAt),
          runtime: manifest.runtime,
          harnessCompat: manifest.harnessCompat ?? null,
          packageVerified: manifest.packageVerified,
          installSnippets: manifest.installSnippets,
          configSchema: manifest.configSchema,
          dependencies: manifest.dependencies,
          releaseNotes: rel.description ?? null,
          rawManifestJson: manifest.rawManifest ? JSON.stringify(manifest.rawManifest) : null,
        });
      }
    } else {
      const tags = repoData.refs?.nodes ?? [];
      if (tags.length > 0) {
        for (const tag of tags) {
          const parsed = parseVersion(tag.name);
          const commitSha =
            tag.target?.oid ?? tag.target?.target?.oid ?? headSha ?? null;
          const dateStr =
            tag.target?.committedDate ??
            tag.target?.tagger?.date ??
            tag.target?.target?.committedDate ??
            repoData.pushedAt;
          versions.push({
            sourceType: 'github',
            version: parsed.normalized,
            gitTag: tag.name,
            commitSha,
            publishedAt: toUnixSec(dateStr),
            runtime: manifest.runtime,
            harnessCompat: manifest.harnessCompat ?? null,
            packageVerified: manifest.packageVerified,
            installSnippets: manifest.installSnippets,
            configSchema: manifest.configSchema,
            dependencies: manifest.dependencies,
            rawManifestJson: manifest.rawManifest ? JSON.stringify(manifest.rawManifest) : null,
          });
        }
      } else {
        const fallbackVer =
          manifest.version ??
          (headSha ? `0.0.0-sha.${headSha.slice(0, 7)}` : '0.0.0');
        versions.push({
          sourceType: 'github',
          version: parseVersion(fallbackVer).normalized,
          gitTag: null,
          commitSha: headSha,
          publishedAt: pushedAt ?? Math.floor(Date.now() / 1000),
          runtime: manifest.runtime,
          harnessCompat: manifest.harnessCompat ?? null,
          packageVerified: manifest.packageVerified,
          installSnippets: manifest.installSnippets,
          configSchema: manifest.configSchema,
          dependencies: manifest.dependencies,
          rawManifestJson: manifest.rawManifest ? JSON.stringify(manifest.rawManifest) : null,
        });
      }
    }

    // Extract companion npm / PyPI package links from sniffed manifests for cross-source merge
    const linkedPackages: Array<{ sourceType: 'npm' | 'pypi'; externalId: string }> = [];
    if (manifest.runtime === 'node' && manifest.name && manifest.sourceFile?.toLowerCase() === 'package.json') {
      const raw = manifest.rawManifest as Record<string, unknown> | undefined;
      if (raw && raw.private !== true) {
        linkedPackages.push({ sourceType: 'npm', externalId: manifest.name });
      }
    } else if (
      manifest.runtime === 'python' &&
      manifest.name &&
      manifest.sourceFile?.toLowerCase() === 'pyproject.toml'
    ) {
      linkedPackages.push({ sourceType: 'pypi', externalId: manifest.name });
    }

    const snapshot: SourcePluginSnapshot = {
      sourceType: 'github',
      externalId: canonicalExtId,
      externalUrl: repoData.url,
      displayName: manifest.name ?? (subpath ? subpath.split('/').pop() : actualRepo) ?? actualRepo,
      owner: actualOwner,
      repo: actualRepo,
      subpath,
      githubRepoId: repoData.databaseId,
      repoUrl: repoData.url,
      homepageUrl: repoData.homepageUrl ?? null,
      description: repoData.description ?? null,
      license: repoData.licenseInfo?.spdxId ?? null,
      defaultBranch,
      stars: repoData.stargazerCount,
      forks: repoData.forkCount,
      origLang,
      lastCommitSha: headSha,
      pushedAt,
      status: repoData.isArchived ? 'archived' : 'active',
      rawMetaJson: JSON.stringify({
        databaseId: repoData.databaseId,
        isFork: repoData.isFork,
        tier: manifest.tier,
        sourceFile: manifest.sourceFile,
      }),
      versions,
    };

    return { snapshot, linkedPackages, readmeMd };
  }

  async discoverByTopic(
    topic: string,
    ctx: SourceFetchContext,
    options: { minStars?: number; pushedSince?: string } = {},
  ): Promise<DiscoveredCandidate[]> {
    const minStars = options.minStars ?? 0;
    const pushedClause = options.pushedSince ? ` pushed:>=${options.pushedSince}` : '';
    const starsClause = minStars > 0 ? ` stars:>=${minStars}` : '';
    const rawQuery = `topic:${topic} fork:false archived:false${starsClause}${pushedClause}`;
    return this.discoverByKeyword(rawQuery, ctx);
  }

  async discoverByKeyword(
    rawQuery: string,
    ctx: SourceFetchContext,
    options: { pushedSince?: string } = {},
  ): Promise<DiscoveredCandidate[]> {
    const pushedClause =
      options.pushedSince && !rawQuery.includes('pushed:')
        ? ` pushed:>=${options.pushedSince}`
        : '';
    const baseFilter = rawQuery.includes('fork:') ? '' : ' fork:false archived:false';
    const q = encodeURIComponent(`${rawQuery}${baseFilter}${pushedClause}`);
    const url = `${GITHUB_REST_BASE}/search/repositories?q=${q}&sort=updated&order=desc&per_page=50`;
    const res = await fetchWithTimeout(
      url,
      { headers: this.#headers(ctx.githubToken) },
      { fetchFn: ctx.fetchFn },
    );
    checkGitHubRateLimit(res);
    if (!res.ok) return [];

    const body = (await res.json()) as {
      items?: Array<{
        full_name: string;
        stargazers_count: number;
        archived: boolean;
        fork: boolean;
        size: number;
      }>;
    };

    return (body.items ?? [])
      .filter((r) => !r.archived && !r.fork && r.size > 0)
      .map((r) => ({
        sourceType: 'github' as const,
        externalId: r.full_name,
        starsHint: r.stargazers_count,
      }));
  }

  /**
   * GitHub Code Search (`filename:cordis.patch.yml` / `package.json dsh.bundle`)
   * catches wild DSH plugins whose authors omit `dsh-plugin` topics or repo naming conventions.
   * Also extracts monorepo subpaths directly from matched file paths.
   * Requires GITHUB_TOKEN (GitHub Code Search API rejects unauthenticated calls).
   */
  async discoverByCodeSearch(
    codeQuery: string,
    ctx: SourceFetchContext,
    options: { perPage?: number } = {},
  ): Promise<DiscoveredCandidate[]> {
    if (!ctx.githubToken) return [];
    const perPage = Math.min(Math.max(1, options.perPage ?? 50), 100);
    const url = `${GITHUB_REST_BASE}/search/code?q=${encodeURIComponent(codeQuery)}&per_page=${perPage}`;
    const res = await fetchWithTimeout(
      url,
      { headers: this.#headers(ctx.githubToken) },
      { fetchFn: ctx.fetchFn },
    );
    checkGitHubRateLimit(res);
    if (!res.ok) return [];

    const body = (await res.json()) as {
      items?: Array<{
        path?: string;
        repository?: {
          full_name?: string;
          fork?: boolean;
          archived?: boolean;
        };
      }>;
    };

    const seen = new Set<string>();
    const out: DiscoveredCandidate[] = [];

    for (const item of body.items ?? []) {
      const repo = item.repository;
      if (!repo?.full_name || repo.fork || repo.archived) continue;
      // Derive monorepo subpath if file lives inside a subdirectory (e.g. packages/foo/cordis.patch.yml)
      const filePath = (item.path ?? '').replace(/^\/+/, '');
      const lastSlash = filePath.lastIndexOf('/');
      const subpath = lastSlash > 0 ? filePath.slice(0, lastSlash) : '';
      // Skip common non-plugin test/fixture paths
      if (subpath && /(^|\/)(test|tests|__tests__|fixtures|examples\/test|node_modules)(\/|$)/i.test(subpath)) {
        continue;
      }

      const extId = subpath ? `${repo.full_name}#${subpath}` : repo.full_name;
      const key = extId.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        sourceType: 'github',
        externalId: extId,
        ...(subpath ? { subpath } : {}),
      });
    }

    return out;
  }
}
