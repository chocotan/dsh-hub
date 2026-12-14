import type { UiLocale } from '@dsh/core';
import { escHtml } from '../html.js';
import type { AiNewsCategory, SsgNewsArticle, SsgNewsDigest, SsgNewsImage } from '../types.js';

export interface ArticleTocEntry {
  id: string;
  text: string;
  level: 2 | 3;
}

const BOILERPLATE_HEADING_RE =
  /^(?:事件背景(?:与核心发布)?|背景(?:与核心发布)?|核心发布|关键(?:技术|能力|性能|亮点)(?:与(?:数据|技术|工程)?亮点)?|技术(?:机制|原理|细节|架构)(?:与(?:工程)?亮点)?|核心(?:亮点|速览|要点|能力)|对开发者(?:与(?:行业|生态))?的影响|行业(?:影响|意义|趋势)|影响与(?:展望|意义)|总结(?:与展望)?|结语|Overview|Background|What Happened|Key (?:Highlights|Takeaways|Features|Benchmarks)|Technical (?:Details|Mechanism|Breakdown)|Impact on Developers(?: & Industry)?|Industry Impact|Conclusion|Summary)$/i;

/**
 * Strips generic/templated section headings (e.g. "事件背景与核心发布", "对开发者与行业的影响")
 * so articles read like natural journalism rather than an AI outline, then injects deterministic
 * anchor IDs (`sec-1`, `sec-2`, ...) onto remaining story-specific `<h2>`/`<h3>` headings for TOC.
 */
export function enhanceArticleHeadingsAndToc(html: string): {
  html: string;
  toc: ArticleTocEntry[];
} {
  const toc: ArticleTocEntry[] = [];
  let idx = 0;

  const enhanced = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi, (_full, lvl, attrs, inner) => {
    const plain = String(inner)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!plain || BOILERPLATE_HEADING_RE.test(plain)) {
      return '';
    }
    idx += 1;
    const id = `sec-${idx}`;
    toc.push({ id, text: plain, level: lvl === '2' ? 2 : 3 });
    const cleanAttrs = String(attrs || '').replace(/\s+id="[^"]*"/gi, '');
    return `<h${lvl}${cleanAttrs} id="${id}">${inner}</h${lvl}>`;
  });

  // Wrap every rendered <table> in a horizontal scroll container so tables stay full-width (`display: table`)
  const tableWrapped = enhanced.replace(
    /<table\b[^>]*>[\s\S]*?<\/table>/gi,
    (tbl) => `<div class="prose-table-wrap">${tbl}</div>`,
  );

  return { html: tableWrapped, toc };
}

