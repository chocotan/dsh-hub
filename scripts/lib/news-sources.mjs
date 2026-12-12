/**
 * Verified free & open AI news sources (16 live HTTP 200 RSS/Atom/JSON feeds)
 * plus a clean HTML readability excerpt extractor for deep article rewriting.
 */

const USER_AGENT = 'Mozilla/5.0 (compatible; DeepSeekGuideNewsBot/1.0; +https://deepseek.guide)';

export const NEWS_SOURCES = [
  // Tier 1: Official AI Labs & Model Releases (authority = 35)
  { id: 'openai', name: 'OpenAI News', kind: 'rss', url: 'https://openai.com/news/rss.xml', authority: 35, aiOnly: true, defaultCategory: 'llm' },
  { id: 'google-ai', name: 'Google AI Blog', kind: 'rss', url: 'https://blog.google/technology/ai/rss/', authority: 35, aiOnly: true, defaultCategory: 'llm' },
  { id: 'deepmind', name: 'Google DeepMind', kind: 'rss', url: 'https://deepmind.google/blog/rss.xml', authority: 35, aiOnly: true, defaultCategory: 'llm' },
  { id: 'huggingface', name: 'Hugging Face Blog', kind: 'rss', url: 'https://huggingface.co/blog/feed.xml', authority: 35, aiOnly: true, defaultCategory: 'llm' },
  { id: 'nvidia', name: 'NVIDIA Blog', kind: 'rss', url: 'https://blogs.nvidia.com/feed/', authority: 30, aiOnly: false, defaultCategory: 'industry' },
  { id: 'deepseek-gh', name: 'DeepSeek GitHub', kind: 'github-org', url: 'https://api.github.com/orgs/deepseek-ai/repos?sort=pushed&per_page=8', authority: 38, aiOnly: true, defaultCategory: 'llm' },

  // Tier 2: Authoritative AI Media & Analysts (authority = 20-24)
  { id: 'techcrunch-ai', name: 'TechCrunch AI', kind: 'rss', url: 'https://techcrunch.com/category/artificial-intelligence/feed/', authority: 22, aiOnly: true, defaultCategory: 'ai-company' },
  { id: 'verge-ai', name: 'The Verge AI', kind: 'rss', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', authority: 22, aiOnly: true, defaultCategory: 'ai-company' },
  { id: 'the-decoder', name: 'The Decoder', kind: 'rss', url: 'https://the-decoder.com/feed/', authority: 24, aiOnly: true, defaultCategory: 'llm' },
  { id: 'mit-tr', name: 'MIT Tech Review', kind: 'rss', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed', authority: 24, aiOnly: true, defaultCategory: 'industry' },
  { id: 'ars', name: 'Ars Technica', kind: 'rss', url: 'https://feeds.arstechnica.com/arstechnica/technology-lab', authority: 18, aiOnly: false, defaultCategory: 'industry' },
  { id: 'simonw', name: 'Simon Willison', kind: 'rss', url: 'https://simonwillison.net/atom/everything/', authority: 24, aiOnly: false, defaultCategory: 'llm' },
  { id: 'synced', name: 'Synced', kind: 'rss', url: 'https://syncedreview.com/feed/', authority: 20, aiOnly: true, defaultCategory: 'llm' },
  { id: '36kr', name: '36Kr', kind: 'rss', url: 'https://36kr.com/feed', authority: 16, aiOnly: false, defaultCategory: 'ai-company' },

  // Tier 3: Real-time Developer & Research Community Heat Signals
  { id: 'hn', name: 'Hacker News', kind: 'hn-algolia', url: 'https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=points>=50&hitsPerPage=60', authority: 16, aiOnly: false, defaultCategory: 'industry' },
  { id: 'hf-papers', name: 'HF Daily Papers', kind: 'hf-papers', url: 'https://huggingface.co/api/daily_papers?limit=25', authority: 22, aiOnly: true, defaultCategory: 'llm' },
];

export function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number.parseInt(n, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

export function stripHtmlTags(html) {
  if (!html) return '';
  return decodeHtmlEntities(
    String(html)
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = re.exec(block);
  return m ? decodeHtmlEntities(m[1]).trim() : '';
}

function extractAtomLink(block) {
  const alt = /<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  if (alt) return decodeHtmlEntities(alt[1]).trim();
  const any = /<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  if (any) return decodeHtmlEntities(any[1]).trim();
  return extractTag(block, 'link');
}

function parseDateToUnix(raw) {
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

/**
 * Lightweight zero-dependency RSS 2.0 & Atom parser.
 */
export function parseRssOrAtom(xml, source) {
  const items = [];
  const isAtom = /<feed\b/i.test(xml) && /<entry\b/i.test(xml);
  const blocks = isAtom
    ? xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? []
    : xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (const block of blocks.slice(0, 35)) {
    const title = stripHtmlTags(extractTag(block, 'title'));
    const link = (isAtom ? extractAtomLink(block) : extractTag(block, 'link')) || extractTag(block, 'guid');
    if (!title || !link || !/^https?:\/\//i.test(link)) continue;

    const rawDesc =
      extractTag(block, 'content:encoded') ||
      extractTag(block, 'content') ||
      extractTag(block, 'description') ||
      extractTag(block, 'summary');
    const summary = stripHtmlTags(rawDesc).slice(0, 1200);
    const rawDate =
      extractTag(block, 'pubDate') ||
      extractTag(block, 'published') ||
      extractTag(block, 'updated') ||
      extractTag(block, 'dc:date');
    const publishedAt = parseDateToUnix(rawDate) || Math.floor(Date.now() / 1000);

    items.push({
      sourceId: source.id,
      sourceName: source.name,
      authority: source.authority,
      aiOnly: source.aiOnly,
      defaultCategory: source.defaultCategory,
      title,
      url: link.trim(),
      summary,
      publishedAt,
      communityScore: 0,
    });
  }
  return items;
}

async function fetchOneSource(source, windowSec) {
  const cutoffSec = Math.floor(Date.now() / 1000) - windowSec;
  try {
    const headers = {
      'User-Agent': USER_AGENT,
      Accept: source.kind === 'rss' ? 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' : 'application/json',
    };
    if (source.kind === 'github-org' && process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const res = await fetch(source.url, { headers, signal: AbortSignal.timeout(9000) });
    if (!res.ok) {
      return { source: source.name, ok: false, error: `HTTP ${res.status}`, items: [] };
    }

    if (source.kind === 'rss') {
      const xml = await res.text();
      const parsed = parseRssOrAtom(xml, source).filter((it) => it.publishedAt >= cutoffSec);
      return { source: source.name, ok: true, items: parsed };
    }

    if (source.kind === 'hn-algolia') {
      const data = await res.json();
      const items = [];
      for (const hit of data.hits ?? []) {
        const pub = Number(hit.created_at_i ?? 0);
        if (pub < cutoffSec) continue;
        const url = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
        if (!hit.title) continue;
        items.push({
          sourceId: source.id,
          sourceName: source.name,
          authority: source.authority,
          aiOnly: false,
          defaultCategory: 'industry',
          title: String(hit.title).trim(),
          url,
          summary: `Hacker News discussion (${hit.points ?? 0} points, ${hit.num_comments ?? 0} comments).`,
          publishedAt: pub,
          communityScore: Math.min(38, Math.round((Number(hit.points ?? 0) / 10))),
        });
      }
      return { source: source.name, ok: true, items };
    }

    if (source.kind === 'hf-papers') {
      const data = await res.json();
      const arr = Array.isArray(data) ? data : [];
      const items = [];
      for (const entry of arr) {
        const paper = entry.paper ?? entry;
        const paperId = paper.id;
        const title = String(paper.title ?? entry.title ?? '').trim();
        if (!paperId || !title) continue;
        const pub = parseDateToUnix(entry.publishedAt ?? paper.publishedAt) || Math.floor(Date.now() / 1000);
        if (pub < cutoffSec - 86400) continue; // papers stay hot up to 60h
        const upvotes = Number(paper.upvotes ?? 0);
        items.push({
          sourceId: source.id,
          sourceName: source.name,
          authority: source.authority,
          aiOnly: true,
          defaultCategory: 'llm',
          title,
          url: `https://huggingface.co/papers/${encodeURIComponent(paperId)}`,
          summary: String(paper.summary ?? entry.summary ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200),
          publishedAt: pub,
          communityScore: Math.min(32, Math.round(upvotes * 0.55)),
        });
      }
      return { source: source.name, ok: true, items };
    }

    if (source.kind === 'github-org') {
      const repos = await res.json();
      const items = [];
      for (const r of Array.isArray(repos) ? repos : []) {
        const pushedAt = parseDateToUnix(r.pushed_at);
        if (pushedAt < cutoffSec) continue;
        items.push({
          sourceId: source.id,
          sourceName: source.name,
          authority: source.authority,
          aiOnly: true,
          defaultCategory: 'llm',
          title: `DeepSeek updates ${r.full_name}: ${r.description || 'repository release update'}`,
          url: r.html_url,
          summary: `${r.full_name} (${r.stargazers_count ?? 0} stars) updated on GitHub. ${r.description ?? ''}`.trim(),
          publishedAt: pushedAt,
          communityScore: Math.min(30, Math.round(Math.log10(Math.max(10, r.stargazers_count ?? 10)) * 6)),
        });
      }
      return { source: source.name, ok: true, items };
    }

    return { source: source.name, ok: false, error: `Unknown kind ${source.kind}`, items: [] };
  } catch (err) {
    return { source: source.name, ok: false, error: err instanceof Error ? err.message : String(err), items: [] };
  }
}

export async function collectAllNewsCandidates(options = {}) {
  const windowHours = options.windowHours ?? 48;
  const windowSec = windowHours * 3600;
  const results = await Promise.all(NEWS_SOURCES.map((s) => fetchOneSource(s, windowSec)));
  const candidates = [];
  const report = [];
  for (const r of results) {
    report.push({ source: r.source, ok: r.ok, count: r.items.length, error: r.error ?? null });
    candidates.push(...r.items);
  }
  return { candidates, report };
}

/**
 * Fetches clean readable text excerpt (up to 4,000 chars) from an article URL
 * to ground DeepSeek's deep article rewriting in actual facts & numbers.
 * Falls back gracefully to empty string when blocked or JS-rendered.
 */
export async function fetchArticleExcerpt(url, maxChars = 4000) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return '';
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return '';

    const rawHtml = (await res.text()).slice(0, 350_000);
    // Prefer <article> or <main> container if present
    const articleMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(rawHtml);
    const mainMatch = !articleMatch ? /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(rawHtml) : null;
    let body = articleMatch?.[1] ?? mainMatch?.[1] ?? rawHtml;

    body = body
      .replace(/<(script|style|noscript|nav|header|footer|aside|svg|form|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    // Extract meaningful paragraphs & headings
    const blocks = [];
    const blockRe = /<(p|h1|h2|h3|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let m;
    while ((m = blockRe.exec(body)) !== null) {
      const text = stripHtmlTags(m[2]);
      if (text.length >= 28 && !/^(cookie|subscribe|sign up|log in|share|advertisement)/i.test(text)) {
        blocks.push(text);
      }
      if (blocks.join('\n\n').length >= maxChars) break;
    }

    const combined = blocks.length >= 2 ? blocks.join('\n\n') : stripHtmlTags(body);
    return combined.slice(0, maxChars).trim();
  } catch {
    return '';
  }
}
