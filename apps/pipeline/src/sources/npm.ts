import {
  buildRealDshCliCommand,
  extractDshHarnessCompat,
  isDshBundlePackageJson,
  parseGithubRepoUrl,
  parseVersion,
  type SourcePluginSnapshot,
  type SourceVersionSnapshot,
} from '@dsh/core';
import {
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

interface NpmVersionMeta {
  version: string;
  bin?: string | Record<string, string>;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  engines?: Record<string, string>;
  dsh?: {
    bundle?: unknown;
    client?: { platform?: string; inject?: string[] };
  };
  repository?: string | { url?: string; directory?: string };
}

interface NpmPackument {
  name: string;
  description?: string;
  homepage?: string;
  license?: string | { type?: string };
  'dist-tags'?: Record<string, string>;
  time?: Record<string, string>;
  repository?: string | { url?: string; directory?: string };
  versions?: Record<string, NpmVersionMeta>;
}

function toUnixSec(iso?: string): number {
  if (!iso) return Math.floor(Date.now() / 1000);
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? Math.floor(Date.now() / 1000) : Math.floor(ms / 1000);
}

function extractNpmRepo(
  repo?: string | { url?: string; directory?: string },
): { owner: string; repo: string; subpath?: string } | null {
  if (!repo) return null;
  const rawUrl = typeof repo === 'string' ? repo : repo.url;
  const dir = typeof repo === 'object' ? repo.directory?.replace(/^\/+|\/+$/g, '') : undefined;
  if (!rawUrl) return null;
  const parsed = parseGithubRepoUrl(rawUrl);
  if (!parsed) return null;
  return {
    owner: parsed.owner,
    repo: parsed.repo,
    subpath: dir || parsed.subpath,
  };
}

function encodeNpmRegistryName(pkgName: string): string {
  const lower = pkgName.trim().toLowerCase();
  return lower.startsWith('@')
    ? `@${encodeURIComponent(lower.slice(1))}`
    : encodeURIComponent(lower);
}

export class NpmSourceAdapter implements SourceAdapter {
  readonly sourceType = 'npm' as const;

  async verifyPackageExists(pkgName: string, ctx: SourceFetchContext): Promise<boolean> {
    const url = `https://registry.npmjs.org/${encodeNpmRegistryName(pkgName)}`;
    const res = await fetchWithTimeout(url, { method: 'HEAD' }, { fetchFn: ctx.fetchFn });
    return res.status === 200;
  }

  async #fetchWeeklyDownloads(pkgName: string, ctx: SourceFetchContext): Promise<number | null> {
    const url = `https://api.npmjs.org/downloads/point/last-week/${encodeNpmRegistryName(pkgName)}`;
    try {
      const res = await fetchWithTimeout(url, {}, { fetchFn: ctx.fetchFn });
      if (!res.ok) return null;
      const data = (await res.json()) as { downloads?: number };
      return typeof data.downloads === 'number' ? data.downloads : null;
    } catch {
      return null;
    }
  }

  /**
   * Bulk downloads fetcher following awesome-dsh-plugin's probe-downloads lesson:
   * npm bulk API (up to 128 names) rejects ANY batch containing a `@scope/name` with 400.
   * Split unscoped (chunked by 128) and scoped (fetched individually); null means failed (retain prior count).
   */
  async fetchBulkWeeklyDownloads(
    pkgNames: readonly string[],
    ctx: SourceFetchContext,
  ): Promise<Map<string, number | null>> {
    const result = new Map<string, number | null>();
    const unscoped: string[] = [];
    const scoped: string[] = [];

    for (const raw of pkgNames) {
      const name = raw.trim().toLowerCase();
      if (!name) continue;
      if (name.startsWith('@')) scoped.push(name);
      else unscoped.push(name);
    }

    for (let i = 0; i < unscoped.length; i += 128) {
      const chunk = unscoped.slice(i, i + 128);
      if (chunk.length === 1) {
        result.set(chunk[0]!, await this.#fetchWeeklyDownloads(chunk[0]!, ctx));
        continue;
      }
      const url = `https://api.npmjs.org/downloads/point/last-week/${chunk.map(encodeURIComponent).join(',')}`;
      try {
        const res = await fetchWithTimeout(url, {}, { fetchFn: ctx.fetchFn });
        if (!res.ok) {
          for (const n of chunk) result.set(n, null);
          continue;
        }
        const body = (await res.json()) as Record<string, { downloads?: number } | null>;
        for (const n of chunk) {
          const entry = body[n];
          result.set(n, typeof entry?.downloads === 'number' ? entry.downloads : null);
        }
      } catch {
        for (const n of chunk) result.set(n, null);
      }
    }

    for (const s of scoped) {
      result.set(s, await this.#fetchWeeklyDownloads(s, ctx));
    }

    return result;
  }

  async fetchSnapshot(externalId: string, ctx: SourceFetchContext): Promise<SourceFetchResult> {
    const pkgName = externalId.trim().toLowerCase();
    const url = `https://registry.npmjs.org/${encodeNpmRegistryName(pkgName)}`;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (ctx.etag) headers['If-None-Match'] = ctx.etag;

    const res = await fetchWithTimeout(url, { headers }, { fetchFn: ctx.fetchFn });
    if (res.status === 304) return { notModified: true };
    if (res.status === 404) {
      throw new PermanentSourceError(`npm package not found: ${pkgName}`, 404);
    }
    if (!res.ok) {
      throw new TransientSourceError(`npm registry error (${res.status}) for ${pkgName}`, res.status);
    }

    const pack = (await res.json()) as NpmPackument;
    const latestTag = pack['dist-tags']?.latest;
    const allVersions = Object.values(pack.versions ?? {});
    const latestVerObj = (latestTag ? pack.versions?.[latestTag] : undefined) ?? allVersions[allVersions.length - 1];

    const hasDshBundle = isDshBundlePackageJson(
      latestVerObj as unknown as Record<string, unknown> | undefined,
    );

    // Zero-noise gatekeeper: skip non-DSH packages when strict gating is active
    if (ctx.requireDshBundle && !hasDshBundle) {
      throw new PermanentSourceError(
        `npm package "${pack.name}" does not declare a dsh.bundle manifest`,
        422,
      );
    }

    const weeklyDownloads = (await this.#fetchWeeklyDownloads(pack.name, ctx)) ?? 0;
    const ghLink = extractNpmRepo(latestVerObj?.repository ?? pack.repository);
    const versionEntries = allVersions.slice(-15).reverse();

    const versions: SourceVersionSnapshot[] = versionEntries.map((v) => {
      const parsed = parseVersion(v.version);
      const isBundle = isDshBundlePackageJson(v as unknown as Record<string, unknown>);
      const platform = v.dsh?.client?.platform ?? 'web';
      const harnessCompat = extractDshHarnessCompat(v as unknown as Record<string, unknown>);
      const cli = isBundle
        ? buildRealDshCliCommand({
            npmPackageName: pack.name,
            npmVerified: true,
            profile: platform,
          })
        : undefined;

      const hasBin =
        (typeof v.bin === 'string' && v.bin.length > 0) ||
        (v.bin && typeof v.bin === 'object' && Object.keys(v.bin).length > 0);
      const npxSnippet = !isBundle && hasBin ? `npx -y ${pack.name}@${parsed.normalized}` : undefined;

      const deps = [
        ...(v.dependencies ? Object.keys(v.dependencies) : []),
        ...(v.peerDependencies ? Object.keys(v.peerDependencies) : []),
      ];

      return {
        sourceType: 'npm',
        version: parsed.normalized,
        publishedAt: toUnixSec(pack.time?.[v.version]),
        runtime: 'node',
        harnessCompat: harnessCompat ?? null,
        packageVerified: isBundle || Boolean(hasBin),
        installSnippets: {
          ...(cli ? { cli } : {}),
          ...(npxSnippet ? { npx: npxSnippet } : {}),
        },
        dependencies: Array.from(new Set(deps)),
      };
    });

    const license =
      typeof pack.license === 'string' ? pack.license : pack.license?.type ?? null;

    const snapshot: SourcePluginSnapshot = {
      sourceType: 'npm',
      externalId: pack.name,
      externalUrl: `https://www.npmjs.com/package/${pack.name}`,
      etag: res.headers.get('etag'),
      displayName: pack.name,
      owner: ghLink?.owner ?? null,
      repo: ghLink?.repo ?? null,
      subpath: ghLink?.subpath ?? '',
      repoUrl: ghLink ? `https://github.com/${ghLink.owner}/${ghLink.repo}` : null,
      homepageUrl: pack.homepage ?? null,
      description: pack.description ?? null,
      license,
      weeklyDownloads,
      rawMetaJson: JSON.stringify({
        distTags: pack['dist-tags'] ?? {},
        weeklyDownloads,
        isDshBundle: hasDshBundle,
        dshPlatform: latestVerObj?.dsh?.client?.platform ?? 'web',
      }),
      versions,
    };

    return { snapshot };
  }

  async discoverByKeyword(
    keyword: string,
    ctx: SourceFetchContext,
    options: { size?: number; from?: number; publishedAfter?: number } = {},
  ): Promise<DiscoveredCandidate[]> {
    return this.discoverRecentByQuery(`keywords:${keyword}`, ctx, {
      ...options,
      pages: 1,
    });
  }

  /**
   * Recency-weighted npm registry search (`maintenance=1.0&popularity=0&quality=0`)
   * with multi-page pagination and optional `publishedAfter` filter so newly published
   * DSH bundles are discovered before they accumulate downloads or stars.
   */
  async discoverRecentByQuery(
    query: string,
    ctx: SourceFetchContext,
    options: { size?: number; from?: number; pages?: number; publishedAfter?: number } = {},
  ): Promise<DiscoveredCandidate[]> {
    const size = Math.min(options.size ?? 100, 250);
    const startFrom = Math.max(0, options.from ?? 0);
    const pages = Math.min(Math.max(1, options.pages ?? 2), 4);
    const seen = new Set<string>();
    const out: DiscoveredCandidate[] = [];

    for (let page = 0; page < pages; page++) {
      const from = startFrom + page * size;
      const url =
        `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}` +
        `&size=${size}&from=${from}&quality=0.0&popularity=0.0&maintenance=1.0`;
      const res = await fetchWithTimeout(url, {}, { fetchFn: ctx.fetchFn });
      if (!res.ok) break;
      const data = (await res.json()) as {
        objects?: Array<{ package: { name: string; date?: string } }>;
      };
      const objects = data.objects ?? [];
      if (objects.length === 0) break;

      for (const obj of objects) {
        const name = obj.package?.name?.trim();
        if (!name) continue;
        if (options.publishedAfter && obj.package.date) {
          const ts = toUnixSec(obj.package.date);
          if (ts < options.publishedAfter) continue;
        }
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          sourceType: 'npm' as const,
          externalId: name,
        });
      }

      if (objects.length < size) break;
    }

    return out;
  }
}
