import type { Element, Root } from 'hast';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

export interface GithubRepoContext {
  owner: string;
  repo: string;
  defaultBranch?: string;
  subpath?: string;
}

const ABSOLUTE_OR_SPECIAL_URL_RE = /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|\/\/|#)/;

function joinRepoPath(subpath: string | undefined, relativeTarget: string): string {
  const baseSegments = (subpath ?? '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  const [pathPart, suffix = ''] = relativeTarget.split(/(?=[?#])/);
  const rawSegments = (pathPart ?? '').split('/');
  const resolved = [...baseSegments];

  for (const seg of rawSegments) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (resolved.length > 0) resolved.pop();
      continue;
    }
    resolved.push(seg);
  }

  return resolved.map((s) => encodeURIComponent(s)).join('/') + suffix;
}

export function rewriteGithubRelativeUrl(
  url: string,
  kind: 'image' | 'link',
  repo?: GithubRepoContext,
): string {
  const trimmed = url.trim();
  if (!trimmed || !repo || ABSOLUTE_OR_SPECIAL_URL_RE.test(trimmed)) {
    return trimmed;
  }

  const branch = encodeURIComponent(repo.defaultBranch || 'main');
  const owner = encodeURIComponent(repo.owner);
  const repoName = encodeURIComponent(repo.repo);

  // Leading `/` in GitHub README refers to repo root regardless of subpath
  const isRepoRoot = trimmed.startsWith('/');
  const normalizedTarget = isRepoRoot ? trimmed.slice(1) : trimmed;
  const joined = joinRepoPath(isRepoRoot ? '' : repo.subpath, normalizedTarget);

  if (kind === 'image') {
    return `https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/${joined}`;
  }
  return `https://github.com/${owner}/${repoName}/blob/${branch}/${joined}`;
}

function rehypeGithubRelativeLinks(repo?: GithubRepoContext) {
  return () => (tree: Root) => {
    if (!repo) return;
    visit(tree, 'element', (node: Element) => {
      if (node.tagName === 'img' && typeof node.properties?.src === 'string') {
        node.properties.src = rewriteGithubRelativeUrl(node.properties.src, 'image', repo);
        node.properties.loading = 'lazy';
      } else if (node.tagName === 'a' && typeof node.properties?.href === 'string') {
        const href = node.properties.href;
        if (!href.startsWith('#')) {
          node.properties.href = rewriteGithubRelativeUrl(href, 'link', repo);
          node.properties.rel = ['noopener', 'noreferrer', 'nofollow'];
        }
      }
    });
  };
}

const STRICT_SANITIZE_SCHEMA = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https'],
  },
  attributes: {
    ...defaultSchema.attributes,
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    code: ['className'],
  },
};

/**
 * Renders untrusted third-party Markdown to XSS-safe HTML and rewrites GitHub relative URLs.
 */
export async function renderSafeMarkdown(
  markdown: string,
  repo?: GithubRepoContext,
): Promise<string> {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: false })
    .use(rehypeGithubRelativeLinks(repo))
    .use(rehypeSanitize, STRICT_SANITIZE_SCHEMA)
    .use(rehypeStringify);

  const file = await processor.process(markdown);
  return String(file);
}

/**
 * Splits long Markdown (> maxChars) cleanly along H2 (`## `) headings for chunked translation.
 */
export function splitMarkdownByH2(markdown: string, maxChars = 12_000): string[] {
  if (markdown.length <= maxChars) return [markdown];

  const sections = markdown.split(/(?=^##\s+)/m);
  const chunks: string[] = [];
  let current = '';

  for (const section of sections) {
    if (section.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      // Fallback split by paragraph for huge single sections
      const paragraphs = section.split(/\n{2,}/);
      let sub = '';
      for (const p of paragraphs) {
        const next = sub ? `${sub}\n\n${p}` : p;
        if (next.length > maxChars && sub) {
          chunks.push(sub);
          sub = p;
        } else {
          sub = next;
        }
      }
      if (sub) chunks.push(sub);
      continue;
    }

    if (current.length + section.length > maxChars && current) {
      chunks.push(current);
      current = section;
    } else {
      current += section;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}
