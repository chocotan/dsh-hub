import {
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
import type { SourceAdapter, SourceFetchContext, SourceFetchResult } from './types.js';

interface PyPiJsonResponse {
  info: {
    name: string;
    version: string;
    summary?: string | null;
    home_page?: string | null;
    license?: string | null;
    project_urls?: Record<string, string> | null;
    requires_dist?: string[] | null;
  };
  releases?: Record<
    string,
    Array<{
      upload_time_iso_8601?: string;
      yanked?: boolean;
    }>
  >;
}

function toUnixSec(iso?: string): number {
  if (!iso) return Math.floor(Date.now() / 1000);
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? Math.floor(Date.now() / 1000) : Math.floor(ms / 1000);
}

function extractGithubFromProjectUrls(
  urls?: Record<string, string> | null,
  homePage?: string | null,
): { owner: string; repo: string; subpath?: string } | null {
  const candidates = [
    ...(urls ? Object.values(urls) : []),
    ...(homePage ? [homePage] : []),
  ];
  for (const candidate of candidates) {
    const parsed = parseGithubRepoUrl(candidate);
    if (parsed) return parsed;
  }
  return null;
}

export class PyPiSourceAdapter implements SourceAdapter {
  readonly sourceType = 'pypi' as const;

  async verifyPackageExists(pkgName: string, ctx: SourceFetchContext): Promise<boolean> {
    const url = `https://pypi.org/pypi/${encodeURIComponent(pkgName)}/json`;
    const res = await fetchWithTimeout(url, { method: 'HEAD' }, { fetchFn: ctx.fetchFn });
    return res.status === 200;
  }

  async fetchSnapshot(externalId: string, ctx: SourceFetchContext): Promise<SourceFetchResult> {
    const pkgName = externalId.trim().toLowerCase();
    const url = `https://pypi.org/pypi/${encodeURIComponent(pkgName)}/json`;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (ctx.etag) headers['If-None-Match'] = ctx.etag;

    const res = await fetchWithTimeout(url, { headers }, { fetchFn: ctx.fetchFn });
    if (res.status === 304) return { notModified: true };
    if (res.status === 404) {
      throw new PermanentSourceError(`PyPI package not found: ${pkgName}`, 404);
    }
    if (!res.ok) {
      throw new TransientSourceError(`PyPI error (${res.status}) for ${pkgName}`, res.status);
    }

    const body = (await res.json()) as PyPiJsonResponse;
    const ghLink = extractGithubFromProjectUrls(body.info.project_urls, body.info.home_page);
    const deps = (body.info.requires_dist ?? [])
      .map((d) => d.split(/[ ;(<>=!~]/)[0] ?? '')
      .filter(Boolean);

    const releaseEntries = Object.entries(body.releases ?? {})
      .filter(([, files]) => files.length > 0 && !files.every((f) => f.yanked))
      .slice(-15)
      .reverse();

    const versions: SourceVersionSnapshot[] = releaseEntries.map(([ver, files]) => {
      const parsed = parseVersion(ver);
      const publishedAt = toUnixSec(files[0]?.upload_time_iso_8601);
      const uvx = `uvx ${body.info.name}==${parsed.normalized}`;
      return {
        sourceType: 'pypi',
        version: parsed.normalized,
        publishedAt,
        runtime: 'python',
        packageVerified: true,
        installSnippets: {
          uvx,
          mcp_json: JSON.stringify(
            {
              mcpServers: {
                [body.info.name]: {
                  command: 'uvx',
                  args: [`${body.info.name}==${parsed.normalized}`],
                },
              },
            },
            null,
            2,
          ),
          ...(ghLink ? { git: `git clone https://github.com/${ghLink.owner}/${ghLink.repo}` } : {}),
        },
        dependencies: deps,
      };
    });

    const snapshot: SourcePluginSnapshot = {
      sourceType: 'pypi',
      externalId: body.info.name.toLowerCase(),
      externalUrl: `https://pypi.org/project/${body.info.name}/`,
      etag: res.headers.get('etag'),
      displayName: body.info.name,
      owner: ghLink?.owner ?? null,
      repo: ghLink?.repo ?? null,
      subpath: ghLink?.subpath ?? '',
      repoUrl: ghLink ? `https://github.com/${ghLink.owner}/${ghLink.repo}` : null,
      homepageUrl: body.info.home_page || body.info.project_urls?.Homepage || null,
      description: body.info.summary ?? null,
      license: body.info.license || null,
      weeklyDownloads: 0,
      rawMetaJson: JSON.stringify({ latest: body.info.version }),
      versions,
    };

    return { snapshot };
  }
}
