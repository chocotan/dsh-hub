import { parseGithubRepoUrl } from '@dsh/core';
import { fetchWithTimeout } from '../http.js';
import type { DiscoveredCandidate, SourceFetchContext } from './types.js';

const GH_LINK_RE = /https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)(?:\/tree\/[^/\s)]+\/([^\s)#?]+))?/gi;
const NPM_LINK_RE = /https?:\/\/(?:www\.)?npmjs\.com\/package\/((?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*)/gi;
const PYPI_LINK_RE = /https?:\/\/(?:www\.)?pypi\.org\/project\/([A-Za-z0-9_.-]+)/gi;

export function extractCandidatesFromAwesomeMarkdown(markdown: string): DiscoveredCandidate[] {
  const seen = new Set<string>();
  const out: DiscoveredCandidate[] = [];

  for (const match of markdown.matchAll(GH_LINK_RE)) {
    const rawRepo = match[1]?.replace(/\.git$/i, '');
    const subpath = match[2]?.replace(/^\/+|\/+$/g, '');
    if (!rawRepo) continue;
    const extId = subpath ? `${rawRepo}#${subpath}` : rawRepo;
    const key = `github:${extId.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ sourceType: 'github', externalId: extId, ...(subpath ? { subpath } : {}) });
  }

  for (const match of markdown.matchAll(NPM_LINK_RE)) {
    const pkg = match[1]?.toLowerCase();
    if (!pkg) continue;
    const key = `npm:${pkg}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ sourceType: 'npm', externalId: pkg });
  }

  for (const match of markdown.matchAll(PYPI_LINK_RE)) {
    const pkg = match[1]?.toLowerCase();
    if (!pkg) continue;
    const key = `pypi:${pkg}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ sourceType: 'pypi', externalId: pkg });
  }

  return out;
}

export async function discoverFromAwesomeList(
  repoSlug: string,
  ctx: SourceFetchContext,
): Promise<{ candidates: DiscoveredCandidate[]; etag: string | null }> {
  const url = `https://raw.githubusercontent.com/${repoSlug}/HEAD/README.md`;
  const headers: Record<string, string> = {};
  if (ctx.etag) headers['If-None-Match'] = ctx.etag;

  const res = await fetchWithTimeout(url, { headers }, { fetchFn: ctx.fetchFn });
  if (res.status === 304 || !res.ok) {
    return { candidates: [], etag: ctx.etag ?? null };
  }
  const md = await res.text();
  return {
    candidates: extractCandidatesFromAwesomeMarkdown(md),
    etag: res.headers.get('etag'),
  };
}

export async function discoverFromMcpRegistry(
  registryUrl: string,
  ctx: SourceFetchContext,
): Promise<{ candidates: DiscoveredCandidate[]; etag: string | null }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (ctx.etag) headers['If-None-Match'] = ctx.etag;

  const res = await fetchWithTimeout(registryUrl, { headers }, { fetchFn: ctx.fetchFn });
  if (res.status === 304 || !res.ok) {
    return { candidates: [], etag: ctx.etag ?? null };
  }

  const data = (await res.json()) as {
    servers?: Array<{
      repository?: { url?: string; subfolder?: string };
      packages?: Array<{ registry_name?: string; name?: string }>;
    }>;
  };

  const candidates: DiscoveredCandidate[] = [];
  const seen = new Set<string>();

  for (const srv of data.servers ?? []) {
    if (srv.repository?.url) {
      const gh = parseGithubRepoUrl(srv.repository.url);
      if (gh) {
        const sub = srv.repository.subfolder?.replace(/^\/+|\/+$/g, '') || gh.subpath;
        const extId = sub ? `${gh.owner}/${gh.repo}#${sub}` : `${gh.owner}/${gh.repo}`;
        const key = `github:${extId.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push({ sourceType: 'github', externalId: extId, ...(sub ? { subpath: sub } : {}) });
        }
      }
    }
    for (const pkg of srv.packages ?? []) {
      if (!pkg.name) continue;
      if (pkg.registry_name === 'npm') {
        const key = `npm:${pkg.name.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push({ sourceType: 'npm', externalId: pkg.name.toLowerCase() });
        }
      } else if (pkg.registry_name === 'pypi') {
        const key = `pypi:${pkg.name.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push({ sourceType: 'pypi', externalId: pkg.name.toLowerCase() });
        }
      }
    }
  }

  return { candidates, etag: res.headers.get('etag') };
}

/**
 * Discovers real DeepSeek Harness plugins from `awesome-dsh-plugin.com/plugins.json`
 * (or any compatible JSON catalog feed containing `{ plugins: [{ owner, name, url, npm }] }`).
 */
export async function discoverFromAwesomeDshCatalog(
  catalogUrl: string,
  ctx: SourceFetchContext,
): Promise<{ candidates: DiscoveredCandidate[]; etag: string | null }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (ctx.etag) headers['If-None-Match'] = ctx.etag;

  const res = await fetchWithTimeout(catalogUrl, { headers }, { fetchFn: ctx.fetchFn, timeoutMs: 25_000 });
  if (res.status === 304 || !res.ok) {
    return { candidates: [], etag: ctx.etag ?? null };
  }

  const data = (await res.json()) as {
    plugins?: Array<{
      name?: string;
      owner?: string;
      url?: string;
      npm?: string | null;
    }>;
  };

  const candidates: DiscoveredCandidate[] = [];
  const seen = new Set<string>();

  for (const item of data.plugins ?? []) {
    if (item.npm && typeof item.npm === 'string') {
      const pkg = item.npm.trim().toLowerCase();
      if (pkg && !seen.has(`npm:${pkg}`)) {
        seen.add(`npm:${pkg}`);
        candidates.push({ sourceType: 'npm', externalId: pkg });
      }
    }
    if (item.url && typeof item.url === 'string') {
      const gh = parseGithubRepoUrl(item.url);
      if (gh) {
        const extId = gh.subpath ? `${gh.owner}/${gh.repo}#${gh.subpath}` : `${gh.owner}/${gh.repo}`;
        const key = `github:${extId.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push({
            sourceType: 'github',
            externalId: extId,
            ...(gh.subpath ? { subpath: gh.subpath } : {}),
          });
        }
      }
    }
  }

  return { candidates, etag: res.headers.get('etag') };
}
