import { buildCanonicalPluginId } from './merger.js';
import type { SourceType } from './types.js';

export interface ParsedSubmissionTarget {
  sourceType: SourceType;
  externalId: string;
  owner?: string;
  repo?: string;
  subpath?: string;
  pluginId: string;
  slug: string;
  externalUrl: string;
}

const GITHUB_URL_RE =
  /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/tree\/[^/]+\/(.+?))?\/?(?:[?#].*)?$/i;

const GITHUB_SHORTHAND_RE = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/;

const NPM_URL_RE =
  /^https?:\/\/(?:www\.)?npmjs\.com\/package\/((?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*)\/?/i;

const PYPI_URL_RE =
  /^https?:\/\/(?:www\.)?pypi\.org\/project\/([A-Za-z0-9_.-]+)\/?/i;

const NPM_PKG_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const PYPI_PKG_RE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;

export function parseGithubRepoUrl(url: string): { owner: string; repo: string; subpath?: string } | null {
  const cleaned = url.trim().replace(/^git\+/, '').replace(/^git@github\.com:/, 'https://github.com/');
  const match = GITHUB_URL_RE.exec(cleaned);
  if (!match) return null;
  const owner = match[1]!;
  const repo = match[2]!.replace(/\.git$/i, '');
  const subpath = match[3]?.replace(/^\/+|\/+$/g, '');
  return { owner, repo, ...(subpath ? { subpath } : {}) };
}

export function parseSubmissionTarget(
  rawTarget: string,
  sourceHint?: 'github' | 'npm' | 'pypi',
): ParsedSubmissionTarget | null {
  const target = rawTarget.trim();
  if (!target) return null;

  // 1. Explicit GitHub URL
  const ghUrl = parseGithubRepoUrl(target);
  if (ghUrl) {
    const canonical = buildCanonicalPluginId({
      owner: ghUrl.owner,
      repo: ghUrl.repo,
      subpath: ghUrl.subpath,
      sourceType: 'github',
      externalId: `${ghUrl.owner}/${ghUrl.repo}`,
    });
    const externalId = ghUrl.subpath
      ? `${ghUrl.owner}/${ghUrl.repo}#${ghUrl.subpath}`
      : `${ghUrl.owner}/${ghUrl.repo}`;
    return {
      sourceType: 'github',
      externalId,
      owner: ghUrl.owner,
      repo: ghUrl.repo,
      subpath: ghUrl.subpath,
      pluginId: canonical.id,
      slug: canonical.slug,
      externalUrl: `https://github.com/${ghUrl.owner}/${ghUrl.repo}`,
    };
  }

  // 2. Explicit npmjs.com URL
  const npmUrl = NPM_URL_RE.exec(target);
  if (npmUrl) {
    const pkg = npmUrl[1]!.toLowerCase();
    const canonical = buildCanonicalPluginId({ sourceType: 'npm', externalId: pkg });
    return {
      sourceType: 'npm',
      externalId: pkg,
      pluginId: canonical.id,
      slug: canonical.slug,
      externalUrl: `https://www.npmjs.com/package/${pkg}`,
    };
  }

  // 3. Explicit pypi.org URL
  const pypiUrl = PYPI_URL_RE.exec(target);
  if (pypiUrl) {
    const pkg = pypiUrl[1]!.toLowerCase();
    const canonical = buildCanonicalPluginId({ sourceType: 'pypi', externalId: pkg });
    return {
      sourceType: 'pypi',
      externalId: pkg,
      pluginId: canonical.id,
      slug: canonical.slug,
      externalUrl: `https://pypi.org/project/${pkg}/`,
    };
  }

  // 4. Scoped npm package (@scope/name)
  if (target.startsWith('@') && NPM_PKG_RE.test(target)) {
    const pkg = target.toLowerCase();
    const canonical = buildCanonicalPluginId({ sourceType: 'npm', externalId: pkg });
    return {
      sourceType: 'npm',
      externalId: pkg,
      pluginId: canonical.id,
      slug: canonical.slug,
      externalUrl: `https://www.npmjs.com/package/${pkg}`,
    };
  }

  // 5. GitHub owner/repo shorthand
  if (sourceHint !== 'npm' && sourceHint !== 'pypi') {
    const short = GITHUB_SHORTHAND_RE.exec(target);
    if (short) {
      const owner = short[1]!;
      const repo = short[2]!;
      const canonical = buildCanonicalPluginId({
        owner,
        repo,
        sourceType: 'github',
        externalId: `${owner}/${repo}`,
      });
      return {
        sourceType: 'github',
        externalId: `${owner}/${repo}`,
        owner,
        repo,
        pluginId: canonical.id,
        slug: canonical.slug,
        externalUrl: `https://github.com/${owner}/${repo}`,
      };
    }
  }

  // 6. Bare package name with hint
  if (sourceHint === 'npm' && NPM_PKG_RE.test(target)) {
    const pkg = target.toLowerCase();
    const canonical = buildCanonicalPluginId({ sourceType: 'npm', externalId: pkg });
    return {
      sourceType: 'npm',
      externalId: pkg,
      pluginId: canonical.id,
      slug: canonical.slug,
      externalUrl: `https://www.npmjs.com/package/${pkg}`,
    };
  }

  if (sourceHint === 'pypi' && PYPI_PKG_RE.test(target)) {
    const pkg = target.toLowerCase();
    const canonical = buildCanonicalPluginId({ sourceType: 'pypi', externalId: pkg });
    return {
      sourceType: 'pypi',
      externalId: pkg,
      pluginId: canonical.id,
      slug: canonical.slug,
      externalUrl: `https://pypi.org/project/${pkg}/`,
    };
  }

  return null;
}
