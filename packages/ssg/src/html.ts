export function escHtml(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function formatCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function formatDateShort(unixSec: number | null | undefined): string {
  if (!unixSec) return '—';
  const d = new Date(unixSec * 1000);
  return Number.isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10);
}

export function formatRelativeTime(
  unixSec: number | null | undefined,
  locale: 'zh' | 'en' | 'ja',
  nowMs = Date.now(),
): string {
  if (!unixSec) return '—';
  const diffSec = Math.max(0, Math.floor(nowMs / 1000) - unixSec);
  if (diffSec < 3600) return locale === 'zh' ? '刚刚更新' : 'just now';
  const hours = Math.floor(diffSec / 3600);
  if (hours < 24) return locale === 'zh' ? `${hours} 小时前` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return locale === 'zh' ? `${days} 天前` : `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return locale === 'zh' ? `${months} 个月前` : `${months}mo ago`;
  const years = Math.floor(months / 12);
  return locale === 'zh' ? `${years} 年前` : `${years}y ago`;
}

export function githubAvatarUrl(owner: string | null | undefined, size = 64): string | null {
  if (!owner) return null;
  const clean = owner.trim();
  if (!clean || !/^[a-zA-Z0-9-]+$/.test(clean)) return null;
  return `https://avatars.githubusercontent.com/${encodeURIComponent(clean)}?s=${size}`;
}

export function buildDshInstallCommand(params: {
  cliSnippet?: string | null;
  tgzUrl?: string | null;
  npmPackageName?: string | null;
  owner?: string | null;
  repo?: string | null;
  subpath?: string | null;
  defaultBranch?: string | null;
  slug: string;
  displayName: string;
}): string {
  if (params.cliSnippet) return params.cliSnippet;
  if (params.npmPackageName) {
    return `dsh plugin --profile web add ${params.npmPackageName}`;
  }
  if (params.tgzUrl) {
    return `dsh plugin --profile web add -w "${params.tgzUrl}"`;
  }
  if (params.owner && params.repo) {
    const sub = (params.subpath ?? '').replace(/^\/+|\/+$/g, '');
    if (sub) {
      return `dsh plugin --profile web add "github:${params.owner}/${params.repo}#path:/${sub}"`;
    }
    return `dsh plugin --profile web add github:${params.owner}/${params.repo}`;
  }
  return `dsh plugin --profile web add ${params.displayName || params.slug}`;
}

export function buildTranslateIssueUrl(githubRepo: string, slug: string, targetLang: string): string {
  const cleanRepo = githubRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (!cleanRepo) return '';
  const title = `[Translate] ${slug} (${targetLang})`;
  const body = `### Plugin Slug\n${slug}\n\n### Target Language\n${targetLang}\n\n---\n_Triggered from DSH Plugin Store detail page._`;
  const qs = new URLSearchParams({
    template: 'translate-request.yml',
    labels: 'translate-request',
    title,
    body,
  });
  return `https://github.com/${cleanRepo}/issues/new?${qs.toString()}`;
}

export function buildSubmitIssueUrl(githubRepo: string, target: string, sourceHint?: string): string {
  const cleanRepo = githubRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (!cleanRepo) return '';
  const title = `[Submit] ${target}`;
  const body = `### Plugin Target\n${target}\n\n### Source Hint\n${sourceHint || 'auto'}\n\n---\n_Submitted from DSH Plugin Store._`;
  const qs = new URLSearchParams({
    template: 'plugin-submission.yml',
    labels: 'plugin-submission',
    title,
    body,
  });
  return `https://github.com/${cleanRepo}/issues/new?${qs.toString()}`;
}
