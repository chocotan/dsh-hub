/**
 * Verified free & open AI news sources (16 live HTTP 200 RSS/Atom/JSON feeds)
 * plus a clean HTML readability excerpt & original-article image extractor.
 */

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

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

const JUNK_IMAGE_RE =
  /(?:favicon|apple-touch-icon|gravatar\.com|pbs\.twimg\.com\/profile_images|arxiv-logo|doubleclick|googlesyndication|adservice|pixel|1x1|spacer|blank\.gif|transparent\.png|tracking|analytics|shields\.io|badge|emoji|twemoji|\/icons?\/|\/avatars?\/|author[-_]?avatar|site[-_]?logo|brand[-_]?logo|wordmark|sprite|\.ico(?:$|\?))/i;

function resolveCandidateImageUrl(rawUrl, baseUrl) {
  if (!rawUrl) return null;
  const cleaned = decodeHtmlEntities(String(rawUrl)).trim();
  if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('blob:') || cleaned.startsWith('javascript:')) {
    return null;
  }
  try {
    const resolved = new URL(cleaned, baseUrl).toString();
    if (!/^https?:\/\//i.test(resolved)) return null;
    if (JUNK_IMAGE_RE.test(resolved)) return null;
    // Skip raw inline tiny SVG icons unless hosted as editorial asset
    if (/\.svg(?:$|\?)/i.test(resolved) && !/(?:chart|diagram|graph|figure|blog|media|cdn)/i.test(resolved)) {
      return null;
    }
    return resolved;
  } catch {
    return null;
  }
}