/**
 * Deterministic string hash so each article gets a unique, reproducible geometric pattern.
 */
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function renderCategorySchematic(category: AiNewsCategory, seed: number): string {
  const s1 = (seed % 17) / 17;
  const s2 = ((seed >> 5) % 13) / 13;

  if (category === 'llm') {
    // Attention matrix + scaling curve schematic
    const bars = Array.from({ length: 10 }, (_, i) => {
      const h = 24 + (((seed >> (i % 8)) + i * 19) % 72);
      const x = 448 + i * 24;
      const y = 148 - h;
      const opacity = i === 7 || i === 9 ? '0.88' : (0.14 + (i % 4) * 0.09).toFixed(2);
      return `<rect x="${x}" y="${y}" width="14" height="${h}" rx="2" fill="currentColor" opacity="${opacity}" />`;
    }).join('');
    const dots = Array.from({ length: 24 }, (_, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const cx = 66 + col * 24;
      const cy = 62 + row * 22;
      const op = ((seed + i * 7) % 5 === 0 ? 0.85 : 0.18).toFixed(2);
      return `<circle cx="${cx}" cy="${cy}" r="${(seed + i) % 4 === 0 ? 4 : 2.5}" fill="currentColor" opacity="${op}" />`;
    }).join('');
    const curveY1 = Math.round(132 - s1 * 18);
    const curveY2 = Math.round(78 - s2 * 22);
    return `
      <g>
        <rect x="44" y="42" width="166" height="106" rx="6" fill="none" stroke="currentColor" stroke-opacity="0.16" />
        <text x="56" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">TOKEN ATTENTION</text>
        ${dots}
        <path d="M236 ${curveY1} C 288 ${curveY1 - 6}, 318 ${curveY2 + 24}, 398 ${curveY2}" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.72" />
        <circle cx="398" cy="${curveY2}" r="4.5" fill="currentColor" opacity="0.9" />
        <line x1="236" y1="148" x2="404" y2="148" stroke="currentColor" stroke-opacity="0.22" />
        <line x1="236" y1="48" x2="236" y2="148" stroke="currentColor" stroke-opacity="0.22" />
        <text x="236" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">EFFICIENCY FRONTIER</text>
        <text x="448" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">BENCHMARK DELTA</text>
        ${bars}
      </g>`;
  }

  if (category === 'av-multimodal') {
    // Acoustic waveform + video timeline frames schematic
    const waves = Array.from({ length: 34 }, (_, i) => {
      const amp = 10 + Math.round(Math.abs(Math.sin((i + s1 * 8) * 0.45)) * 42 + ((seed >> (i % 7)) % 14));
      const x = 52 + i * 10;
      return `<rect x="${x}" y="${98 - Math.round(amp / 2)}" width="4" height="${amp}" rx="2" fill="currentColor" opacity="${i % 6 === 0 ? '0.82' : '0.26'}" />`;
    }).join('');
    const frames = Array.from({ length: 4 }, (_, i) => {
      const x = 432 + i * 64;
      return `<g>
        <rect x="${x}" y="54" width="54" height="74" rx="4" fill="none" stroke="currentColor" stroke-opacity="${i === 2 ? '0.7' : '0.22'}" />
        <line x1="${x + 8}" y1="112" x2="${x + 46}" y2="112" stroke="currentColor" stroke-opacity="0.25" />
        <circle cx="${x + 27}" cy="84" r="${9 + (i % 2) * 3}" fill="currentColor" opacity="${i === 2 ? '0.68' : '0.14'}" />
      </g>`;
    }).join('');
    return `
      <g>
        <text x="52" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">AUDIO / TEMPORAL SPECTRUM</text>
        <line x1="52" y1="98" x2="394" y2="98" stroke="currentColor" stroke-opacity="0.16" />
        ${waves}
        <text x="432" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">VIDEO FRAME SEQUENCE</text>
        ${frames}
      </g>`;
  }

  if (category === 'ai-company') {
    // Network nodes + capital / signal chart schematic
    const nodes = [
      { x: 110, y: 92, r: 16, op: 0.85 },
      { x: 214, y: 62, r: 9, op: 0.45 },
      { x: 226, y: 128, r: 11, op: 0.6 },
      { x: 320, y: 88, r: 13, op: 0.72 },
      { x: 170, y: 142, r: 6, op: 0.3 },
    ];
    const edgePairs: ReadonlyArray<[number, number]> = [
      [0, 1],
      [0, 2],
      [0, 4],
      [1, 3],
      [2, 3],
    ];
    const edges = edgePairs
      .map(([a, b]) => {
        const na = nodes[a]!;
        const nb = nodes[b]!;
        return `<line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" stroke="currentColor" stroke-opacity="0.24" stroke-width="1.2" />`;
      })
      .join('');
    const nodeEls = nodes
      .map(
        (n) =>
          `<circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="currentColor" opacity="${n.op}" /><circle cx="${n.x}" cy="${n.y}" r="${n.r + 6}" fill="none" stroke="currentColor" stroke-opacity="0.15" />`,
      )
      .join('');
    const steps = Array.from({ length: 6 }, (_, i) => {
      const w = 48 + (((seed >> i) + i * 29) % 165);
      return `<rect x="430" y="${48 + i * 17}" width="${w}" height="9" rx="2" fill="currentColor" opacity="${i === 1 ? '0.82' : '0.24'}" />`;
    }).join('');
    return `
      <g>
        <text x="56" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">ORG &amp; LAB GRAPH</text>
        ${edges}
        ${nodeEls}
        <text x="430" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">MARKET SIGNAL INDEX</text>
        ${steps}
      </g>`;
  }

  // industry / ecosystem topology schematic
  const rings = [28, 52, 76]
    .map(
      (r, idx) =>
        `<circle cx="176" cy="98" r="${r}" fill="none" stroke="currentColor" stroke-opacity="${(0.32 - idx * 0.08).toFixed(2)}" stroke-dasharray="${idx === 1 ? '4 4' : ''}" />`,
    )
    .join('');
  const gridCells = Array.from({ length: 18 }, (_, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const active = (seed + i * 5) % 4 === 0;
    return `<rect x="${360 + col * 52}" y="${50 + row * 34}" width="42" height="24" rx="4" fill="currentColor" opacity="${active ? '0.76' : '0.10'}" />`;
  }).join('');
  return `
    <g>
      <text x="56" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">ECOSYSTEM RADAR</text>
      ${rings}
      <circle cx="176" cy="98" r="6" fill="currentColor" opacity="0.88" />
      <circle cx="${176 + Math.round(Math.cos(s1 * 6) * 52)}" cy="${98 + Math.round(Math.sin(s1 * 6) * 52)}" r="4.5" fill="currentColor" opacity="0.85" />
      <circle cx="${176 + Math.round(Math.cos(s2 * 6 + 2) * 76)}" cy="${98 + Math.round(Math.sin(s2 * 6 + 2) * 76)}" r="3.5" fill="currentColor" opacity="0.6" />
      <text x="360" y="34" font-size="9" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.52" letter-spacing="1.2">INFRASTRUCTURE MATRIX</text>
      ${gridCells}
    </g>`;
}

