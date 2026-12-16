import { CLIENT_GFM_RENDERER_SOURCE } from './client-markdown.js';

/**
 * Zero-dependency browser runtime emitted once as `/assets/app.<hash>.js`.
 *
 * Responsibilities:
 * 1. Global theme toggle, `/` keyboard search shortcut, delegated copy-to-clipboard buttons.
 * 2. Detail page README tab switching + safe progressive GitHub GFM README fallback (with bilingual auto-detection).
 * 3. Instant client-side search dropdown, Home/Category sort/filter/pagination, and Search page
 *    powered by compact `/data/catalog.<lang>.json` & `/data/cat/<slug>.json`.
 * 4. Static Submit page form -> pre-filled GitHub Issue submission URL generator.
 */
export const APP_CLIENT_SCRIPT = `(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
${CLIENT_GFM_RENDERER_SOURCE}
  const fmtNum = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n || 0);
  const fmtDate = (sec) => {
    if (!sec) return '—';
    const d = new Date(sec * 1000);
    return Number.isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10);
  };
  const fmtRel = (sec, locale) => {
    if (!sec) return '';
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - sec);
    if (diff < 3600) return locale === 'zh' ? '刚刚更新' : 'just now';
    const h = Math.floor(diff / 3600);
    if (h < 24) return locale === 'zh' ? h + ' 小时前' : h + 'h ago';
    const d = Math.floor(h / 24);
    if (d < 30) return locale === 'zh' ? d + ' 天前' : d + 'd ago';
    const m = Math.floor(d / 30);
    if (m < 12) return locale === 'zh' ? m + ' 个月前' : m + 'mo ago';
    return locale === 'zh' ? Math.floor(m / 12) + ' 年前' : Math.floor(m / 12) + 'y ago';
  };
  const ownerFromItem = (item) => {
    const src = item.gh || item.s || '';
    const part = src.split('/')[0] || '';
    return /^[a-zA-Z0-9-]+$/.test(part) ? part : '';
  };
  const dshCmd = (item) => {
    if (item.npm) return 'dsh plugin --profile web add ' + item.npm;
    if (item.gh) {
      if (item.sub) return 'dsh plugin --profile web add "github:' + item.gh + '#path:/' + item.sub + '"';
      return 'dsh plugin --profile web add github:' + item.gh;
    }
    return 'dsh plugin --profile web add ' + (item.n || item.s);
  };

  // 1. Theme toggle
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('dsh-theme', next); } catch {}
    });
  }

  // 2. '/' search focus shortcut
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const input = document.getElementById('hero-search-input');
    if (input) {
      e.preventDefault();
      input.focus();
    }
  });

  // 3. Delegated copy button handler (works for both SSR rows and dynamically rendered rows)
  document.addEventListener('click', async (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-copy-text]') : null;
    if (!btn) return;
    const text = btn.getAttribute('data-copy-text') || '';
    try {
      await navigator.clipboard.writeText(text);
      if (typeof window.pvuv === 'function') {
        window.pvuv('event', 'copy_install_cmd', { command: text.slice(0, 120) });
      }
      const orig = btn.getAttribute('data-label-copy') || 'Copy';
      const done = btn.getAttribute('data-label-copied') || 'Copied';
      const span = btn.querySelector('.copy-label');
      if (span) span.textContent = done;
      else btn.textContent = done;
      setTimeout(() => {
        if (span) span.textContent = orig;
        else btn.textContent = orig;
      }, 1400);
    } catch {}
  });

  // 4. Detail page tab switching (Installation npm/GitHub + README tabs)
  document.querySelectorAll('[data-tab-group]').forEach((group) => {
    group.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-tab-target]') : null;
      if (!btn || !group.contains(btn)) return;
      const target = btn.getAttribute('data-tab-target');
      group.querySelectorAll('[data-tab-target]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-tab-target') === target),
      );
      group.querySelectorAll('.tab-panel').forEach((p) =>
        p.classList.toggle('active', p.id === target),
      );
    });
  });

  // Close category popover on outside click
  document.addEventListener('click', (ev) => {
    document.querySelectorAll('details.cat-dropdown[open]').forEach((dd) => {
      if (!dd.contains(ev.target)) dd.removeAttribute('open');
    });
  });

  // 5. Progressive GitHub GFM README fallback for long-tail plugins without pre-baked README
  const fallbackEl = document.querySelector('[data-readme-fallback]');
  if (fallbackEl) {
    const owner = fallbackEl.getAttribute('data-owner') || '';
    const repo = fallbackEl.getAttribute('data-repo') || '';
    const primaryBranch = fallbackEl.getAttribute('data-branch') || 'main';
    const sub = (fallbackEl.getAttribute('data-subpath') || '').replace(/^\\/+|\\/+$/g, '');
    const pageLocale = fallbackEl.getAttribute('data-locale') || (document.documentElement.lang && document.documentElement.lang.toLowerCase().startsWith('zh') ? 'zh' : 'en');
    if (owner && repo) {
      const makeRawBase = (br) =>
        'https://raw.githubusercontent.com/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/' + encodeURIComponent(br) + (sub ? '/' + sub : '');

      const fetchRawFile = async (br, file) => {
        try {
          const res = await fetch(makeRawBase(br) + '/' + file);
          if (!res.ok) return null;
          const text = await res.text();
          if (!text || text.trim().length < 20 || text.trimStart().startsWith('<!DOCTYPE html')) return null;
          return text.slice(0, 150000);
        } catch {
          return null;
        }
      };

      const isMostlyChinese = (text) => {
        const sample = text.slice(0, 3000);
        const cjk = (sample.match(/[\\u4e00-\\u9fff]/g) || []).length;
        return cjk >= 30;
      };

      (async () => {
        const branches = [primaryBranch, ...(primaryBranch === 'main' ? ['master'] : ['main'])];
        let activeBranch = primaryBranch;
        let defaultMd = null;

        for (const br of branches) {
          for (const f of ['README.md', 'readme.md', 'Readme.md']) {
            const text = await fetchRawFile(br, f);
            if (text) {
              activeBranch = br;
              defaultMd = text;
              break;
            }
          }
          if (defaultMd) break;
        }

        // Discover linked or conventional localized README (e.g. README.zh.md / README_CN.md / README.en.md)
        let zhMd = null;
        let enMd = null;

        if (defaultMd) {
          if (isMostlyChinese(defaultMd)) zhMd = defaultMd;
          else enMd = defaultMd;

          // Check explicit links inside README first (zero wasted 404 probes!)
          const zhLinkM = /\\(((?:\\.\\/)?(?:README|readme)[._-](?:zh(?:[-_]CN)?|cn|chs)\\.md)\\)/i.exec(defaultMd);
          const enLinkM = /\\(((?:\\.\\/)?(?:README|readme)[._-](?:en(?:[-_]US)?)\\.md)\\)/i.exec(defaultMd);

          if (!zhMd) {
            const zhCandidates = [];
            if (zhLinkM) zhCandidates.push(zhLinkM[1].replace(/^\\.\\//, ''));
            if (pageLocale === 'zh') {
              for (const c of ['README.zh.md', 'README.zh-CN.md', 'README_CN.md', 'README_zh.md']) {
                if (!zhCandidates.includes(c)) zhCandidates.push(c);
              }
            }
            for (const c of zhCandidates) {
              const txt = await fetchRawFile(activeBranch, c);
              if (txt) { zhMd = txt; break; }
            }
          }

          if (!enMd && enLinkM) {
            const txt = await fetchRawFile(activeBranch, enLinkM[1].replace(/^\\.\\//, ''));
            if (txt) enMd = txt;
          }
        }

        if (!zhMd && !enMd) {
          fallbackEl.innerHTML = '<p class="muted">' + (pageLocale === 'zh' ? '该仓库暂未提供 README 文档。' : 'README not available in repository.') + '</p>';
          return;
        }

        const ctx = { owner, repo, branch: activeBranch, subpath: sub };
        const tabs = [];
        if (zhMd) tabs.push({ id: 'fallback-doc-zh', label: '中文', html: renderGfmMarkdown(zhMd, ctx) });
        if (enMd) tabs.push({ id: 'fallback-doc-en', label: 'EN', html: renderGfmMarkdown(enMd, ctx) });

        const preferredId = pageLocale === 'zh' ? 'fallback-doc-zh' : 'fallback-doc-en';
        const initialTab = tabs.find((t) => t.id === preferredId) || tabs[0];

        if (tabs.length === 1) {
          fallbackEl.innerHTML = initialTab.html;
          return;
        }

        // Mount interactive 中文 / EN tab switch right inside the docs section bar
        const section = fallbackEl.closest('.docs-section');
        const secBar = section ? section.querySelector('.sec-bar') : null;
        if (secBar && !secBar.querySelector('[data-fallback-tabs]')) {
          const sw = document.createElement('div');
          sw.className = 'seg-switch';
          sw.setAttribute('data-fallback-tabs', '1');
          tabs.forEach((tab) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'seg-btn' + (tab.id === initialTab.id ? ' active' : '');
            btn.textContent = tab.label;
            btn.addEventListener('click', () => {
              sw.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
              fallbackEl.innerHTML = tab.html;
            });
            sw.appendChild(btn);
          });
          const titleEl = secBar.querySelector('.sec-bar-title');
          if (titleEl && titleEl.nextSibling) {
            secBar.insertBefore(sw, titleEl.nextSibling);
          } else {
            secBar.appendChild(sw);
          }
        }
        fallbackEl.innerHTML = initialTab.html;
      })();
    }
  }

  // 6. Cached JSON loader for client-side instant search / sort / filter
  const catalogCache = new Map();
  const loadCatalog = (url) => {
    if (!url) return Promise.resolve([]);
    if (!catalogCache.has(url)) {
      catalogCache.set(
        url,
        fetch(url).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      );
    }
    return catalogCache.get(url);
  };

  const CAT_DOT_COLORS = {
    model: '#2563eb', tool: '#059669', ui: '#4f46e5', theme: '#9333ea', memory: '#0891b2',
    workflow: '#d97706', skill: '#0d9488', session: '#6366f1', devtools: '#334155', security: '#dc2626',
    browser: '#0284c7', fun: '#e11d48', notify: '#ea580c', remote: '#7c3aed', vision: '#db2777',
    voice: '#059669', git: '#f97316', docs: '#2563eb', billing: '#ca8a04', market: '#1d4ed8',
  };

  const renderCardsHtml = (items, opts) => {
    const { pluginBase, searchBase, catBase, copyLabel, copiedLabel, starsLabel, locale } = opts;
    const themesHref = locale === 'zh' ? '/themes/' : '/' + locale + '/themes/';
    return items.map((p) => {
      const href = pluginBase + '/' + p.s.split('/').map(encodeURIComponent).join('/') + '/';
      const cmd = dshCmd(p);
      const sourcePill = p.npm ? '<span class="status-pass">npm</span>' : '<span class="source-gh">GitHub</span>';
      const owner = ownerFromItem(p);
      const initial = esc((p.n || p.s || 'P').slice(0, 1).toUpperCase());
      const avatarAlt = locale === 'zh' ? p.n + ' 作者头像' : p.n + ' author avatar';
      const avatarHtml = owner
        ? '<img class="pcard-avatar" src="https://avatars.githubusercontent.com/' + encodeURIComponent(owner) + '?s=64" alt="' + esc(avatarAlt) + '" width="38" height="38" loading="lazy" decoding="async" />'
        : '<span class="pcard-avatar pcard-avatar-fallback" aria-hidden="true">' + initial + '</span>';
      const tags = Array.isArray(p.t) ? p.t.filter((x) => x && String(x).length <= 24).slice(0, 3) : [];
      const tagsHtml = tags.length
        ? '<div class="pcard-tags">' + tags.map((tag) => {
            const tl = String(tag).toLowerCase();
            if (tl === 'theme' || tl === 'themes' || tl === 'skin') {
              return '<a class="pcard-tag" href="' + esc(themesHref) + '">#' + esc(tag) + '</a>';
            }
            return '<a class="pcard-tag" href="' + esc(searchBase) + '?q=' + encodeURIComponent(tag) + '" rel="nofollow">#' + esc(tag) + '</a>';
          }).join('') + '</div>'
        : '';
      const rel = fmtRel(p.p, locale);
      const metric2 = p.dl > 0 ? '<span class="pcard-metric">' + fmtNum(p.dl) + '/wk</span>' : (rel ? '<span class="pcard-metric">' + esc(rel) + '</span>' : '');
      const desc = p.d || (locale === 'zh' ? 'DeepSeek Harness 开源社区插件。' : 'Open-source plugin for DeepSeek Harness.');
      const catHref = p.c === 'theme' ? themesHref : (catBase || '/categories') + '/' + encodeURIComponent(p.c || 'other') + '/';
      const dotColor = CAT_DOT_COLORS[p.c] || '#2563eb';
      const verBadge = p.v && String(p.v).replace(/^v/i, '') !== '0.0.0' ? '<span class="ver-tag mono">v' + esc(p.v) + '</span>' : '';
      const ghBtn = p.gh
        ? '<a class="pcard-gh-btn" href="https://github.com/' + esc(p.gh) + '" target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"/></svg></a>'
        : '';
      return (
        '<article class="pcard">' +
          '<div class="pcard-top">' +
            '<a class="pcard-cat" href="' + esc(catHref) + '"><span class="cat-dot" style="background:' + dotColor + ';" aria-hidden="true"></span>' + esc(p.c || 'other') + '</a>' +
            '<div class="pcard-badges">' + sourcePill + verBadge + '</div>' +
          '</div>' +
          '<a class="pcard-head" href="' + esc(href) + '">' +
            avatarHtml +
            '<div class="pcard-title-wrap">' +
              '<h3 class="pcard-title">' + esc(p.n) + '</h3>' +
              '<div class="pcard-slug mono">' + esc(p.s) + '</div>' +
            '</div>' +
          '</a>' +
          '<p class="pcard-desc">' + esc(desc) + '</p>' +
          tagsHtml +
          '<div class="pcard-foot">' +
            '<div class="pcard-metrics mono">' +
              '<span class="pcard-metric pcard-metric-star" title="' + esc(starsLabel) + '"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> ' + fmtNum(p.st) + '</span>' +
              metric2 +
            '</div>' +
            '<div class="pcard-actions">' + ghBtn +
              '<button type="button" class="copy-btn row-copy" title="' + esc(cmd) + '" data-copy-text="' + esc(cmd) + '" data-label-copy="' + esc(copyLabel) + '" data-label-copied="' + esc(copiedLabel) + '"><span class="copy-label">' + esc(copyLabel) + '</span></button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  };

  const renderRowsHtml = (items, opts) => {
    const { pluginBase, startRank, copyLabel, copiedLabel, starsLabel } = opts;
    return items.map((p, idx) => {
      const href = pluginBase + '/' + p.s.split('/').map(encodeURIComponent).join('/') + '/';
      const cmd = dshCmd(p);
      const sourcePill = p.npm ? '<span class="status-pass">npm</span>' : '<span class="source-gh">github</span>';
      const secondaryMetric = p.dl > 0 ? fmtNum(p.dl) + '/wk' : fmtDate(p.p);
      return (
        '<tr>' +
          '<td class="col-rank mono muted">' + (startRank + idx) + '</td>' +
          '<td class="col-plugin">' +
            '<a class="row-link" href="' + esc(href) + '">' +
              '<div class="row-title-line">' +
                '<span class="row-name">' + esc(p.n) + '</span>' +
                '<span class="row-slug mono">' + esc(p.s) + '</span>' +
                (p.v ? '<span class="ver-tag mono">v' + esc(p.v) + '</span>' : '') +
              '</div>' +
              (p.d ? '<div class="row-tldr">' + esc(p.d) + '</div>' : '') +
            '</a>' +
          '</td>' +
          '<td class="col-runtime">' + sourcePill + '</td>' +
          '<td class="col-metrics mono">' +
            '<div class="metric-primary" title="' + esc(starsLabel) + '">' +
              '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' +
              '<span>' + fmtNum(p.st) + '</span>' +
            '</div>' +
            '<div class="metric-secondary">' + esc(secondaryMetric) + '</div>' +
          '</td>' +
          '<td class="col-action">' +
            '<button type="button" class="copy-btn row-copy" title="' + esc(cmd) + '" data-copy-text="' + esc(cmd) + '" data-label-copy="' + esc(copyLabel) + '" data-label-copied="' + esc(copiedLabel) + '">' +
              '<span class="copy-label">' + esc(copyLabel) + '</span>' +
            '</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  };

  const sortItems = (list, sortKey) => {
    const arr = list.slice();
    if (sortKey === 'downloads') {
      arr.sort((a, b) => (b.dl - a.dl) || (b.st - a.st) || a.n.localeCompare(b.n));
    } else if (sortKey === 'new' || sortKey === 'recent') {
      arr.sort((a, b) => ((b.p || 0) - (a.p || 0)) || (b.st - a.st));
    } else if (sortKey === 'name') {
      arr.sort((a, b) => a.n.localeCompare(b.n));
    } else {
      arr.sort((a, b) => (b.st - a.st) || (b.dl - a.dl) || a.n.localeCompare(b.n));
    }
    return arr;
  };

  const matchQuery = (item, qLower) => {
    if (!qLower) return true;
    if (item.n.toLowerCase().includes(qLower)) return true;
    if (item.s.toLowerCase().includes(qLower)) return true;
    if (item.npm && item.npm.toLowerCase().includes(qLower)) return true;
    if (item.d && item.d.toLowerCase().includes(qLower)) return true;
    if (Array.isArray(item.t) && item.t.some((t) => String(t).toLowerCase().includes(qLower))) return true;
    return false;
  };

  // 7. Hero instant search dropdown (uses lightweight Top-1000 index first for sub-200ms responsiveness)
  const heroInput = document.getElementById('hero-search-input');
  const heroDd = document.getElementById('hero-search-dropdown');
  if (heroInput && heroDd) {
    const fastUrl = heroDd.getAttribute('data-fast-catalog-url') || '';
    const catalogUrl = heroDd.getAttribute('data-catalog-url') || '';
    const pluginBase = heroDd.getAttribute('data-plugin-base') || '/plugins';
    let timer = null;
    heroInput.addEventListener('input', () => {
      clearTimeout(timer);
      const q = heroInput.value.trim().toLowerCase();
      if (q.length < 2) {
        heroDd.classList.remove('open');
        heroDd.innerHTML = '';
        return;
      }
      timer = setTimeout(async () => {
        let all = await loadCatalog(fastUrl || catalogUrl);
        let hits = [];
        for (let i = 0; i < all.length && hits.length < 7; i++) {
          if (matchQuery(all[i], q)) hits.push(all[i]);
        }
        if (hits.length < 3 && fastUrl && catalogUrl && fastUrl !== catalogUrl) {
          all = await loadCatalog(catalogUrl);
          hits = [];
          for (let i = 0; i < all.length && hits.length < 7; i++) {
            if (matchQuery(all[i], q)) hits.push(all[i]);
          }
        }
        if (hits.length === 0) {
          heroDd.classList.remove('open');
          heroDd.innerHTML = '';
          return;
        }
        heroDd.innerHTML = hits.map((item) => {
          const href = pluginBase + '/' + item.s.split('/').map(encodeURIComponent).join('/') + '/';
          const verTag = item.v && String(item.v).replace(/^v/i, '') !== '0.0.0' ? 'v' + esc(item.v) : '★ ' + fmtNum(item.st);
          return '<a href="' + esc(href) + '"><span><strong>' + esc(item.n) + '</strong> <small class="mono muted">' + esc(item.s) + '</small></span><span class="pill">' + verTag + '</span></a>';
        }).join('');
        heroDd.classList.add('open');
      }, 120);
    });
    document.addEventListener('click', (e) => {
      if (!heroDd.contains(e.target) && e.target !== heroInput) heroDd.classList.remove('open');
    });
  }

  // 8. Interactive Listing Controller (Home & Category pages — Card + Table dual view)
  const readSavedView = () => {
    try {
      const v = localStorage.getItem('dsh-view-mode');
      return v === 'table' || v === 'cards' ? v : 'cards';
    } catch {
      return 'cards';
    }
  };
  const saveView = (v) => {
    try { localStorage.setItem('dsh-view-mode', v); } catch {}
  };

  const listingRoot = document.querySelector('[data-catalog-listing]');
  if (listingRoot) {
    const catalogUrl = listingRoot.getAttribute('data-catalog-url') || '';
    const pluginBase = listingRoot.getAttribute('data-plugin-base') || '/plugins';
    const searchBase = listingRoot.getAttribute('data-search-base') || '/search/';
    const catBase = listingRoot.getAttribute('data-cat-base') || '/categories';
    const copyLabel = listingRoot.getAttribute('data-copy-label') || 'Copy dsh';
    const copiedLabel = listingRoot.getAttribute('data-copied-label') || 'Copied';
    const starsLabel = listingRoot.getAttribute('data-stars-label') || 'Stars';
    const noResults = listingRoot.getAttribute('data-empty-label') || 'No matching plugins found.';
    const locale = listingRoot.getAttribute('data-locale') || 'en';
    const pageSize = 50;

    const state = { sort: 'popular', recent7d: false, themeFilter: 'all', q: '', page: 1, view: readSavedView() };
    const THEME_DARK_RE = /\\b(dark|night|obsidian|black|amoled|dracula|nord|tokyo|midnight|monokai|cyberpunk|neon|shadow|slate|charcoal|catppuccin)\\b|深色|暗黑|夜间|黑夜|赛博|极夜|纯黑/i;
    const THEME_LIGHT_RE = /\\b(light|white|paper|day|latte|solarized|eye|warm|cream|pastel|minimal|clean|claude|apple|macos|notion|github)\\b|浅色|亮色|护眼|暖白|纸感|米白|日间|极简/i;
    const THEME_WALL_RE = /\\b(wallpaper|background|glass|glassmorphism|blur|acrylic|frosted|transparent|anime|live|animated|particle|gradient|aurora|dynamic)\\b|壁纸|背景|毛玻璃|磨砂|半透明|透明|动效|动态|二次元|渐变|极光/i;
    const cardsBox = listingRoot.querySelector('[data-cards-container]');
    const tableBox = listingRoot.querySelector('[data-table-container]');
    const cardsGrid = cardsBox ? cardsBox.querySelector('.pcard-grid') : null;
    const tbody = listingRoot.querySelector('tbody');
    const pager = document.getElementById('catalog-pager');

    const syncViewVisibility = () => {
      if (cardsBox) cardsBox.style.display = state.view === 'cards' ? '' : 'none';
      if (tableBox) tableBox.style.display = state.view === 'table' ? '' : 'none';
      listingRoot.querySelectorAll('[data-view-mode]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-view-mode') === state.view),
      );
      if (state.view === 'table' && tbody && tbody.children.length === 0) {
        renderPage();
      }
    };
    const renderPage = async () => {
      const all = await loadCatalog(catalogUrl);
      const cutoffSec = Math.floor(Date.now() / 1000) - 7 * 86400;
      const qLower = state.q.trim().toLowerCase();
      const filtered = all.filter((item) => {
        if (state.recent7d && (item.p || 0) < cutoffSec) return false;
        if (state.themeFilter === 'dark' || state.themeFilter === 'light' || state.themeFilter === 'wallpaper') {
          const hay = [item.n, item.s, item.d || '', ...(Array.isArray(item.t) ? item.t : [])].join(' ');
          if (state.themeFilter === 'dark' && !THEME_DARK_RE.test(hay)) return false;
          if (state.themeFilter === 'light' && !THEME_LIGHT_RE.test(hay)) return false;
          if (state.themeFilter === 'wallpaper' && !THEME_WALL_RE.test(hay)) return false;
        }
        if (qLower && !matchQuery(item, qLower)) return false;
        return true;
      });
      const sorted = sortItems(filtered, state.sort);
      const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
      if (state.page > totalPages) state.page = totalPages;
      const start = (state.page - 1) * pageSize;
      const slice = sorted.slice(start, start + pageSize);

      if (cardsGrid) {
        cardsGrid.innerHTML = slice.length
          ? renderCardsHtml(slice, { pluginBase, searchBase, catBase, copyLabel, copiedLabel, starsLabel, locale })
          : '<div class="empty-state muted" style="grid-column:1/-1;">' + esc(noResults) + '</div>';
      }
      if (tbody) {
        tbody.innerHTML = slice.length
          ? renderRowsHtml(slice, { pluginBase, startRank: start + 1, copyLabel, copiedLabel, starsLabel })
          : '<tr><td colspan="5" style="text-align:center;padding:36px;" class="muted">' + esc(noResults) + '</td></tr>';
      }

      if (pager) {
        const prevTxt = locale === 'zh' ? '上一页' : locale === 'ja' ? '前へ' : 'Prev';
        const nextTxt = locale === 'zh' ? '下一页' : locale === 'ja' ? '次へ' : 'Next';
        const infoTxt = locale === 'zh'
          ? '第 ' + state.page + ' / ' + totalPages + ' 页 · 共 ' + sorted.length.toLocaleString() + ' 个插件'
          : 'Page ' + state.page + ' / ' + totalPages + ' · ' + sorted.length.toLocaleString() + ' plugins';
        pager.innerHTML =
          (state.page > 1 ? '<button type="button" class="pill" data-page-delta="-1">← ' + prevTxt + '</button>' : '') +
          '<span class="muted">' + infoTxt + '</span>' +
          (state.page < totalPages ? '<button type="button" class="pill" data-page-delta="1">' + nextTxt + ' →</button>' : '');
      }
    };

    listingRoot.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-view-mode');
        if (mode !== 'cards' && mode !== 'table') return;
        state.view = mode;
        saveView(mode);
        syncViewVisibility();
      });
    });
    syncViewVisibility();

    listingRoot.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.sort = btn.getAttribute('data-sort') || 'popular';
        state.page = 1;
        listingRoot.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPage();
      });
    });

    listingRoot.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-filter');
        if (key === 'recent7d') state.recent7d = !state.recent7d;
        state.page = 1;
        const on = state.recent7d;
        btn.classList.toggle('on', on);
        const box = btn.querySelector('.toggle-box');
        if (box) box.textContent = on ? '✓' : '';
        renderPage();
      });
    });

    listingRoot.querySelectorAll('[data-theme-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.themeFilter = btn.getAttribute('data-theme-filter') || 'all';
        state.page = 1;
        listingRoot.querySelectorAll('[data-theme-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPage();
      });
    });

    const listingSearch = listingRoot.querySelector('[data-listing-search]');
    if (listingSearch) {
      let lsTimer = null;
      listingSearch.addEventListener('input', () => {
        clearTimeout(lsTimer);
        lsTimer = setTimeout(() => {
          state.q = listingSearch.value || '';
          state.page = 1;
          renderPage();
        }, 110);
      });
    }

    if (pager) {
      pager.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-page-delta]') : null;
        if (!btn) return;
        const delta = Number.parseInt(btn.getAttribute('data-page-delta') || '0', 10);
        if (!delta) return;
        state.page = Math.max(1, state.page + delta);
        renderPage();
        listingRoot.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  // 9. Client-side Instant Search Page (Card + Table dual view)
  const searchPage = document.querySelector('[data-search-page]');
  if (searchPage) {
    const catalogUrl = searchPage.getAttribute('data-catalog-url') || '';
    const pluginBase = searchPage.getAttribute('data-plugin-base') || '/plugins';
    const searchBase = searchPage.getAttribute('data-search-base') || '/search/';
    const catBase = searchPage.getAttribute('data-cat-base') || '/categories';
    const copyLabel = searchPage.getAttribute('data-copy-label') || 'Copy dsh';
    const copiedLabel = searchPage.getAttribute('data-copied-label') || 'Copied';
    const starsLabel = searchPage.getAttribute('data-stars-label') || 'Stars';
    const noResults = searchPage.getAttribute('data-empty-label') || 'No matching plugins found.';
    const locale = searchPage.getAttribute('data-locale') || 'en';
    const form = document.getElementById('static-search-form');
    const qInput = document.getElementById('hero-search-input');
    const catSel = document.getElementById('search-category');
    const sortSel = document.getElementById('search-sort');
    const statusEl = document.getElementById('search-status');
    const tbody = document.getElementById('search-tbody');
    const tablePanel = document.getElementById('search-table-panel');
    const cardsPanel = document.getElementById('search-cards-panel');
    const pager = document.getElementById('search-pager');
    const pageSize = 50;
    let curPage = 1;
    let searchView = readSavedView();

    const syncSearchView = () => {
      if (cardsPanel) cardsPanel.style.display = searchView === 'cards' ? '' : 'none';
      if (tablePanel) tablePanel.style.display = searchView === 'table' ? '' : 'none';
      searchPage.querySelectorAll('[data-view-mode]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-view-mode') === searchView),
      );
    };

    const params = new URLSearchParams(window.location.search);
    if (qInput && params.get('q')) qInput.value = params.get('q');
    if (catSel && params.get('category')) catSel.value = params.get('category');
    if (sortSel && params.get('sort')) sortSel.value = params.get('sort');
    if (params.get('page')) curPage = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);

    const runSearch = async (syncUrl) => {
      const q = (qInput ? qInput.value : '').trim();
      const cat = catSel ? catSel.value : '';
      const sort = sortSel ? sortSel.value : 'popular';

      if (syncUrl) {
        const next = new URLSearchParams();
        if (q) next.set('q', q);
        if (cat) next.set('category', cat);
        if (sort && sort !== 'popular') next.set('sort', sort);
        if (curPage > 1) next.set('page', String(curPage));
        const qs = next.toString();
        window.history.replaceState(null, '', qs ? '?' + qs : window.location.pathname);
      }

      const all = await loadCatalog(catalogUrl);
      const qLower = q.toLowerCase();
      const filtered = all.filter((item) => {
        if (cat && item.c !== cat) return false;
        return matchQuery(item, qLower);
      });
      const sorted = sortItems(filtered, sort);
      const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
      if (curPage > totalPages) curPage = totalPages;
      const start = (curPage - 1) * pageSize;
      const slice = sorted.slice(start, start + pageSize);

      if (statusEl) {
        statusEl.innerHTML = locale === 'zh'
          ? '共找到 <strong style="color:var(--accent);">' + sorted.length.toLocaleString() + '</strong> 个插件' + (q ? '（关键词：<code>' + esc(q) + '</code>）' : '')
          : 'Found <strong style="color:var(--accent);">' + sorted.length.toLocaleString() + '</strong> plugins' + (q ? ' for <code>' + esc(q) + '</code>' : '');
      }
      if (cardsPanel) {
        cardsPanel.innerHTML = slice.length
          ? renderCardsHtml(slice, { pluginBase, searchBase, catBase, copyLabel, copiedLabel, starsLabel, locale })
          : '<div class="empty-state muted" style="grid-column:1/-1;">' + esc(noResults) + '</div>';
      }
      if (tbody) {
        tbody.innerHTML = slice.length
          ? renderRowsHtml(slice, { pluginBase, startRank: start + 1, copyLabel, copiedLabel, starsLabel })
          : '<tr><td colspan="5" style="text-align:center;padding:36px;" class="muted">' + esc(noResults) + '</td></tr>';
      }
      syncSearchView();
      if (pager) {
        if (totalPages <= 1) {
          pager.innerHTML = '';
        } else {
          const prevTxt = locale === 'zh' ? '上一页' : locale === 'ja' ? '前へ' : 'Prev';
          const nextTxt = locale === 'zh' ? '下一页' : locale === 'ja' ? '次へ' : 'Next';
          pager.innerHTML =
            (curPage > 1 ? '<button type="button" class="pill" data-sp-delta="-1">← ' + prevTxt + '</button>' : '') +
            '<span class="muted">' + curPage + ' / ' + totalPages + '</span>' +
            (curPage < totalPages ? '<button type="button" class="pill" data-sp-delta="1">' + nextTxt + ' →</button>' : '');
        }
      }
    };

    searchPage.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-view-mode');
        if (mode !== 'cards' && mode !== 'table') return;
        searchView = mode;
        saveView(mode);
        syncSearchView();
      });
    });

    let debounce = null;
    if (form) form.addEventListener('submit', (e) => { e.preventDefault(); curPage = 1; runSearch(true); });
    if (qInput) qInput.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(() => { curPage = 1; runSearch(true); }, 120); });
    if (catSel) catSel.addEventListener('change', () => { curPage = 1; runSearch(true); });
    if (sortSel) sortSel.addEventListener('change', () => { curPage = 1; runSearch(true); });
    if (pager) {
      pager.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-sp-delta]') : null;
        if (!btn) return;
        curPage = Math.max(1, curPage + Number.parseInt(btn.getAttribute('data-sp-delta') || '0', 10));
        runSearch(true);
        searchPage.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    runSearch(false);
  }

  // 9b. Guided Local DSH Web Install Modal + customizable port + optional direct-launch preference
  const dlBtns = Array.from(document.querySelectorAll('[data-dsh-deeplink-btn]'));
  const portBtn = document.querySelector('[data-dsh-port-btn]');
  const installModal = document.getElementById('dsh-install-modal');
  if (dlBtns.length > 0 || installModal) {
    const getPort = () => {
      try {
        const p = localStorage.getItem('dsh-local-port');
        if (p && /^\\d{2,5}$/.test(p)) return p;
      } catch {}
      return '3080';
    };
    const isDirectLaunch = () => {
      try { return localStorage.getItem('dsh-direct-launch') === '1'; } catch { return false; }
    };
    const portInput = installModal ? installModal.querySelector('[data-dsh-port-input]') : null;
    const launchBtn = installModal ? installModal.querySelector('[data-dsh-modal-launch]') : null;
    const directToggle = installModal ? installModal.querySelector('[data-dsh-direct-toggle]') : null;

    const applyPort = (port) => {
      const clean = /^\\d{2,5}$/.test(String(port || '').trim()) ? String(port).trim() : '3080';
      dlBtns.forEach((btn) => {
        const target = btn.getAttribute('data-install-target') || '';
        btn.setAttribute('href', 'http://127.0.0.1:' + clean + '/#dsh-plugin-install=' + encodeURIComponent(target));
      });
      if (launchBtn) {
        const target = launchBtn.getAttribute('data-install-target') || '';
        launchBtn.setAttribute('href', 'http://127.0.0.1:' + clean + '/#dsh-plugin-install=' + encodeURIComponent(target));
      }
      if (portInput && portInput.value !== clean) portInput.value = clean;
      const valEl = document.querySelector('[data-dsh-port-val]');
      if (valEl) valEl.textContent = clean;
    };

    const openModal = () => {
      if (!installModal) return;
      applyPort(getPort());
      if (directToggle) directToggle.checked = isDirectLaunch();
      installModal.hidden = false;
      document.body.style.overflow = 'hidden';
    };
    const closeModal = () => {
      if (!installModal || installModal.hidden) return;
      installModal.hidden = true;
      document.body.style.overflow = '';
    };

    applyPort(getPort());

    dlBtns.forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        if (!installModal) return;
        if (isDirectLaunch()) return; // Power user opted into direct jump
        ev.preventDefault();
        openModal();
      });
    });

    if (portBtn) {
      portBtn.addEventListener('click', () => {
        if (installModal) {
          openModal();
          if (portInput) { portInput.focus(); portInput.select(); }
        }
      });
    }

    if (portInput) {
      portInput.addEventListener('input', () => {
        const digits = portInput.value.replace(/[^\\d]/g, '').slice(0, 5);
        if (portInput.value !== digits) portInput.value = digits;
        if (/^\\d{2,5}$/.test(digits)) {
          try { localStorage.setItem('dsh-local-port', digits); } catch {}
          applyPort(digits);
        }
      });
    }

    if (directToggle) {
      directToggle.addEventListener('change', () => {
        try { localStorage.setItem('dsh-direct-launch', directToggle.checked ? '1' : '0'); } catch {}
      });
    }

    if (installModal) {
      installModal.addEventListener('click', (ev) => {
        if (ev.target === installModal || (ev.target && ev.target.closest && ev.target.closest('[data-dsh-modal-close]'))) {
          closeModal();
        }
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !installModal.hidden) closeModal();
      });
    }
  }

  // 10. Static Submit Form -> Pre-filled GitHub Issue
  const submitForm = document.getElementById('submit-plugin-form');
  if (submitForm) {
    const targetInput = document.getElementById('target');
    const hintSelect = document.getElementById('source_hint');
    const resultEl = document.getElementById('submit-result');
    const repo = (submitForm.getAttribute('data-github-repo') || '').trim();

    document.querySelectorAll('.ex-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (targetInput) targetInput.value = btn.getAttribute('data-fill') || '';
      });
    });

    submitForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const target = (targetInput ? targetInput.value : '').trim();
      const hint = (hintSelect ? hintSelect.value : '').trim() || 'auto';
      if (!target) return;
      if (!repo) {
        if (resultEl) {
          resultEl.innerHTML = '<span style="color:var(--warn);">Configure GITHUB_REPO environment variable during static build to enable one-click GitHub Issue intake.</span>';
        }
        return;
      }
      const title = '[Submit] ' + target;
      const body = '### Plugin Target\\n' + target + '\\n\\n### Source Hint\\n' + hint + '\\n\\n---\\n_Submitted via DSH Plugin Store._';
      const qs = new URLSearchParams({
        template: 'plugin-submission.yml',
        labels: 'plugin-submission',
        title,
        body,
      });
      const url = 'https://github.com/' + repo + '/issues/new?' + qs.toString();
      if (resultEl) {
        resultEl.innerHTML = '<span style="color:var(--ok);">Ready — <a class="link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Open GitHub Issue to submit →</a></span>';
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }
  // 11. AI News & Daily Digest category filter pills
  document.querySelectorAll('[data-news-filter-root]').forEach((root) => {
    const pills = root.querySelectorAll('[data-news-filter]');
    const items = root.querySelectorAll('[data-news-cat]');
    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const target = pill.getAttribute('data-news-filter') || 'all';
        pills.forEach((p) => p.classList.toggle('active', p === pill));
        items.forEach((el) => {
          const cat = el.getAttribute('data-news-cat') || '';
          el.style.display = target === 'all' || cat === target ? '' : 'none';
        });
      });
    });
  });

  // 12. Broken / hotlink-blocked / tiny tracking image auto-fallback guard
  document.querySelectorAll('img[data-safe-img]').forEach((img) => {
    const mode = img.getAttribute('data-safe-img');
    const handleBad = () => {
      if (mode === 'cover') {
        img.style.display = 'none';
        if (img.nextElementSibling) img.nextElementSibling.style.display = 'block';
      } else {
        const fig = img.closest('figure');
        if (fig) fig.remove();
      }
    };
    const check = () => {
      if (!img.complete) return;
      if (img.naturalWidth < 120 || img.naturalHeight < 60) handleBad();
    };
    img.addEventListener('error', handleBad);
    img.addEventListener('load', check);
    if (img.complete) check();
  });

  // 13. Article TOC active section scroll spy
  const tocNav = document.querySelector('[data-toc-nav]');
  if (tocNav && 'IntersectionObserver' in window) {
    const links = Array.from(tocNav.querySelectorAll('[data-toc-id]'));
    const targets = links.map((a) => document.getElementById(a.getAttribute('data-toc-id') || '')).filter(Boolean);
    if (targets.length > 0) {
      const setActive = (id) => {
        links.forEach((a) => a.classList.toggle('active', a.getAttribute('data-toc-id') === id));
      };
      setActive(targets[0].id);
      const obs = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) setActive(e.target.id);
          }
        },
        { rootMargin: '-12% 0px -70% 0px', threshold: 0 },
      );
      targets.forEach((t) => obs.observe(t));
    }
  }

  // 14. Chinese browser visitor prompt on /en/ pages (SEO-safe: never auto-redirects bots)
  (() => {
    const htmlLang = (document.documentElement.lang || '').toLowerCase();
    const isEnPage = htmlLang === 'en' || location.pathname === '/en' || location.pathname.startsWith('/en/');
    if (!isEnPage) return;
    const langs = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || ''];
    const prefersZh = langs.some((l) => /^zh(?:[-_]|$)/i.test(String(l || '')));
    if (!prefersZh) return;
    try {
      if (sessionStorage.getItem('dsh-lang-prompt-dismissed') === '1') return;
    } catch {}

    const zhSwitchLink = document.querySelector('.lang-switch a[href]:not(.active)');
    const zhHref = zhSwitchLink
      ? zhSwitchLink.getAttribute('href') + location.search + location.hash
      : (location.pathname.replace(/^\\/en(\\/|$)/, '/') || '/') + location.search + location.hash;

    const backdrop = document.createElement('div');
    backdrop.className = 'dsh-modal-backdrop dsh-lang-modal';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'dsh-lang-prompt-title');
    backdrop.innerHTML =
      '<div class="dsh-modal-card dsh-lang-card">' +
        '<div class="dsh-modal-head">' +
          '<div>' +
            '<div class="dsh-modal-kicker mono">LANGUAGE SUGGESTION</div>' +
            '<h2 id="dsh-lang-prompt-title">检测到您的浏览器语言为中文</h2>' +
          '</div>' +
          '<button type="button" class="dsh-modal-close" data-lang-dismiss aria-label="关闭">✕</button>' +
        '</div>' +
        '<p class="dsh-lang-desc">当前正在浏览英文版 DeepSeek Guide，是否切换到对应的中文页面？</p>' +
        '<div class="dsh-lang-actions">' +
          '<a class="btn-dsh-install" href="' + esc(zhHref) + '">进入中文页面 →</a>' +
          '<button type="button" class="dsh-lang-stay" data-lang-dismiss>继续浏览英文版</button>' +
        '</div>' +
      '</div>';

    const dismiss = () => {
      try { sessionStorage.setItem('dsh-lang-prompt-dismissed', '1'); } catch {}
      backdrop.remove();
    };
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop || (ev.target && ev.target.closest && ev.target.closest('[data-lang-dismiss]'))) {
        dismiss();
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && document.body.contains(backdrop)) dismiss();
    });
    document.body.appendChild(backdrop);
  })();
})();
`.trim();