function extractFeedImageUrl(block, rawDesc, itemLink) {
  const mediaPatterns = [
    /<media:content\b[^>]*url=["']([^"']+)["'][^>]*>/i,
    /<media:thumbnail\b[^>]*url=["']([^"']+)["'][^>]*>/i,
    /<enclosure\b[^>]*type=["']image\/[^"']+["'][^>]*url=["']([^"']+)["'][^>]*>/i,
    /<enclosure\b[^>]*url=["']([^"']+)["'][^>]*type=["']image\/[^"']+["'][^>]*>/i,
  ];
  for (const re of mediaPatterns) {
    const m = re.exec(block);
    if (m?.[1]) {
      const resolved = resolveCandidateImageUrl(m[1], itemLink);
      if (resolved) return resolved;
    }
  }
  const imgMatch = /<img\b[^>]*src=["']([^"']+)["'][^>]*>/i.exec(rawDesc || '');
  if (imgMatch?.[1]) {
    const resolved = resolveCandidateImageUrl(imgMatch[1], itemLink);
    if (resolved) return resolved;
  }
  return null;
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
    const feedImageUrl = extractFeedImageUrl(block, rawDesc, link.trim());

    items.push({
      sourceId: source.id,
      sourceName: source.name,
      authority: source.authority,
      aiOnly: source.aiOnly,
      defaultCategory: source.defaultCategory,
      title,
      url: link.trim(),
      summary,
      feedImageUrl,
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
          hnItemId: hit.objectID ? String(hit.objectID) : null,
          summary: `Hacker News discussion (${hit.points ?? 0} points, ${hit.num_comments ?? 0} comments).`,
          feedImageUrl: null,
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
        const paperUrl = `https://huggingface.co/papers/${encodeURIComponent(paperId)}`;
        const thumb = resolveCandidateImageUrl(entry.thumbnail ?? paper.thumbnail ?? null, paperUrl);
        items.push({
          sourceId: source.id,
          sourceName: source.name,
          authority: source.authority,
          aiOnly: true,
          defaultCategory: 'llm',
          title,
          url: paperUrl,
          summary: String(paper.summary ?? entry.summary ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200),
          feedImageUrl: thumb,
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
          feedImageUrl: null,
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

function getAttr(tagHtml, attrName) {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = re.exec(tagHtml);
  return m ? decodeHtmlEntities(m[1] ?? m[2] ?? m[3] ?? '').trim() : '';
}

function pickBestFromSrcset(srcset, baseUrl) {
  if (!srcset) return null;
  let bestUrl = null;
  let bestScore = -1;
  for (const part of srcset.split(',')) {
    const tokens = part.trim().split(/\s+/);
    const raw = tokens[0];
    if (!raw) continue;
    const resolved = resolveCandidateImageUrl(raw, baseUrl);
    if (!resolved) continue;
    const descriptor = tokens[1] ?? '';
    const wMatch = /^(\d+)w$/i.exec(descriptor);
    const xMatch = /^(\d+(?:\.\d+)?)x$/i.exec(descriptor);
    const score = wMatch ? Number(wMatch[1]) : xMatch ? Number(xMatch[1]) * 600 : 400;
    if (score > bestScore && score <= 2400) {
      bestScore = score;
      bestUrl = resolved;
    }
  }
  return bestUrl;
}

/**
 * Extracts verified editorial images (og:image / twitter:image / JSON-LD / <article> figures)
 * from raw HTML. Pure function so it can be unit tested deterministically.
 */
export function extractImagesFromHtml(rawHtml, baseUrl) {
  if (!rawHtml) return { coverCandidates: [], inlineCandidates: [] };

  const coverCandidates = [];
  const seenCover = new Set();
  const pushCover = (raw) => {
    const resolved = resolveCandidateImageUrl(raw, baseUrl);
    if (!resolved || seenCover.has(resolved)) return;
    seenCover.add(resolved);
    coverCandidates.push(resolved);
  };

  // 1. Meta og:image / twitter:image
  const metaRe = /<meta\b[^>]*>/gi;
  let mm;
  while ((mm = metaRe.exec(rawHtml)) !== null) {
    const tag = mm[0];
    const prop = (getAttr(tag, 'property') || getAttr(tag, 'name')).toLowerCase();
    if (
      prop === 'og:image' ||
      prop === 'og:image:secure_url' ||
      prop === 'og:image:url' ||
      prop === 'twitter:image' ||
      prop === 'twitter:image:src'
    ) {
      pushCover(getAttr(tag, 'content'));
    }
  }

  // 2. <link rel="image_src">
  const linkImgRe = /<link\b[^>]*rel=["']image_src["'][^>]*>/gi;
  while ((mm = linkImgRe.exec(rawHtml)) !== null) {
    pushCover(getAttr(mm[0], 'href'));
  }

  // 3. JSON-LD image fields
  const ldRe = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((mm = ldRe.exec(rawHtml)) !== null) {
    try {
      const parsed = JSON.parse(mm[1].trim());
      const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (node.image) {
          if (typeof node.image === 'string') pushCover(node.image);
          else if (Array.isArray(node.image)) {
            for (const it of node.image) {
              if (typeof it === 'string') pushCover(it);
              else if (it?.url) pushCover(it.url);
            }
          } else if (typeof node.image === 'object' && node.image.url) {
            pushCover(node.image.url);
          }
        }
        if (node['@graph']) visit(node['@graph']);
      };
      visit(parsed);
    } catch {
      // ignore malformed JSON-LD
    }
  }

  // 4. Content images inside <article> or <main>
  const articleMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(rawHtml);
  const mainMatch = !articleMatch ? /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(rawHtml) : null;
  let contentHtml = articleMatch?.[1] ?? mainMatch?.[1] ?? rawHtml;
  contentHtml = contentHtml.replace(/<(script|style|noscript|nav|header|footer|aside|form|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  const inlineCandidates = [];
  const seenInline = new Set();
  const pushInline = (url, alt, caption) => {
    if (!url || seenInline.has(url)) return;
    seenInline.add(url);
    inlineCandidates.push({
      url,
      alt: stripHtmlTags(alt).slice(0, 160),
      caption: stripHtmlTags(caption).slice(0, 200),
    });
  };

  // First check <figure> blocks so we preserve <figcaption>
  const figRe = /<figure\b[^>]*>([\s\S]*?)<\/figure>/gi;
  while ((mm = figRe.exec(contentHtml)) !== null) {
    const figHtml = mm[1];
    const imgMatch = /<img\b[^>]*>/i.exec(figHtml);
    if (!imgMatch) continue;
    const imgTag = imgMatch[0];
    const w = Number.parseInt(getAttr(imgTag, 'width'), 10);
    const h = Number.parseInt(getAttr(imgTag, 'height'), 10);
    if ((Number.isFinite(w) && w > 0 && w < 220) || (Number.isFinite(h) && h > 0 && h < 110)) continue;
    const url =
      pickBestFromSrcset(getAttr(imgTag, 'srcset') || getAttr(imgTag, 'data-srcset'), baseUrl) ||
      resolveCandidateImageUrl(
        getAttr(imgTag, 'data-original') || getAttr(imgTag, 'data-src') || getAttr(imgTag, 'src'),
        baseUrl,
      );
    if (!url) continue;
    const capMatch = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(figHtml);
    pushInline(url, getAttr(imgTag, 'alt'), capMatch?.[1] ?? '');
    if (inlineCandidates.length >= 6) break;
  }

  // Then scan standalone <img> inside contentHtml
  const imgRe = /<img\b[^>]*>/gi;
  while ((mm = imgRe.exec(contentHtml)) !== null && inlineCandidates.length < 8) {
    const imgTag = mm[0];
    const w = Number.parseInt(getAttr(imgTag, 'width'), 10);
    const h = Number.parseInt(getAttr(imgTag, 'height'), 10);
    if ((Number.isFinite(w) && w > 0 && w < 220) || (Number.isFinite(h) && h > 0 && h < 110)) continue;
    const url =
      pickBestFromSrcset(getAttr(imgTag, 'srcset') || getAttr(imgTag, 'data-srcset'), baseUrl) ||
      resolveCandidateImageUrl(
        getAttr(imgTag, 'data-original') || getAttr(imgTag, 'data-src') || getAttr(imgTag, 'src'),
        baseUrl,
      );
    if (!url) continue;
    pushInline(url, getAttr(imgTag, 'alt'), '');
  }

  return { coverCandidates, inlineCandidates };
}

/**
 * Verifies an image URL is directly fetchable (HTTP 200/206, content-type: image/*, > 4 KB)
 * without triggering anti-bot walls or hotlink 403s.
 */
export async function verifyImageUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/*,*/*;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
          Range: 'bytes=0-4095',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(5000),
      });
    }
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.startsWith('image/')) return false;
    const len = Number.parseInt(res.headers.get('content-length') ?? '', 10);
    if (Number.isFinite(len) && len > 0 && len < 3500) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchRawHtml(url) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return null;
    const finalUrl = res.url || url;
    const html = (await res.text()).slice(0, 420_000);
    return { html, finalUrl };
  } catch {
    return null;
  }
}

function extractTablesAsMarkdown(html) {
  const tables = [];
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tm;
  while ((tm = tableRe.exec(html)) !== null && tables.length < 4) {
    const rows = [];
    const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rm;
    while ((rm = trRe.exec(tm[1])) !== null && rows.length < 18) {
      const cells = [];
      const cellRe = /<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi;
      let cm;
      while ((cm = cellRe.exec(rm[1])) !== null && cells.length < 10) {
        cells.push(stripHtmlTags(cm[1]).replace(/\|/g, '/').slice(0, 80));
      }
      if (cells.length >= 2 && cells.some(Boolean)) {
        rows.push(`| ${cells.join(' | ')} |`);
      }
    }
    if (rows.length >= 2) {
      tables.push(rows.join('\n'));
    }
  }
  return tables;
}

function extractReadableTextFromHtml(rawHtml, maxChars) {
  const articleMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(rawHtml);
  const mainMatch = !articleMatch ? /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(rawHtml) : null;
  let body = articleMatch?.[1] ?? mainMatch?.[1] ?? rawHtml;

  body = body.replace(
    /<(script|style|noscript|nav|header|footer|aside|svg|form|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ' ',
  );

  const tables = extractTablesAsMarkdown(body);
  const blocks = [];
  const blockRe = /<(p|h1|h2|h3|h4|li|blockquote|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  let totalLen = 0;
  while ((m = blockRe.exec(body)) !== null) {
    const tag = m[1].toLowerCase();
    const rawText = stripHtmlTags(m[2]);
    if (tag === 'pre') {
      if (rawText.length >= 20 && rawText.length <= 700) {
        blocks.push(`\`\`\`\n${rawText}\n\`\`\``);
        totalLen += rawText.length + 10;
      }
    } else {
      const minLen = tag.startsWith('h') ? 6 : 24;
      if (rawText.length >= minLen && !/^(cookie|subscribe|sign up|log in|share|advertisement|privacy policy)/i.test(rawText)) {
        const prefix = tag === 'h2' ? '## ' : tag === 'h3' ? '### ' : tag === 'blockquote' ? '> ' : '';
        blocks.push(`${prefix}${rawText}`);
        totalLen += rawText.length + prefix.length + 2;
      }
    }
    if (totalLen >= maxChars) break;
  }

  let combined = blocks.length >= 2 ? blocks.join('\n\n') : stripHtmlTags(body);
  if (tables.length > 0 && combined.length < maxChars - 300) {
    combined += `\n\n[Extracted Tables]\n${tables.join('\n\n')}`;
  }
  return combined.slice(0, maxChars).trim();
}

async function fetchHnTopComments(url, hnItemId) {
  try {
    let itemId = hnItemId;
    if (!itemId && url) {
      const itemMatch = /news\.ycombinator\.com\/item\?id=(\d+)/i.exec(url);
      if (itemMatch) {
        itemId = itemMatch[1];
      } else {
        const q = encodeURIComponent(url.replace(/^https?:\/\/(?:www\.)?/, '').slice(0, 120));
        const searchRes = await fetch(`https://hn.algolia.com/api/v1/search?query=${q}&tags=story&hitsPerPage=3`, {
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(6000),
        });
        if (searchRes.ok) {
          const searchData = await searchRes.json();
          const hit = (searchData.hits ?? []).find((h) => h.num_comments >= 5) ?? searchData.hits?.[0];
          if (hit?.objectID) itemId = String(hit.objectID);
        }
      }
    }
    if (!itemId) return '';

    const res = await fetch(`https://hn.algolia.com/api/v1/items/${encodeURIComponent(itemId)}`, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return '';
    const item = await res.json();
    const comments = [];
    for (const child of item.children ?? []) {
      if (!child?.text) continue;
      const text = stripHtmlTags(child.text);
      if (text.length < 90) continue;
      const replies = (child.children ?? [])
        .map((c) => (c?.text ? stripHtmlTags(c.text) : ''))
        .filter((t) => t.length >= 80)
        .slice(0, 1);
      const entry = [`- @${child.author || 'hn_user'}: ${text.slice(0, 520)}`];
      if (replies[0]) entry.push(`  ↳ Reply: ${replies[0].slice(0, 260)}`);
      comments.push(entry.join('\n'));
      if (comments.length >= 8) break;
    }
    if (comments.length === 0) return '';
    return `[Hacker News Top Community Perspectives (${item.points ?? '?'} pts, ${item.children?.length ?? comments.length} top threads)]\n${comments.join('\n')}`;
  } catch {
    return '';
  }
}

async function fetchGitHubRepoContext(url) {
  const m = /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(url);
  if (!m) return '';
  const owner = m[1];
  const repo = m[2].replace(/\.git$/i, '');
  const parts = [];
  const ghHeaders = { 'User-Agent': USER_AGENT, Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) ghHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const [repoRes, relRes, readmeRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers: ghHeaders, signal: AbortSignal.timeout(6000) }).catch(() => null),
      fetch(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, { headers: ghHeaders, signal: AbortSignal.timeout(6000) }).catch(() => null),
      fetch(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(6000),
      }).catch(() => null),
    ]);
    if (repoRes?.ok) {
      const info = await repoRes.json();
      parts.push(
        `[GitHub Repository Metadata] ${info.full_name} | Stars: ${info.stargazers_count ?? 0} | Forks: ${info.forks_count ?? 0} | License: ${info.license?.spdx_id ?? 'N/A'} | Language: ${info.language ?? 'N/A'}\nDescription: ${info.description ?? ''}`,
      );
    }
    if (relRes?.ok) {
      const rel = await relRes.json();
      if (rel?.tag_name || rel?.body) {
        parts.push(`[Latest GitHub Release ${rel.tag_name ?? ''}]\n${String(rel.body ?? '').slice(0, 2200)}`);
      }
    }
    if (readmeRes?.ok) {
      const readme = await readmeRes.text();
      if (readme.length > 80) {
        parts.push(`[GitHub README.md]\n${readme.slice(0, 5200)}`);
      }
    }
  } catch {
    // ignore best-effort GitHub enrichment failures
  }
  return parts.join('\n\n');
}