/**
 * Weaves up to 2 verified additional images extracted from the original article
 * cleanly into the rendered article prose (after the 1st and 2nd section headings).
 */
export function injectInlineArticleImages(params: {
  html: string;
  images: readonly SsgNewsImage[];
  sourceName: string;
  sourceUrl: string;
  locale: UiLocale;
}): string {
  const { html, images, sourceName, sourceUrl, locale } = params;
  if (!images || images.length === 0) return html;

  const usable = images.slice(0, 2);
  const buildFigure = (img: SsgNewsImage, idx: number) => {
    const captionText = img.caption || img.alt || (locale === 'zh' ? `原文配图 ${idx + 1}` : `Source figure ${idx + 1}`);
    const altText = img.alt || captionText;
    return `<figure class="article-inline-figure">
  <img data-safe-img="inline" src="${escHtml(img.url)}" alt="${escHtml(altText)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('figure')&&this.closest('figure').remove()" />
  <figcaption class="editorial-cover-cap">
    <span>${escHtml(captionText.slice(0, 110))}</span>
    <a href="${escHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(sourceName)} ↗</a>
  </figcaption>
</figure>`;
  };

  // Split right before 2nd and 3rd <h3> (or <h2>) sections so figures sit naturally between sections
  const headingMatches = [...html.matchAll(/<h[23]\b[^>]*>/gi)];
  if (headingMatches.length >= 2) {
    let out = html;
    // Insert from back to front so indices remain valid
    const insertionPoints = [
      usable.length >= 2 && headingMatches[2]?.index !== undefined ? { pos: headingMatches[2].index, fig: buildFigure(usable[1]!, 1) } : null,
      headingMatches[1]?.index !== undefined ? { pos: headingMatches[1].index, fig: buildFigure(usable[0]!, 0) } : null,
    ].filter((x): x is { pos: number; fig: string } => Boolean(x));

    for (const pt of insertionPoints) {
      out = out.slice(0, pt.pos) + pt.fig + '\n' + out.slice(pt.pos);
    }
    return out;
  }

  return `${html}\n${buildFigure(usable[0]!, 0)}`;
}

/**
 * Renders the hero visual for an AI News article:
 * - Prefers the real verified cover image extracted from the original article (`coverImageUrl`),
 *   with `referrerpolicy="no-referrer"` and automatic graceful fallback to the monochrome SVG schematic
 *   if the remote host ever fails at load time.
 * - Falls back directly to the monochrome technical editorial SVG schematic when no source image exists.
 */
