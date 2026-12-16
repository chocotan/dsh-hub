/**
 * Zero-dependency, XSS-safe GitHub Flavored Markdown (GFM) renderer shared between:
 * 1. The browser runtime (`packages/ssg/src/client-scripts.ts`) for progressive GitHub README fallback.
 * 2. Unit tests in Node (`packages/ssg/src/__tests__/ssg.test.ts`) to guarantee identical behavior.
 *
 * Security model:
 * - Every text segment is HTML-escaped BEFORE inline markdown transformation.
 * - Links and images strictly validate URL schemes (only `https:`, `http:`, `mailto:`, `#anchor`,
 *   or relative GitHub repository paths resolved against `github.com` / `raw.githubusercontent.com`).
 * - Raw HTML is never injected verbatim; only safe extracted `<img src>` and `<details><summary>`
 *   structures are re-emitted using sanitized attributes.
 */

export interface ClientGfmContext {
  owner: string;
  repo: string;
  branch: string;
  subpath?: string;
}

/**
 * Pure ES2020 function source embedded directly inside `/assets/app.<hash>.js`.
 * Exposes `renderGfmMarkdown(md, ctx)` in the enclosing IIFE scope.
 */
export const CLIENT_GFM_RENDERER_SOURCE = `
  const renderGfmMarkdown = (md, ctx) => {
    const owner = (ctx && ctx.owner) || '';
    const repo = (ctx && ctx.repo) || '';
    const branch = (ctx && ctx.branch) || 'main';
    const sub = ((ctx && ctx.subpath) || '').replace(/^\\/+|\\/+$/g, '');
    const rawBase = owner && repo
      ? 'https://raw.githubusercontent.com/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/' + encodeURIComponent(branch) + (sub ? '/' + sub : '')
      : '';
    const blobBase = owner && repo
      ? 'https://github.com/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/blob/' + encodeURIComponent(branch) + (sub ? '/' + sub : '')
      : '';

    const normalizeRel = (p) => {
      const cleaned = p.replace(/^\\/+/, '');
      const segs = [];
      for (const s of cleaned.split('/')) {
        if (!s || s === '.') continue;
        if (s === '..') segs.pop();
        else segs.push(s);
      }
      return segs.map(encodeURIComponent).join('/');
    };

    const unescAmp = (u) => String(u || '').trim().replace(/&amp;/g, '&');

    const resolveHref = (rawUrl) => {
      const u = unescAmp(rawUrl).replace(/^<|>$/g, '').trim();
      if (!u) return '';
      if (u.startsWith('#')) return u;
      if (/^https?:\\/\\//i.test(u) || /^mailto:/i.test(u)) return u;
      if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
      if (!blobBase) return '';
      const hashIdx = u.indexOf('#');
      const pathPart = hashIdx >= 0 ? u.slice(0, hashIdx) : u;
      const hashPart = hashIdx >= 0 ? u.slice(hashIdx) : '';
      const qIdx = pathPart.indexOf('?');
      const cleanPath = qIdx >= 0 ? pathPart.slice(0, qIdx) : pathPart;
      const qPart = qIdx >= 0 ? pathPart.slice(qIdx) : '';
      return blobBase + '/' + normalizeRel(cleanPath) + qPart + hashPart;
    };

    const resolveImg = (rawUrl) => {
      const u = unescAmp(rawUrl).replace(/^<|>$/g, '').trim();
      if (!u) return '';
      const ghBlob = /^https?:\\/\\/github\\.com\\/([^/]+)\\/([^/]+)\\/blob\\/([^/]+)\\/(.+)$/i.exec(u);
      if (ghBlob) {
        return 'https://raw.githubusercontent.com/' + ghBlob[1] + '/' + ghBlob[2] + '/' + ghBlob[3] + '/' + ghBlob[4];
      }
      if (/^https?:\\/\\//i.test(u)) return u;
      if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
      if (!rawBase) return '';
      const qIdx = u.indexOf('?');
      const cleanPath = qIdx >= 0 ? u.slice(0, qIdx) : u;
      const qPart = qIdx >= 0 ? u.slice(qIdx) : '';
      return rawBase + '/' + normalizeRel(cleanPath) + qPart;
    };

    const usedIds = new Map();
    const headingId = (text) => {
      const plain = text
        .replace(/\`([^\`]+)\`/g, '$1')
        .replace(/!\\[([^\\]]*)\\]\\([^)]+\\)/g, '$1')
        .replace(/\\[([^\\]]+)\\]\\([^)]+\\)/g, '$1')
        .replace(/[*_~]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\\u4e00-\\u9fff\\s-]/g, '')
        .replace(/\\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'section';
      const count = usedIds.get(plain) || 0;
      usedIds.set(plain, count + 1);
      return count === 0 ? plain : plain + '-' + count;
    };

    const renderInline = (raw) => {
      const codeSlots = [];
      const linkSlots = [];
      let s = String(raw || '');

      // 1. Extract inline code spans first so markdown inside backticks stays literal
      s = s.replace(/(\`+)([^\\n]+?)\\1/g, (_, _ticks, code) => {
        const idx = codeSlots.length;
        codeSlots.push('<code>' + esc(code.trim()) + '</code>');
        return '\\u0000C' + idx + '\\u0000';
      });

      // 2. Extract safe inline HTML <img ...> tags (common in GitHub centered badge/logo rows)
      s = s.replace(/<img\\b([^>]*?)\\/?>/gi, (_, attrs) => {
        const srcM = /\\bsrc\\s*=\\s*(?:"([^"]+)"|'([^']+)'|([^\\s>]+))/i.exec(attrs);
        const altM = /\\balt\\s*=\\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const src = resolveImg((srcM && (srcM[1] || srcM[2] || srcM[3])) || '');
        if (!src) return '';
        const alt = (altM && (altM[1] || altM[2])) || '';
        const idx = linkSlots.length;
        linkSlots.push('<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy">');
        return '\\u0000L' + idx + '\\u0000';
      });

      // Strip remaining inline HTML tags like <br>, <sub>, <sup>, <kbd>, etc. safely
      s = s.replace(/<br\\s*\\/?>/gi, '\\u0000BR\\u0000');
      s = s.replace(/<\\/?(?:a|p|div|span|sub|sup|kbd|b|strong|i|em|center|picture|source|h[1-6])\\b[^>]*>/gi, '');

      // 3. Escape all remaining text (XSS boundary)
      s = esc(s);

      // 4. Linked image/badge: [![alt](img)](href)
      s = s.replace(/\\[!\\[([^\\]]*)\\]\\(([^)\\s]+)(?:\\s+&quot;[^&]*&quot;)?\\)\\]\\(([^)\\s]+)(?:\\s+&quot;[^&]*&quot;)?\\)/g, (_, alt, imgUrl, href) => {
        const safeImg = resolveImg(imgUrl);
        const safeHref = resolveHref(href);
        if (!safeImg) return alt;
        const imgTag = '<img src="' + esc(safeImg) + '" alt="' + alt + '" loading="lazy">';
        const idx = linkSlots.length;
        if (!safeHref) {
          linkSlots.push(imgTag);
        } else {
          const ext = safeHref.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"';
          linkSlots.push('<a href="' + esc(safeHref) + '"' + ext + '>' + imgTag + '</a>');
        }
        return '\\u0000L' + idx + '\\u0000';
      });

      // 5. Standalone image: ![alt](img)
      s = s.replace(/!\\[([^\\]]*)\\]\\(([^)\\s]+)(?:\\s+&quot;[^&]*&quot;)?\\)/g, (_, alt, imgUrl) => {
        const safeImg = resolveImg(imgUrl);
        if (!safeImg) return alt;
        const idx = linkSlots.length;
        linkSlots.push('<img src="' + esc(safeImg) + '" alt="' + alt + '" loading="lazy">');
        return '\\u0000L' + idx + '\\u0000';
      });

      // 6. Standard link: [label](href)
      s = s.replace(/\\[([^\\]]+)\\]\\(([^)\\s]+)(?:\\s+&quot;[^&]*&quot;)?\\)/g, (_, label, href) => {
        const safeHref = resolveHref(href);
        if (!safeHref) return label;
        const idx = linkSlots.length;
        const ext = safeHref.startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"';
        linkSlots.push('<a href="' + esc(safeHref) + '"' + ext + '>' + label + '</a>');
        return '\\u0000L' + idx + '\\u0000';
      });

      // 7. Angle-bracket autolinks: <https://...>
      s = s.replace(/&lt;(https?:\\/\\/[^&\\s]+)&gt;/g, (_, url) => {
        const safeHref = resolveHref(url);
        if (!safeHref) return url;
        const idx = linkSlots.length;
        linkSlots.push('<a href="' + esc(safeHref) + '" target="_blank" rel="noopener noreferrer">' + esc(safeHref) + '</a>');
        return '\\u0000L' + idx + '\\u0000';
      });

      // 8. Emphasis: bold+italic, bold, strikethrough, italic (avoid breaking snake_case)
      s = s.replace(/\\*\\*\\*([^*\\n]+?)\\*\\*\\*/g, '<strong><em>$1</em></strong>');
      s = s.replace(/\\*\\*([^*\\n]+?)\\*\\*/g, '<strong>$1</strong>');
      s = s.replace(/~~([^~\\n]+?)~~/g, '<del>$1</del>');
      s = s.replace(/(^|[\\s(（[【,，。:：;；])\\*([^*\\s][^*\\n]*?[^*\\s]|[^*\\s])\\*(?=[\\s)）\\]】,，。:：;；!?！？]|$)/g, '$1<em>$2</em>');

      // 9. Restore placeholders (links first since link labels may contain inline code slots)
      s = s.replace(/\\u0000L(\\d+)\\u0000/g, (_, n) => linkSlots[Number(n)] || '');
      s = s.replace(/\\u0000C(\\d+)\\u0000/g, (_, n) => codeSlots[Number(n)] || '');
      s = s.replace(/\\u0000BR\\u0000/g, '<br>');
      return s;
    };

    const splitTableRow = (line) => {
      let row = line.trim();
      if (row.startsWith('|')) row = row.slice(1);
      if (row.endsWith('|') && !row.endsWith('\\\\|')) row = row.slice(0, -1);
      const cells = [];
      let cur = '';
      let inCode = false;
      for (let k = 0; k < row.length; k++) {
        const ch = row[k];
        if (ch === '\\\\' && row[k + 1] === '|') {
          cur += '|';
          k++;
        } else if (ch === '\`') {
          inCode = !inCode;
          cur += ch;
        } else if (ch === '|' && !inCode) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const isTableSep = (line) => {
      const t = line.trim();
      if (!t.includes('-')) return false;
      return /^\\|?(?:\\s*:?-{3,}:?\\s*\\|)+\\s*:?-{3,}:?\\s*\\|?$/.test(t) || /^\\|\\s*:?-{3,}:?\\s*\\|$/.test(t);
    };

    const parseTableAligns = (line) => splitTableRow(line).map((cell) => {
      const left = cell.startsWith(':');
      const right = cell.endsWith(':');
      if (left && right) return 'center';
      if (right) return 'right';
      return '';
    });

    const isBlockBoundary = (line, nextLine) => {
      const t = line.trim();
      if (!t) return true;
      if (/^(?:\`\`\`|~~~)/.test(t)) return true;
      if (/^#{1,6}\\s+/.test(t)) return true;
      if (/^(?:[-*_]\\s*){3,}$/.test(t)) return true;
      if (/^>\\s?/.test(t)) return true;
      if (/^[-*+]\\s+/.test(t)) return true;
      if (/^\\d+\\.\\s+/.test(t)) return true;
      if (/^<\\/?(?:details|summary)\\b/i.test(t)) return true;
      if (t.includes('|') && nextLine && isTableSep(nextLine)) return true;
      return false;
    };

    // Strip HTML comments before line parsing
    const cleanedMd = String(md || '')
      .replace(/\\r\\n/g, '\\n')
      .replace(/<!--[\\s\\S]*?-->/g, '');
    const lines = cleanedMd.split('\\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) { i++; continue; }

      // Safe <details> / <summary> block handling
      if (/^<details\\b[^>]*>$/i.test(trimmed)) {
        out.push('<details class="fold-card" style="margin:1.1em 0;"><div class="fold-body">');
        i++;
        continue;
      }
      if (/^<\\/details>$/i.test(trimmed)) {
        out.push('</div></details>');
        i++;
        continue;
      }
      const sumM = /^<summary\\b[^>]*>([\\s\\S]*?)<\\/summary>$/i.exec(trimmed);
      if (sumM) {
        if (out.length && out[out.length - 1] === '<details class="fold-card" style="margin:1.1em 0;"><div class="fold-body">') {
          out[out.length - 1] = '<details class="fold-card" style="margin:1.1em 0;"><summary class="fold-summary"><span>' + renderInline(sumM[1]) + '</span></summary><div class="fold-body">';
        } else {
          out.push('<p><strong>' + renderInline(sumM[1]) + '</strong></p>');
        }
        i++;
        continue;
      }

      // Fenced code blocks (\`\`\` or ~~~)
      const fenceM = /^(\`{3,}|~{3,})\\s*([a-zA-Z0-9_+-]*)/.exec(trimmed);
      if (fenceM) {
        const fenceChar = fenceM[1][0];
        const fenceLen = fenceM[1].length;
        const lang = fenceM[2] || '';
        const buf = [];
        i++;
        while (i < lines.length) {
          const closeRe = new RegExp('^' + fenceChar + '{' + fenceLen + ',}\\\\s*$');
          if (closeRe.test(lines[i].trim())) { i++; break; }
          buf.push(lines[i]);
          i++;
        }
        const langAttr = lang ? ' class="language-' + esc(lang) + '"' : '';
        out.push('<pre><code' + langAttr + '>' + esc(buf.join('\\n')) + '</code></pre>');
        continue;
      }

      // Headings (# .. ######) — demote # to <h2> so page retains a single semantic <h1>
      const hM = /^(#{1,6})\\s+(.+?)\\s*#*\\s*$/.exec(trimmed);
      if (hM) {
        const level = Math.min(5, Math.max(2, hM[1].length));
        const id = headingId(hM[2]);
        out.push('<h' + level + ' id="' + esc(id) + '">' + renderInline(hM[2]) + '</h' + level + '>');
        i++;
        continue;
      }

      // Horizontal rule
      if (/^(?:[-*_]\\s*){3,}$/.test(trimmed)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // GFM Table
      if (trimmed.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const headers = splitTableRow(trimmed);
        const aligns = parseTableAligns(lines[i + 1]);
        i += 2;
        const bodyRows = [];
        while (i < lines.length) {
          const rowLine = lines[i].trim();
          if (!rowLine || !rowLine.includes('|')) break;
          if (/^(?:\`\`\`|~~~|#{1,6}\\s|>)/.test(rowLine)) break;
          bodyRows.push(splitTableRow(rowLine));
          i++;
        }
        const thHtml = headers.map((cell, idx) => {
          const al = aligns[idx] ? ' style="text-align:' + aligns[idx] + ';"' : '';
          return '<th' + al + '>' + renderInline(cell) + '</th>';
        }).join('');
        const tbHtml = bodyRows.map((cells) => {
          const tds = headers.map((_, idx) => {
            const al = aligns[idx] ? ' style="text-align:' + aligns[idx] + ';"' : '';
            return '<td' + al + '>' + renderInline(cells[idx] || '') + '</td>';
          }).join('');
          return '<tr>' + tds + '</tr>';
        }).join('');
        out.push('<div class="prose-table-wrap"><table><thead><tr>' + thHtml + '</tr></thead><tbody>' + tbHtml + '</tbody></table></div>');
        continue;
      }

      // Blockquote
      if (/^>\\s?/.test(trimmed)) {
        const qLines = [];
        while (i < lines.length && /^>\\s?/.test(lines[i].trim())) {
          qLines.push(lines[i].trim().replace(/^>\\s?/, ''));
          i++;
        }
        const qParas = [];
        let buf = [];
        for (const ql of qLines) {
          if (!ql.trim()) {
            if (buf.length) { qParas.push('<p>' + renderInline(buf.join(' ')) + '</p>'); buf = []; }
          } else {
            buf.push(ql.trim());
          }
        }
        if (buf.length) qParas.push('<p>' + renderInline(buf.join(' ')) + '</p>');
        out.push('<blockquote>' + qParas.join('') + '</blockquote>');
        continue;
      }

      // Unordered list
      if (/^[-*+]\\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*+]\\s+/.test(lines[i].trim())) {
          let itemText = lines[i].trim().replace(/^[-*+]\\s+/, '');
          if (/^\\[[xX]\\]\\s+/.test(itemText)) {
            itemText = '☑ ' + itemText.replace(/^\\[[xX]\\]\\s+/, '');
          } else if (/^\\[ \\]\\s+/.test(itemText)) {
            itemText = '☐ ' + itemText.replace(/^\\[ \\]\\s+/, '');
          }
          items.push('<li>' + renderInline(itemText) + '</li>');
          i++;
        }
        out.push('<ul>' + items.join('') + '</ul>');
        continue;
      }

      // Ordered list
      if (/^\\d+\\.\\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\\d+\\.\\s+/.test(lines[i].trim())) {
          items.push('<li>' + renderInline(lines[i].trim().replace(/^\\d+\\.\\s+/, '')) + '</li>');
          i++;
        }
        out.push('<ol>' + items.join('') + '</ol>');
        continue;
      }

      // Standalone raw HTML block tags without text (e.g. <p align="center">, </p>, <div ...>)
      if (/^<\\/?(?:p|div|center|picture|source|section|article|header|footer|table|thead|tbody|tr|td|th)\\b[^>]*>$/i.test(trimmed)) {
        i++;
        continue;
      }

      // Paragraph (collect consecutive non-boundary lines)
      const pLines = [trimmed];
      i++;
      while (i < lines.length && !isBlockBoundary(lines[i], lines[i + 1])) {
        const nextT = lines[i].trim();
        if (/^<\\/?(?:p|div|center|picture|source|section|article)\\b[^>]*>$/i.test(nextT)) {
          i++;
          break;
        }
        pLines.push(nextT);
        i++;
      }
      const rendered = renderInline(pLines.join(' ')).trim();
      if (rendered) {
        out.push('<p>' + rendered + '</p>');
      }
    }

    return out.join('\\n');
  };
`;

const compiledRenderer = new Function(
  'esc',
  `${CLIENT_GFM_RENDERER_SOURCE}\nreturn renderGfmMarkdown;`,
)((s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;'),
) as (md: string, ctx: ClientGfmContext) => string;

/**
 * Node-callable wrapper executing the exact same GFM renderer source shipped to browsers.
 */
export function renderClientFallbackMarkdown(md: string, ctx: ClientGfmContext): string {
  return compiledRenderer(md, ctx);
}
