/**
 * Unified warm editorial stylesheet extracted from apps/web (BaseLayout + HomeView +
 * PluginTable + CategoryView + PluginDetailView + SearchView + SubmitView).
 *
 * Emitted ONCE as `/assets/app.<hash>.css` so 31,000+ static HTML pages share a single
 * browser-cached stylesheet instead of duplicating ~12 KB inline per page (~370 MB saved).
 */
export const APP_STYLESHEET = `
:root,
[data-theme="light"] {
  --bg: #f6f3ec;
  --surface: #ffffff;
  --surface-2: #efeae0;
  --surface-hover: #f7f4ee;
  --border: #e4ddd0;
  --border-strong: #cec5b4;
  --text: #1c1917;
  --text-2: #57534e;
  --text-muted: #7c7469;
  --accent: #c84b31;
  --accent-hover: #a83a22;
  --accent-soft: rgba(200, 75, 49, 0.09);
  --accent-border: rgba(200, 75, 49, 0.28);
  --on-accent: #ffffff;
  --ok: #15803d;
  --warn: #b45309;
  --danger: #b91c1c;
  --code-bg: #1e1b18;
  --code-border: #332e29;
  --code-text: #f3efe8;
  --shadow-sm: 0 1px 2px rgba(28, 25, 23, 0.05), 0 1px 1px rgba(28, 25, 23, 0.03);
  --shadow-md: 0 8px 24px rgba(28, 25, 23, 0.08);
  --mono: ui-monospace, "JetBrains Mono", "SF Mono", "Cascadia Code", Menlo, Monaco, Consolas, monospace;
  --sans: "Inter", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
[data-theme="dark"] {
  --bg: #161412;
  --surface: #1f1c19;
  --surface-2: #282420;
  --surface-hover: #2c2723;
  --border: #322d27;
  --border-strong: #494139;
  --text: #f3efe8;
  --text-2: #bbb2a5;
  --text-muted: #8c8376;
  --accent: #e06a52;
  --accent-hover: #ec826c;
  --accent-soft: rgba(224, 106, 82, 0.14);
  --accent-border: rgba(224, 106, 82, 0.36);
  --on-accent: #161412;
  --ok: #34d399;
  --warn: #fbbf24;
  --danger: #f87171;
  --code-bg: #100e0d;
  --code-border: #2e2924;
  --code-text: #f3efe8;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.28);
  --shadow-md: 0 14px 36px rgba(0, 0, 0, 0.45);
}
* { box-sizing: border-box; }
html { color-scheme: light; }
html[data-theme="dark"] { color-scheme: dark; }
body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: var(--sans);
  background: var(--bg);
  color: var(--text);
  font-size: 14px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
a.link { color: var(--accent); }
a.link:hover { color: var(--accent-hover); text-decoration: underline; }
code, pre { font-family: var(--mono); font-size: 12.5px; }
.wrap { max-width: 1080px; width: 100%; margin: 0 auto; padding: 0 24px; }

/* Sticky Warm Editorial Header */
header.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 62px;
  background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}
.header-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand-group { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-weight: 700;
  font-size: 15px;
  letter-spacing: -0.025em;
  color: var(--text);
}
.brand-logo-icon { color: var(--accent); flex-shrink: 0; }
.nav-links {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 18px;
  font-size: 13.5px;
  color: var(--text-2);
}
.nav-links a {
  padding: 5px 10px;
  border-radius: 6px;
  transition: color 150ms ease, background 150ms ease;
}
.nav-links a:hover { color: var(--text); background: var(--surface-2); }
.nav-links a.active { color: var(--accent); font-weight: 600; background: var(--accent-soft); }
.header-right { display: flex; align-items: center; gap: 8px; font-size: 12.5px; }
.lang-switch {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 7px;
  padding: 2px;
  background: var(--surface);
}
.lang-switch a {
  padding: 3px 8px;
  border-radius: 5px;
  color: var(--text-muted);
  transition: all 150ms ease;
}
.lang-switch a:hover { color: var(--text); }
.lang-switch a.active { background: var(--surface-2); color: var(--text); font-weight: 600; }
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface);
  color: var(--text-2);
  cursor: pointer;
  transition: border-color 150ms ease, color 150ms ease, background 150ms ease;
}
.icon-btn:hover { border-color: var(--border-strong); color: var(--text); background: var(--surface-2); }

main.wrap { flex: 1 0 auto; padding: 48px 24px 88px; }

/* Shared Primitives */
.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: var(--shadow-sm);
}
.page-breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
  color: var(--text-muted);
}
.page-breadcrumb a:hover { color: var(--accent); }
.page-breadcrumb .sep { opacity: 0.45; }
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 16px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 24px;
}
.page-header h1 {
  margin: 0;
  font-size: clamp(24px, 2.75vw, 30px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.2;
}
.page-header p { margin: 8px 0 0; font-size: 14.5px; color: var(--text-2); max-width: 680px; }
.pager-bar, .home-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 24px;
  font-size: 12.5px;
}
.pager-bar button, .home-pager button, .pager-bar a, .home-pager a { cursor: pointer; }
.pager-bar a:hover, .home-pager a:hover, .pager-bar button:hover, .home-pager button:hover {
  border-color: var(--accent-border);
  color: var(--accent);
}
.mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
.muted { color: var(--text-muted); }
.sec-text { color: var(--text-2); }
.pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-2);
  font-size: 11.5px;
  font-family: var(--mono);
  white-space: nowrap;
}
.pill-accent {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.cmd-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
  background: var(--code-bg);
  border: 1px solid var(--code-border);
  border-radius: 8px;
  font-family: var(--mono);
  font-size: 13px;
  color: var(--code-text);
}
.cmd-box code {
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
  color: var(--code-text);
}
.cmd-prefix { color: var(--accent); user-select: none; margin-right: 7px; font-weight: 700; }
.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 12px;
  font-family: var(--sans);
  font-weight: 500;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text-2);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 150ms ease;
}
.copy-btn:hover { color: var(--text); border-color: var(--accent-border); background: var(--surface-hover); }
.cmd-box .copy-btn {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.16);
  color: #f3efe8;
}
.cmd-box .copy-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(255, 255, 255, 0.3);
  color: #ffffff;
}

/* Tables & Prose */
.table-wrap { overflow-x: auto; }
.empty-state {
  padding: 40px 20px;
  text-align: center;
  border: 1px dashed var(--border);
  border-radius: 8px;
}
table.data-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
table.data-table th {
  text-align: left;
  padding: 11px 14px;
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border);
  background: var(--surface-hover);
}
table.data-table td {
  padding: 13px 14px;
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
}
table.data-table tr:last-child td { border-bottom: 0; }
table.data-table tbody tr { transition: background 120ms ease; }
table.data-table tbody tr:hover { background: var(--surface-hover); }

.col-rank { width: 44px; text-align: right !important; padding-right: 12px !important; font-size: 12px; }
.col-runtime { width: 86px; white-space: nowrap; }
.col-metrics { width: 112px; text-align: right !important; white-space: nowrap; }
.col-action { width: 108px; text-align: right !important; white-space: nowrap; }
.row-link { display: block; color: inherit; }
.row-title-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.row-name { font-weight: 600; font-size: 14px; color: var(--text); transition: color 120ms ease; }
.lb-table tbody tr:hover .row-name { color: var(--accent); }
.ver-tag {
  font-size: 11.5px;
  color: var(--text-muted);
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-2);
}
.row-slug { font-size: 11.5px; margin-top: 2px; }
.row-tldr {
  font-size: 13px;
  margin-top: 4px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.metric-primary {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  font-size: 13px;
  color: var(--text);
}
.metric-primary svg { color: var(--text-muted); }
.metric-secondary { font-size: 11.5px; margin-top: 2px; }
.row-copy { font-size: 11.5px; padding: 4px 8px; }

.prose { color: var(--text-2); font-size: 14.5px; line-height: 1.75; }
.prose h1, .prose h2, .prose h3 {
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 1.45em 0 0.65em;
  line-height: 1.3;
}
.prose h1 { font-size: 21px; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
.prose h2 { font-size: 17px; }
.prose h3 { font-size: 15px; }
.prose a { color: var(--accent); }
.prose a:hover { color: var(--accent-hover); text-decoration: underline; }
.prose code {
  background: var(--surface-2);
  border: 1px solid var(--border);
  padding: 1px 5px;
  border-radius: 4px;
  color: var(--text);
}
.prose pre {
  background: var(--code-bg);
  border: 1px solid var(--code-border);
  color: var(--code-text);
  padding: 14px 16px;
  border-radius: 8px;
  overflow-x: auto;
}
.prose pre code { background: transparent; border: 0; padding: 0; color: inherit; }
.prose blockquote {
  margin: 1em 0;
  padding: 4px 16px;
  border-left: 3px solid var(--accent);
  color: var(--text-muted);
}
.prose img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--border); }
.prose table { width: 100%; border-collapse: collapse; margin: 1em 0; }
.prose th, .prose td { border: 1px solid var(--border); padding: 8px 11px; text-align: left; }

/* Home Hero & Controls */
.hero {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 36px;
  align-items: center;
  padding: 4px 0 36px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 28px;
}
.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 12px;
  color: var(--accent);
  font-weight: 600;
}
.hero h1 {
  margin: 0 0 12px;
  font-size: clamp(24px, 2.75vw, 31px);
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.03em;
  text-wrap: balance;
}
.hero p { margin: 0; font-size: 15px; line-height: 1.65; max-width: 540px; }
.try-label { font-size: 11px; letter-spacing: 0.08em; margin-bottom: 8px; font-weight: 600; }
.index-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  font-size: 11.5px;
  box-shadow: var(--shadow-sm);
}
.index-url {
  color: var(--accent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.search-section { margin-bottom: 24px; }
.hero-search { position: relative; display: flex; align-items: center; margin-bottom: 14px; }
.hero-search .search-icon { position: absolute; left: 15px; color: var(--text-muted); pointer-events: none; }
.hero-search input {
  width: 100%;
  height: 46px;
  padding: 0 44px 0 42px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  color: var(--text);
  font-size: 14.5px;
  outline: none;
  box-shadow: var(--shadow-sm);
  transition: border-color 150ms ease, box-shadow 150ms ease;
}
.hero-search input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.hero-search input::placeholder { color: var(--text-muted); }
.kbd-hint {
  position: absolute;
  right: 13px;
  padding: 2px 7px;
  font-size: 11px;
  color: var(--text-muted);
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  pointer-events: none;
}
.search-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: var(--surface);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  box-shadow: var(--shadow-md);
  z-index: 40;
  display: none;
  overflow: hidden;
}
.search-dropdown.open { display: block; }
.search-dropdown a {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 11px 15px;
  border-bottom: 1px solid var(--border);
  gap: 10px;
}
.search-dropdown a:last-child { border-bottom: 0; }
.search-dropdown a:hover { background: var(--surface-hover); }
.cat-strip { display: flex; flex-wrap: wrap; gap: 7px; }
.cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 12.5px;
  color: var(--text-2);
  transition: all 140ms ease;
}
.cat-pill:hover { border-color: var(--accent-border); color: var(--text); }
.cat-pill.active {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 16px;
}
.lb-tabs, .cat-sort-tabs { display: flex; gap: 20px; }
.lb-tabs button, .cat-sort-tabs button {
  padding: 9px 2px 11px;
  font-size: 13.5px;
  font-family: var(--sans);
  color: var(--text-muted);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  cursor: pointer;
  transition: color 140ms ease;
}
.lb-tabs button:hover, .cat-sort-tabs button:hover { color: var(--text); }
.lb-tabs button.active, .cat-sort-tabs button.active {
  color: var(--accent);
  font-weight: 600;
  border-bottom-color: var(--accent);
}
.filter-toggles { display: flex; gap: 8px; padding-bottom: 8px; }
.toggle-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 12px;
  font-family: var(--sans);
  color: var(--text-2);
  cursor: pointer;
  transition: all 140ms ease;
}
.toggle-pill:hover { border-color: var(--border-strong); color: var(--text); }
.toggle-pill.on {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.toggle-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1px solid var(--border-strong);
  font-size: 10px;
  line-height: 1;
}
.toggle-pill.on .toggle-box {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--on-accent);
}

/* Home FAQ */
.home-faq { margin-top: 44px; padding-top: 28px; border-top: 1px solid var(--border); }
.home-faq h2 { margin: 0 0 16px; font-size: 16px; font-weight: 700; letter-spacing: -0.02em; color: var(--text); }
.faq-list { display: flex; flex-direction: column; gap: 10px; }
.faq-item { padding: 0; overflow: hidden; }
.faq-q {
  padding: 13px 18px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.faq-q::-webkit-details-marker { display: none; }
.faq-q::after { content: '+'; font-family: var(--mono); color: var(--text-muted); font-size: 15px; margin-left: 12px; }
.faq-item[open] .faq-q::after { content: '−'; color: var(--accent); }
.faq-a { margin: 0; padding: 0 18px 15px; font-size: 13.5px; line-height: 1.7; color: var(--text-2); }

/* Detail Page */
.detail-wrap { width: 100%; }
.plate { padding: 24px 28px; margin-bottom: 20px; }
.plate-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.kicker { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.09em; color: var(--accent); }
.plate-ext-links { display: flex; align-items: center; gap: 10px; font-size: 12.5px; }
.ext-link {
  color: var(--text-2);
  border: 1px solid var(--border);
  background: var(--surface-2);
  padding: 4px 10px;
  border-radius: 6px;
  transition: border-color 120ms ease, color 120ms ease;
}
.ext-link:hover { color: var(--accent); border-color: var(--accent-border); }
.plate-title {
  margin: 0 0 18px;
  font-size: clamp(24px, 3.2vw, 32px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.2;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.title-slug-pair { display: inline; }
.title-owner { color: var(--text-muted); font-weight: 500; }
.ver-pill { font-size: 12px; vertical-align: middle; }
.spec-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 28px;
  margin: 0 0 16px;
  padding: 14px 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}
.spec-item { display: flex; flex-direction: column; gap: 3px; }
.spec-item dt { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); }
.spec-item dd { margin: 0; font-size: 13.5px; font-weight: 600; color: var(--text); }
.spec-link { color: var(--accent); }
.spec-link:hover { color: var(--accent-hover); text-decoration: underline; }
.spec-compat { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.plate-desc { margin: 0 0 14px; font-size: 15px; line-height: 1.65; color: var(--text-2); }
.tag-row { display: flex; flex-wrap: wrap; gap: 6px; }

.install-hero { padding: 22px 26px; margin-bottom: 28px; border-color: var(--accent-border); background: var(--surface); }
.install-hero-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
.install-hero-head h2 { margin: 0; font-size: 15.5px; font-weight: 700; letter-spacing: -0.015em; }
.install-cmd-group { display: flex; flex-direction: column; gap: 6px; }
.secondary-cmd { margin-top: 14px; }
.cmd-comment { font-size: 12px; color: var(--text-muted); }
.install-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 16px;
  border-radius: 8px;
  background: var(--code-bg);
  border: 1px solid var(--code-border);
}
.install-code {
  font-family: var(--mono);
  font-size: 14px;
  font-weight: 500;
  color: var(--code-text);
  overflow-x: auto;
  white-space: nowrap;
  flex: 1;
  background: transparent !important;
  padding: 0 !important;
  border: 0 !important;
}
.cmd-dollar { color: var(--accent); font-weight: 700; margin-right: 8px; user-select: none; }
.install-copy-btn {
  flex-shrink: 0;
  padding: 8px 16px;
  border-radius: 6px;
  border: 1px solid var(--accent);
  background: var(--accent);
  color: var(--on-accent);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease;
  white-space: nowrap;
}
.install-copy-btn:hover { background: var(--accent-hover); border-color: var(--accent-hover); }

.section-block { margin-bottom: 26px; }
.section-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px; }
.overview-card { padding: 24px 28px; border-left: 3px solid var(--accent); background: var(--surface); }
.overview-card .prose { font-size: 14.5px; line-height: 1.78; color: var(--text-2); }
.overview-card .prose h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 22px 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text);
}
.overview-card .prose h3::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent);
  flex-shrink: 0;
}
.overview-card .prose h3:first-child { margin-top: 0; }
.overview-card .prose p { margin: 0 0 12px; }
.overview-card .prose p:first-child { margin-top: 0; }
.overview-card .prose p:last-child { margin-bottom: 0; }
.overview-card .prose ul, .overview-card .prose ol { margin: 6px 0 14px; padding-left: 20px; }
.overview-card .prose li { margin: 6px 0; }
.overview-card .prose strong { color: var(--text); font-weight: 650; }

.doc-tabs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.doc-tabs { display: flex; gap: 18px; overflow-x: auto; overflow-y: hidden; margin-bottom: -1px; }
.doc-tab-btn {
  padding: 8px 2px 10px;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.doc-tab-btn:hover { color: var(--text); }
.doc-tab-btn.active { color: var(--accent); font-weight: 600; border-bottom-color: var(--accent); }
.translate-readme-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  margin-bottom: 6px;
  border-radius: 999px;
  border: 1px solid var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
  white-space: nowrap;
}
.translate-readme-btn:hover { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.doc-body { padding: 24px 28px; }
.trans-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 16px;
  border-radius: 6px;
  border: 1px solid var(--accent-border);
  background: var(--accent-soft);
  font-size: 12px;
  color: var(--accent);
}
.tab-panel { display: none; }
.tab-panel.active { display: block; }

.secondary-meta-stack { display: flex; flex-direction: column; gap: 10px; margin-top: 20px; margin-bottom: 24px; }
.fold-card { overflow: hidden; }
.fold-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 16px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-2);
  cursor: pointer;
  user-select: none;
  list-style: none;
}
.fold-summary::-webkit-details-marker { display: none; }
.fold-summary:hover { color: var(--text); background: var(--surface-hover); }
.fold-body { border-top: 1px solid var(--border); overflow-x: auto; }

/* Search & Submit Forms */
.search-bar-form { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 22px; }
.field {
  height: 44px;
  padding: 0 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  font-size: 14px;
  outline: none;
  box-shadow: var(--shadow-sm);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
.field:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.field-grow { flex: 1 1 280px; }
.btn-primary {
  height: 44px;
  padding: 0 22px;
  background: var(--accent);
  color: var(--on-accent);
  border: 0;
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: background 140ms ease;
}
.btn-primary:hover { background: var(--accent-hover); }

.submit-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(260px, 1fr); gap: 24px; align-items: start; }
.submit-card, .guide-card { padding: 24px 28px; }
.form-row { margin-bottom: 18px; }
.form-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 7px; }
.form-input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  font-size: 13.5px;
  outline: none;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
.form-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.examples { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 9px; }
.ex-btn { cursor: pointer; transition: border-color 120ms ease, color 120ms ease; }
.ex-btn:hover { border-color: var(--accent-border); color: var(--accent); }
.btn-submit-main {
  width: 100%;
  height: 44px;
  border: 0;
  border-radius: 8px;
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: background 140ms ease;
}
.btn-submit-main:hover { background: var(--accent-hover); }
.guide-title { font-size: 14px; font-weight: 700; margin-bottom: 12px; color: var(--text); }
.guide-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13.5px;
  color: var(--text-2);
  line-height: 1.65;
}

footer.site-footer {
  flex-shrink: 0;
  border-top: 1px solid var(--border);
  background: color-mix(in srgb, var(--surface-2) 45%, var(--bg));
  padding: 22px 0;
  font-size: 12.5px;
  color: var(--text-muted);
}
footer.site-footer a:hover { color: var(--accent); }

/* AI News & Daily Digest Editorial Styles */
.home-news-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 20px;
  margin-bottom: 24px;
  border-left: 3px solid var(--accent);
  flex-wrap: wrap;
}
.home-news-strip-left { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
.home-news-strip-title { font-size: 15px; font-weight: 700; color: var(--text); line-height: 1.35; }
.home-news-strip-title:hover { color: var(--accent); }
.home-news-strip-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

.digest-spotlight {
  padding: 24px 28px;
  margin-bottom: 26px;
  border-left: 3px solid var(--accent);
}
.digest-spotlight-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
  font-size: 12px;
}
.digest-spotlight h2 {
  margin: 0 0 10px;
  font-size: clamp(19px, 2.3vw, 23px);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.3;
}
.digest-spotlight h2 a:hover { color: var(--accent); }
.digest-spotlight p { margin: 0 0 16px; font-size: 14.5px; line-height: 1.7; }
.digest-spotlight-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.digest-cta { display: inline-flex; align-items: center; height: 38px; padding: 0 18px; font-size: 13.5px; }

.news-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.news-card {
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 140ms ease, transform 140ms ease;
}
.news-card:hover { border-color: var(--accent-border); }
.news-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  flex-wrap: wrap;
}
.news-card-title { margin: 0; font-size: 16.5px; font-weight: 750; line-height: 1.38; letter-spacing: -0.015em; }
.news-card-title a:hover { color: var(--accent); }
.news-card-excerpt { margin: 0; font-size: 13.5px; line-height: 1.65; }
.news-card-takeaway {
  font-size: 13px;
  line-height: 1.6;
  padding: 8px 12px;
  border-radius: 7px;
  background: var(--surface-2);
  color: var(--text-2);
}
.news-card-takeaway strong { color: var(--accent); }
.news-card-foot {
  margin-top: auto;
  padding-top: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.news-article-h1 {
  margin: 0 0 14px;
  font-size: clamp(24px, 3vw, 31px);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.25;
}
.takeaway-box, .trends-box {
  padding: 14px 18px;
  border-radius: 9px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  margin-top: 14px;
}
.takeaway-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--accent);
  margin-bottom: 6px;
}
.takeaway-box p { margin: 0; font-size: 14px; font-weight: 500; color: var(--text); line-height: 1.65; }
.trends-box ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--text); }
.news-article-body { padding: 28px 32px; }
.news-article-body .prose h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 24px 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
  font-size: 16px;
}
.news-article-body .prose h3::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent);
  flex-shrink: 0;
}
.news-sources-box {
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}
.source-links-row { display: flex; gap: 10px; flex-wrap: wrap; }
.related-news-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.related-news-item { padding: 16px 18px; display: block; transition: border-color 140ms ease; }
.related-news-item:hover { border-color: var(--accent-border); }
.related-news-title { font-size: 14.5px; font-weight: 700; color: var(--text); line-height: 1.4; }
.related-news-item:hover .related-news-title { color: var(--accent); }

.digest-section { margin-bottom: 30px; }
.digest-section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 14px;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.digest-items-list { display: flex; flex-direction: column; gap: 14px; }
.digest-entry { padding: 18px 22px; }
.digest-entry-head { display: flex; gap: 16px; align-items: flex-start; }
.digest-rank {
  font-size: 13px;
  font-weight: 700;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 7px;
  padding: 4px 8px;
  flex-shrink: 0;
  margin-top: 2px;
}
.digest-entry-main { flex: 1; min-width: 0; }
.digest-entry-main h3 { margin: 0; font-size: 16.5px; font-weight: 750; line-height: 1.38; }
.digest-entry-main h3 a:hover { color: var(--accent); }
.digest-entry-links { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; }
.digest-nav-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 32px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}

@media (max-width: 820px) {
  .news-grid, .related-news-grid { grid-template-columns: 1fr; }
  .news-article-body { padding: 20px; }
}

@media (max-width: 820px) {
  .hero { grid-template-columns: 1fr; gap: 20px; }
  .col-runtime { display: none; }
  .submit-grid { grid-template-columns: 1fr; }
}
@media (max-width: 680px) {
  .nav-links { display: none; }
  .wrap { padding: 0 16px; }
  main.wrap { padding: 32px 16px 64px; }
}
@media (max-width: 640px) {
  .plate, .install-hero, .doc-body { padding: 16px; }
  .install-bar { flex-direction: column; align-items: stretch; }
  .install-copy-btn { width: 100%; text-align: center; }
}
@media (max-width: 560px) {
  .col-action { display: none; }
}
`.trim();