async function fetchArxivPaperContext(url) {
  const m = /(?:huggingface\.co\/papers\/|arxiv\.org\/(?:abs|pdf|html)\/)(\d{4}\.\d{4,5})/i.exec(url);
  if (!m) return '';
  const arxivId = m[1];
  try {
    const htmlPage = await fetchRawHtml(`https://arxiv.org/html/${arxivId}`);
    if (htmlPage) {
      const text = extractReadableTextFromHtml(htmlPage.html, 7500);
      if (text.length >= 600) {
        return `[arXiv Full Paper Excerpt (${arxivId})]\n${text}`;
      }
    }
    const absPage = await fetchRawHtml(`https://arxiv.org/abs/${arxivId}`);
    if (absPage) {
      const text = extractReadableTextFromHtml(absPage.html, 3000);
      if (text.length >= 200) {
        return `[arXiv Abstract (${arxivId})]\n${text}`;
      }
    }
  } catch {
    // ignore best-effort arXiv enrichment failures
  }
  return '';
}

/**
 * Fetches deep multi-source dossier (primary article text + related source coverage +
 * GitHub/arXiv/HN community context) AND verified cover + inline images.
 */
export async function fetchArticleContentAndMedia(url, options = {}) {
  const maxChars = options.maxChars ?? 10000;
  const feedImageUrl = options.feedImageUrl ?? null;
  const relatedUrls = Array.isArray(options.relatedUrls) ? options.relatedUrls : [];
  const skipText = Boolean(options.skipText);
  const hnItemId = options.hnItemId ?? null;
  const sourceName = options.sourceName ?? '';

  let excerpt = '';
  const coverQueue = [];
  const inlineQueue = [];

  const primaryPage = await fetchRawHtml(url);
  if (primaryPage) {
    if (!skipText) {
      excerpt = extractReadableTextFromHtml(primaryPage.html, maxChars);
    }
    const media = extractImagesFromHtml(primaryPage.html, primaryPage.finalUrl);
    coverQueue.push(...media.coverCandidates);
    inlineQueue.push(...media.inlineCandidates);
  }

  if (feedImageUrl) coverQueue.push(feedImageUrl);

  const extraSections = [];

  // Fetch up to 2 related cross-source articles for both richer reporting context and cover fallback
  if (relatedUrls.length > 0) {
    for (const relUrl of relatedUrls.slice(0, 2)) {
      const relPage = await fetchRawHtml(relUrl);
      if (!relPage) continue;
      if (!skipText) {
        const relText = extractReadableTextFromHtml(relPage.html, 3200);
        if (relText.length >= 200) {
          extraSections.push(`[Related Coverage: ${relUrl}]\n${relText}`);
        }
      }
      if (coverQueue.length === 0 || inlineQueue.length === 0) {
        const media = extractImagesFromHtml(relPage.html, relPage.finalUrl);
        coverQueue.push(...media.coverCandidates);
        inlineQueue.push(...media.inlineCandidates);
      }
    }
  }

  // Enrich specialized sources (GitHub README/Release, arXiv HTML paper, Hacker News top comments)
  if (!skipText) {
    const [ghCtx, arxivCtx, hnCtx] = await Promise.all([
      /github\.com\/[^/\s]+\/[^/\s]+/i.test(url) ? fetchGitHubRepoContext(url) : Promise.resolve(''),
      /(?:huggingface\.co\/papers\/|arxiv\.org\/)/i.test(url) ? fetchArxivPaperContext(url) : Promise.resolve(''),
      hnItemId || sourceName === 'Hacker News' || /news\.ycombinator\.com/i.test(url)
        ? fetchHnTopComments(url, hnItemId)
        : Promise.resolve(''),
    ]);
    if (ghCtx) extraSections.push(ghCtx);
    if (arxivCtx) extraSections.push(arxivCtx);
    if (hnCtx) extraSections.push(hnCtx);
  }

  if (!skipText && extraSections.length > 0) {
    excerpt = [excerpt, ...extraSections].filter(Boolean).join('\n\n').slice(0, 16500);
  }

  // Deduplicate cover candidates, also allow first inline figure as cover fallback
  const uniqueCovers = [];
  const seenCover = new Set();
  for (const c of [...coverQueue, ...inlineQueue.map((i) => i.url)]) {
    if (!c || seenCover.has(c)) continue;
    seenCover.add(c);
    uniqueCovers.push(c);
  }

  let coverImageUrl = null;
  for (const cand of uniqueCovers.slice(0, 4)) {
    if (await verifyImageUrl(cand)) {
      coverImageUrl = cand;
      break;
    }
  }

  const verifiedInline = [];
  const seenPicked = new Set(coverImageUrl ? [coverImageUrl] : []);
  for (const item of inlineQueue) {
    if (verifiedInline.length >= 2) break;
    if (seenPicked.has(item.url)) continue;
    // Skip near-duplicate URLs sharing exact filename stem with cover
    if (coverImageUrl && item.url.split('?')[0] === coverImageUrl.split('?')[0]) continue;
    if (await verifyImageUrl(item.url)) {
      seenPicked.add(item.url);
      verifiedInline.push(item);
    }
  }

  return {
    excerpt,
    coverImageUrl,
    images: verifiedInline,
  };
}

/**
 * Backwards-compatible wrapper returning readable text excerpt only.
 */
export async function fetchArticleExcerpt(url, maxChars = 4000) {
  const res = await fetchArticleContentAndMedia(url, { maxChars });
  return res.excerpt;
}