export function renderArticleCoverFigure(params: {
  article: SsgNewsArticle;
  categoryLabel: string;
  locale: UiLocale;
  issueNumber?: number | null;
}): string {
  const { article, categoryLabel, locale, issueNumber } = params;
  const seed = hashSeed(`${article.id}:${article.slug}`);
  const schematic = renderCategorySchematic(article.category, seed);
  const topTags = article.tags.slice(0, 3).map((t) => `#${t}`).join('   ');
  const captionLeft = issueNumber
    ? locale === 'zh'
      ? `DEEPSEEK GUIDE 深度报道 · AI 日报第 ${issueNumber} 期`
      : `DEEPSEEK GUIDE EDITORIAL · ISSUE #${issueNumber}`
    : 'DEEPSEEK GUIDE EDITORIAL';

  const fallbackSvg = `<svg viewBox="0 0 720 196" width="720" height="196" role="img" aria-hidden="true">
    <defs>
      <pattern id="dg-grid-${seed % 997}" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" stroke-width="0.6" stroke-opacity="0.065" />
      </pattern>
    </defs>
    <rect width="720" height="196" fill="url(#dg-grid-${seed % 997})" />
    ${schematic}
    <line x1="28" y1="168" x2="692" y2="168" stroke="currentColor" stroke-opacity="0.12" />
    <text x="28" y="185" font-size="9.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.58">${escHtml(categoryLabel.toUpperCase())}  ·  ${escHtml(article.sourceName)}  ·  ${escHtml(article.digestDate)}</text>
    <text x="692" y="185" text-anchor="end" font-size="9.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.46">${escHtml(topTags)}</text>
  </svg>`;

  if (article.coverImageUrl) {
    const title = locale === 'zh' ? article.titleZh : article.titleEn;
    const srcLabel = locale === 'zh' ? `原文配图 · ${article.sourceName}` : `Source · ${article.sourceName}`;
    return `<figure class="editorial-cover article-hero-figure">
  <img data-safe-img="cover" src="${escHtml(article.coverImageUrl)}" alt="${escHtml(title)}" loading="eager" decoding="async" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='block';" />
  <div class="editorial-cover-fallback" style="display:none;">${fallbackSvg}</div>
  <figcaption class="editorial-cover-cap">
    <span>${escHtml(srcLabel)}</span>
    <a href="${escHtml(article.sourceUrl)}" target="_blank" rel="noopener noreferrer">${locale === 'zh' ? '查看原文 ↗' : 'Original Source ↗'}</a>
  </figcaption>
</figure>`;
  }

  return `<figure class="editorial-cover" aria-label="${escHtml(categoryLabel)}">
  ${fallbackSvg}
  <figcaption class="editorial-cover-cap">
    <span>${escHtml(captionLeft)}</span>
    <span class="mono">HEAT ${Math.round(article.heatScore || 80)}</span>
  </figcaption>
</figure>`;
}

/**
 * Generates a clean monochrome edition graphic for a Daily AI Digest issue.
 */
export function renderDigestCoverFigure(params: {
  digest: SsgNewsDigest;
  counts: Array<{ label: string; count: number }>;
  locale: UiLocale;
}): string {
  const { digest, counts, locale } = params;
  const total = Math.max(1, digest.articles.length);
  const nonZero = counts.filter((c) => c.count > 0);
  const gap = 5;
  const totalWidth = 648 - Math.max(0, nonZero.length - 1) * gap;
  let cursorX = 36;
  const segments = nonZero
    .map((c, idx) => {
      const w = Math.max(24, Math.round((c.count / total) * totalWidth));
      const x = cursorX;
      cursorX += w + gap;
      const op = (0.86 - idx * 0.2).toFixed(2);
      return `<rect x="${x}" y="58" width="${w}" height="24" rx="4" fill="currentColor" opacity="${op}" />`;
    })
    .join('');
  const legendStep = Math.floor(648 / Math.max(1, nonZero.length));
  const legends = nonZero
    .map((c, idx) => {
      const lx = 36 + idx * legendStep;
      const op = (0.86 - idx * 0.2).toFixed(2);
      return `<g>
        <rect x="${lx}" y="102" width="9" height="9" rx="2" fill="currentColor" opacity="${op}" />
        <text x="${lx + 15}" y="110.5" font-size="10.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.78">${escHtml(c.label)} (${c.count})</text>
      </g>`;
    })
    .join('');

  return `<figure class="editorial-cover">
  <svg viewBox="0 0 720 136" width="720" height="136" role="img" aria-hidden="true">
    <defs>
      <pattern id="dg-digest-grid-${digest.issueNumber}" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" stroke-width="0.6" stroke-opacity="0.06" />
      </pattern>
    </defs>
    <rect width="720" height="136" fill="url(#dg-digest-grid-${digest.issueNumber})" />
    <text x="36" y="32" font-size="10" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.55" letter-spacing="1.4">ISSUE #${String(digest.issueNumber).padStart(2, '0')} · TOPIC DISTRIBUTION · ${escHtml(digest.digestDate)}</text>
    <text x="684" y="32" text-anchor="end" font-size="10" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.55">${digest.articles.length} STORIES</text>
    ${segments}
    ${legends}
  </svg>
</figure>`;
}
