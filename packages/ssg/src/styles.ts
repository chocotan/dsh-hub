/**
 * Monochrome Geist / skills.sh inspired stylesheet for DeepSeek Guide.
 *
 * Design principles:
 * - Default pure crisp white (#ffffff) with obsidian pure black (#000000) dark mode toggle.
 * - Strict grayscale hierarchy; subtle semantic green reserved solely for verified/pass states.
 * - Frameless content canvas: avoid card-in-card nesting; reserve bordered surfaces for
 *   the command bar, primary summary panel, and featured digest box.
 * - Emitted once as `/assets/app.<hash>.css` and shared across 31,000+ static pages.
 */
export const APP_STYLESHEET = `
:root,
[data-theme="light"] {
  --bg: #ffffff;
  --canvas: #f8fafc;
  --surface: #f1f5f9;
  --surface-2: #e8eef7;
  --surface-hover: #f3f7ff;
  --border: #e2e8f0;
  --border-subtle: #edf2f7;
  --border-strong: #cbd5e1;
  --text: #0f172a;
  --text-prose: #1e293b;
  --text-2: #475569;
  --text-muted: #64748b;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --accent-soft: #eff6ff;
  --accent-border: #bfdbfe;
  --on-accent: #ffffff;
  --ok: #059669;
  --ok-bg: #ecfdf5;
  --warn: #d97706;
  --danger: #dc2626;
  --code-bg: #f8fafc;
  --code-border: #dbe4f0;
  --code-text: #0f172a;
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-md: 0 12px 32px rgba(15, 23, 42, 0.09);
  --mono: "JetBrains Mono", "Geist Mono", "SF Mono", ui-monospace, Menlo, Monaco, Consolas, monospace;
  --sans: "Inter", "Geist", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

[data-theme="dark"] {
  --bg: #0b1120;
  --canvas: #070b14;
  --surface: #11192c;
  --surface-2: #18233c;
  --surface-hover: #151f36;
  --border: #1e2c48;
  --border-subtle: #162138;
  --border-strong: #2e4268;
  --text: #f1f5f9;
  --text-prose: #e2e8f0;
  --text-2: #94a3b8;
  --text-muted: #64748b;
  --accent: #60a5fa;
  --accent-hover: #93c5fd;
  --accent-soft: rgba(59, 130, 246, 0.14);
  --accent-border: rgba(96, 165, 250, 0.34);
  --on-accent: #0b1120;
  --ok: #34d399;
  --ok-bg: rgba(16, 185, 129, 0.14);
  --warn: #fbbf24;
  --danger: #f87171;
  --code-bg: #080d1a;
  --code-border: #1e2c48;
  --code-text: #e2e8f0;
  --shadow-sm: none;
  --shadow-md: 0 14px 36px rgba(0, 0, 0, 0.55);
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
  background: var(--canvas, var(--bg));
  color: var(--text);
  font-size: 14px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
a.link { color: var(--accent); text-decoration: none; font-weight: 500; transition: color 140ms ease; }
a.link:hover { color: var(--accent-hover); text-decoration: underline; text-underline-offset: 3px; }
code, pre { font-family: var(--mono); font-size: 12.5px; }

.wrap { max-width: 1120px; width: 100%; margin: 0 auto; padding: 0 28px; }
main.wrap { flex: 1 0 auto; padding: 40px 28px 88px; }

/* Minimal Monochrome Header (skills.sh style) */
header.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 56px;
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-subtle);
}
.header-inner {
  max-width: 1320px;
  width: 100%;
  height: 100%;
  margin: 0 auto;
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  font-size: 14.5px;
  letter-spacing: -0.02em;
  color: var(--text);
  white-space: nowrap;
}
.brand-logo-icon { color: var(--accent); flex-shrink: 0; }
.brand-slash { color: var(--border-strong); font-weight: 300; font-size: 17px; line-height: 1; }
.header-nav-group {
  display: flex;
  align-items: center;
  gap: 20px;
  min-width: 0;
}
.nav-links {
  display: flex;
  align-items: center;
  gap: 20px;
  font-size: 13px;
  color: var(--text-2);
}
.nav-links a {
  padding: 4px 0;
  transition: color 140ms ease;
  white-space: nowrap;
}
.nav-links a:hover { color: var(--accent); }
.nav-links a.active { color: var(--accent); font-weight: 600; }
.header-sep { width: 1px; height: 14px; background: var(--border); flex-shrink: 0; }
.header-right { display: flex; align-items: center; gap: 14px; font-size: 12.5px; }
.lang-switch {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.lang-switch a {
  color: var(--text-muted);
  transition: color 140ms ease;
}
.lang-switch a:hover { color: var(--text); }
.lang-switch a.active { color: var(--text); font-weight: 600; }
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
}
.icon-btn:hover { border-color: var(--border-strong); color: var(--text); background: var(--surface-2); }

/* Shared Typography & Micro Primitives */
.mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
.muted { color: var(--text-muted); }
.sec-text { color: var(--text-2); }
.micro-label {
  font-family: var(--sans);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.cat-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent);
  font-family: var(--sans);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}
.surface-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
}
.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
}
.page-breadcrumb {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12.5px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  color: var(--text-muted);
}
.page-breadcrumb a:hover { color: var(--text); }
.page-breadcrumb .sep { color: var(--border-strong); }
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 18px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 30px;
}
.page-header h1 {
  margin: 0;
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.18;
}
.page-header p { margin: 8px 0 0; font-size: 14.5px; color: var(--text-2); max-width: 660px; }

.badge-count {
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  margin-left: 8px;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-2);
  font-size: 11.5px;
  font-family: var(--mono);
  white-space: nowrap;
  transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
}
.pill-accent {
  border-color: var(--border-strong);
  background: var(--surface-2);
  color: var(--text);
  font-weight: 500;
}
.status-pass {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--ok-bg);
  color: var(--ok);
  font-family: var(--mono);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
}
.source-gh {
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-muted);
}

/* Command Box (skills.sh crisp monochrome terminal bar) */
.cmd-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
  background: var(--code-bg);
  border: 1px solid var(--code-border);
  border-radius: 7px;
  font-family: var(--mono);
  font-size: 13px;
  color: var(--code-text);
  transition: border-color 140ms ease;
}
.cmd-box:hover { border-color: var(--border-strong); }
.cmd-box code {
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
  color: var(--code-text);
  flex: 1;
}
.cmd-prefix { color: var(--accent); font-weight: 700; user-select: none; margin-right: 9px; }
.copy-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 4px 8px;
  font-size: 11.5px;
  font-family: var(--mono);
  font-weight: 500;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: color 140ms ease, background 140ms ease, border-color 140ms ease;
}
.copy-btn:hover { color: var(--text); background: var(--surface-2); border-color: var(--border); }
.row-copy { border-color: var(--border); padding: 4px 9px; color: var(--text-2); }
.row-copy:hover { border-color: var(--border-strong); color: var(--text); }

/* Homepage Compact Hero + Slim Daily AI Ticker + Bottom Bento News Shelf */
.hero {
  display: grid;
  grid-template-columns: 1.18fr 1fr;
  gap: 40px;
  align-items: center;
  padding: 0 0 26px;
}
.hero-compact {
  border-bottom: 1px solid var(--border);
  margin-bottom: 18px;
}
.hero-wordmark {
  margin: 0 0 6px;
  font-family: var(--sans);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.12;
  color: var(--text);
}
.hero-kicker {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 8px;
}
.hero-desc {
  margin: 0;
  font-size: 14.5px;
  font-weight: 400;
  line-height: 1.65;
  color: var(--text-2);
}
.hero-desc strong { color: var(--text); font-weight: 600; }
.hero-install-col { min-width: 0; }
.micro-link {
  color: var(--text-muted);
  border: 0;
  background: transparent;
  padding: 0;
  font: inherit;
  cursor: pointer;
  transition: color 140ms ease;
}
.micro-link:hover { color: var(--text); }

/* Slim Single-Row AI Daily Briefing Strip (above Plugin Leaderboard) */
.home-news-ticker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px;
  margin-bottom: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 13.5px;
  transition: border-color 140ms ease;
}
.home-news-ticker:hover { border-color: var(--accent-border); }
.ticker-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}
.ticker-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--accent);
  color: var(--on-accent);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}
.ticker-title {
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ticker-main:hover .ticker-title { color: var(--accent); }
.ticker-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12.5px;
  white-space: nowrap;
  flex-shrink: 0;
}

/* Bottom Secondary Bento News Shelf (Below Plugin Leaderboard) */
.home-news-shelf {
  margin-top: 52px;
  padding-top: 32px;
  border-top: 1px solid var(--border);
}
.home-news-links {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-2);
}
.home-news-links a:hover { color: var(--accent); }
.home-news-bento {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}
.bento-news-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 20px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow-sm);
  transition: border-color 150ms ease, transform 150ms ease, box-shadow 150ms ease;
}
.bento-news-card:hover {
  border-color: var(--accent-border);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.08);
  transform: translateY(-1px);
}
.bento-news-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.bento-news-card h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 650;
  line-height: 1.42;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.bento-news-card:hover h3 { color: var(--accent); }
.bento-news-card p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.62;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.bento-news-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--border-subtle);
  font-size: 12px;
}
.bento-arrow { color: var(--accent); font-weight: 500; }

/* Signature Underline Search Bar */
.search-section { margin-bottom: 18px; }
.hero-search {
  position: relative;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--border-strong);
  transition: border-color 140ms ease;
}
.hero-search:focus-within { border-bottom-color: var(--accent); }
.hero-search .search-icon {
  position: absolute;
  left: 0;
  color: var(--text-muted);
  pointer-events: none;
}
.hero-search input {
  width: 100%;
  height: 44px;
  padding: 0 38px 0 28px;
  background: transparent;
  border: 0;
  color: var(--text);
  font-family: var(--sans);
  font-size: 14.5px;
  outline: none;
}
.hero-search input::placeholder { color: var(--text-muted); }
.kbd-hint {
  position: absolute;
  right: 0;
  padding: 2px 7px;
  font-size: 11px;
  color: var(--text-muted);
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  pointer-events: none;
}
.search-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  background: var(--bg);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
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
  padding: 11px 14px;
  border-bottom: 1px solid var(--border-subtle);
  gap: 10px;
}
.search-dropdown a:last-child { border-bottom: 0; }
.search-dropdown a:hover { background: var(--surface-hover); }

/* Single-Row Leaderboard Toolbar + Collapsible Category Popover */
.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 6px;
}
.lb-tabs, .cat-sort-tabs { display: flex; gap: 20px; flex-wrap: wrap; }
.lb-tabs button, .cat-sort-tabs button {
  padding: 8px 0 10px;
  font-size: 13.5px;
  font-family: var(--sans);
  font-weight: 500;
  color: var(--text-muted);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  cursor: pointer;
  transition: color 140ms ease;
}
.lb-tabs .tab-num { font-size: 12px; opacity: 0.78; margin-left: 2px; }
.lb-tabs button:hover, .cat-sort-tabs button:hover { color: var(--text); }
.lb-tabs button.active, .cat-sort-tabs button.active {
  color: var(--accent);
  font-weight: 600;
  border-bottom-color: var(--accent);
}
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 6px;
}
.quick-cats {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12.5px;
  color: var(--text-muted);
}
.quick-cats a:hover { color: var(--text); }
.cat-dropdown { position: relative; }
.cat-dropdown summary {
  list-style: none;
  cursor: pointer;
  font-family: var(--sans);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-2);
  padding: 4px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  user-select: none;
  transition: border-color 140ms ease, color 140ms ease;
}
.cat-dropdown summary::-webkit-details-marker { display: none; }
.cat-dropdown summary:hover, .cat-dropdown[open] summary { border-color: var(--border-strong); color: var(--text); }
.cat-popover {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  width: min(640px, calc(100vw - 32px));
  padding: 14px;
  background: var(--bg);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  box-shadow: var(--shadow-md);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px 10px;
  z-index: 45;
}
.cat-pop-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 5px;
  font-size: 12.5px;
  color: var(--text-2);
}
.cat-pop-item:hover { background: var(--surface-2); color: var(--text); }

.filter-toggles { display: flex; gap: 8px; align-items: center; }
.toggle-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  font-size: 12.5px;
  font-family: var(--sans);
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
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
  width: 12px;
  height: 12px;
  border-radius: 2px;
  border: 1px solid currentColor;
  font-size: 9px;
  line-height: 1;
}

/* Frameless High-Density Leaderboard Table */
.table-wrap { overflow-x: auto; }
.empty-state {
  padding: 44px 20px;
  text-align: center;
  border: 1px dashed var(--border);
  border-radius: 8px;
}
table.data-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
table.data-table th {
  text-align: left;
  padding: 11px 8px;
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border);
  background: transparent;
}
table.data-table th:first-child, table.data-table td:first-child { padding-left: 0; }
table.data-table th:last-child, table.data-table td:last-child { padding-right: 0; }
table.data-table td {
  padding: 14px 8px;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: middle;
}
table.data-table tbody tr { transition: background 120ms ease; }
table.data-table tbody tr:hover { background: var(--surface-hover); }

.col-rank { width: 42px; text-align: left !important; font-size: 12.5px; }
.col-runtime { width: 88px; white-space: nowrap; }
.col-metrics { width: 126px; text-align: right !important; white-space: nowrap; }
.col-action { width: 104px; text-align: right !important; white-space: nowrap; }
.row-link { display: block; color: inherit; }
.row-title-line { display: flex; align-items: baseline; gap: 9px; flex-wrap: wrap; }
.row-name { font-weight: 600; font-size: 14.5px; color: var(--text); letter-spacing: -0.01em; }
.lb-table tbody tr:hover .row-name { color: var(--accent); }
.row-slug { font-size: 12px; color: var(--text-muted); }
.ver-tag { font-size: 11px; color: var(--text-muted); }
.row-tldr {
  font-size: 13px;
  margin-top: 3px;
  color: var(--text-2);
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
  font-weight: 500;
  color: var(--text);
}
.metric-primary svg { color: var(--text-muted); }
.metric-secondary { font-size: 11.5px; margin-top: 2px; color: var(--text-muted); }

.pager-bar, .home-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 24px;
  font-size: 12.5px;
}
.pager-bar button, .home-pager button, .pager-bar a, .home-pager a { cursor: pointer; }
.pager-bar button:hover, .home-pager button:hover { border-color: var(--text); color: var(--text); }

/* Minimal Hairline FAQ */
.home-faq { margin-top: 56px; padding-top: 28px; border-top: 1px solid var(--border); }
.home-faq h2 {
  margin: 0 0 12px;
  font-family: var(--sans);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-muted);
}
.faq-list { display: flex; flex-direction: column; }
.faq-item { border-bottom: 1px solid var(--border-subtle); }
.faq-q {
  padding: 14px 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
  cursor: pointer;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.faq-q::-webkit-details-marker { display: none; }
.faq-q::after { content: '+'; font-family: var(--mono); color: var(--text-muted); font-size: 15px; margin-left: 12px; }
.faq-item[open] .faq-q::after { content: '−'; color: var(--text); }
.faq-a { margin: 0; padding: 0 0 16px; font-size: 13.5px; line-height: 1.7; color: var(--text-2); max-width: 780px; }

/* Plugin Detail Page — skills.sh 70/30 Frameless Layout */
.detail-wrap { width: 100%; }
.detail-header { margin-bottom: 36px; }
.detail-title {
  margin: 0 0 12px;
  font-size: clamp(28px, 3.6vw, 38px);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.15;
  color: var(--text);
}
.detail-owner { color: var(--text-muted); font-weight: 400; }
.detail-subline {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.detail-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 3px 12px;
}
.detail-chip:hover { border-color: var(--border-strong); color: var(--text); }
.detail-lead { margin: 14px 0 0; font-size: 15px; color: var(--text-2); max-width: 720px; line-height: 1.65; }

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 264px;
  gap: 56px;
  align-items: start;
}
.detail-main { min-width: 0; }

.sec-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 11px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--border);
}
.sec-bar-title {
  font-family: var(--sans);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text);
}
.seg-switch {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}
.seg-btn {
  padding: 4px 10px;
  border-radius: 5px;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  font-family: var(--sans);
  font-size: 12px;
  cursor: pointer;
  transition: color 140ms ease, background 140ms ease;
}
.seg-btn:hover { color: var(--text); }
.seg-btn.active { background: var(--accent); color: var(--on-accent); font-weight: 500; }

.install-section { margin-bottom: 38px; }
.install-hint { margin-top: 8px; font-size: 12px; color: var(--text-muted); }

/* Single restrained SUMMARY panel (matching skills.sh SUMMARY) */
.summary-section { margin-bottom: 42px; }
.summary-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 24px 26px;
}
.summary-box .prose { font-size: 14.5px; line-height: 1.78; color: var(--text-2); }
.summary-box .prose h3 {
  margin: 20px 0 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -0.01em;
}
.summary-box .prose h3:first-child { margin-top: 0; }
.summary-box .prose p { margin: 0 0 12px; }
.summary-box .prose p:last-child { margin-bottom: 0; }
.summary-box .prose ul, .summary-box .prose ol { margin: 6px 0 14px; padding-left: 18px; }
.summary-box .prose li { margin: 6px 0; }
.summary-box .prose strong { color: var(--text); font-weight: 600; }

/* Frameless README prose directly on canvas */
.docs-section { margin-bottom: 40px; }
.doc-body { padding: 4px 0 0; }
.translate-readme-link {
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-muted);
  transition: color 140ms ease;
}
.translate-readme-link:hover { color: var(--text); }
.trans-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 18px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: 12px;
  color: var(--text-2);
}
.tab-panel { display: none; }
.tab-panel.active { display: block; }

.prose { color: var(--text-prose); font-size: 15px; line-height: 1.8; }
.prose h1, .prose h2, .prose h3 {
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 1.6em 0 0.65em;
  line-height: 1.32;
}
.prose h1 { font-size: 24px; font-weight: 700; }
.prose h2 { font-size: 20px; font-weight: 700; }
.prose h3 { font-size: 17px; font-weight: 650; }
.prose h4 { font-size: 15.5px; font-weight: 650; color: var(--text); margin: 1.35em 0 0.5em; line-height: 1.38; }
.prose h1:first-child, .prose h2:first-child { margin-top: 0.2em; }
.prose hr { border: 0; border-top: 1px solid var(--border); margin: 1.6em 0; }
.prose ul, .prose ol { margin: 0.7em 0 1.25em; padding-left: 22px; }
.prose li { margin: 0.35em 0; }
.prose a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--accent-border); }
.prose a:hover { text-decoration-color: var(--accent); }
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
  margin: 1.4em 0;
}
.prose pre code { background: transparent; border: 0; padding: 0; color: inherit; }
.prose blockquote {
  margin: 1.4em 0;
  padding: 12px 18px;
  border-left: 3px solid var(--accent);
  background: var(--surface);
  border-radius: 0 8px 8px 0;
  color: var(--text-2);
}
.prose blockquote p { margin: 0; }
.prose blockquote p + p { margin-top: 8px; }
.prose img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--border); }
.prose a img { display: inline-block; vertical-align: middle; border: 0; border-radius: 4px; margin: 2px 4px 2px 0; }
.prose-table-wrap {
  overflow-x: auto;
  margin: 1.55em 0;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
}
.prose table {
  width: 100%;
  border-collapse: collapse;
  margin: 0;
  font-size: 14px;
  display: table;
}
.prose-table-wrap table { border: 0; }
.prose th, .prose td { border-bottom: 1px solid var(--border-subtle); padding: 10px 14px; text-align: left; vertical-align: top; }
.prose th {
  color: var(--text);
  font-weight: 600;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
.prose tbody tr:nth-child(even) { background: color-mix(in srgb, var(--surface) 45%, transparent); }
.prose tr:last-child td { border-bottom: 0; }

/* Right Frameless Metric Rail (skills.sh exact rhythm) */
.detail-rail {
  position: sticky;
  top: 76px;
  display: flex;
  flex-direction: column;
  gap: 26px;
}
.rail-label {
  font-family: var(--sans);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: var(--text-muted);
  margin-bottom: 10px;
}
.rail-big {
  font-family: var(--mono);
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.1;
  color: var(--text);
  margin-bottom: 10px;
}
.rail-spark { width: 100%; height: 32px; display: block; color: var(--text-muted); }
.rail-val {
  font-family: var(--mono);
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text);
  word-break: break-word;
}
.rail-val a:hover { text-decoration: underline; text-underline-offset: 3px; }
.rail-audit-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 13px;
}
.rail-audit-row:last-child { border-bottom: 0; }
.tag-row { display: flex; flex-wrap: wrap; gap: 6px; }
.tag-item {
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-2);
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--surface);
  border: 1px solid var(--border);
}
.tag-item:hover { border-color: var(--border-strong); color: var(--text); }

/* Secondary Fold Accordions (Frameless Hairlines) */
.secondary-meta-stack { display: flex; flex-direction: column; border-top: 1px solid var(--border); margin-top: 24px; }
.fold-card { border-bottom: 1px solid var(--border-subtle); }
.fold-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 0;
  font-family: var(--mono);
  font-size: 11.5px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-2);
  cursor: pointer;
  user-select: none;
  list-style: none;
}
.fold-summary::-webkit-details-marker { display: none; }
.fold-summary:hover { color: var(--text); }
.fold-body { padding-bottom: 16px; overflow-x: auto; }

/* AI News & Daily Digest — Developer Portal Editorial (Linear / Vercel Blog style) */
.news-cats {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-family: var(--sans);
  font-size: 13.5px;
  color: var(--text-muted);
}
.news-cat-btn {
  padding: 5px 0 7px;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  font-family: var(--sans);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: color 140ms ease;
}
.news-cat-btn:hover { color: var(--text); }
.news-cat-btn.active { color: var(--accent); font-weight: 600; border-bottom-color: var(--accent); }

.news-top-split {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 24px;
  align-items: stretch;
  margin-bottom: 36px;
}
.digest-spotlight {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 24px 26px;
}
.digest-spotlight h2 {
  margin: 8px 0 12px;
  font-size: clamp(20px, 2.2vw, 24px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.35;
}
.digest-spotlight h2 a:hover { color: var(--accent); }
.digest-spotlight p { margin: 0 0 20px; font-size: 14.5px; line-height: 1.78; color: var(--text-2); flex: 1; }
.digest-spotlight-actions { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }

.news-wire-panel {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 20px 22px;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  background: var(--accent);
  color: var(--on-accent);
  border: 1px solid var(--accent);
  border-radius: 7px;
  font-weight: 600;
  font-size: 13.5px;
  cursor: pointer;
  transition: opacity 140ms ease;
}
.btn-primary:hover { opacity: 0.9; }

.wire-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--border-subtle);
}
.wire-item:first-of-type { padding-top: 2px; }
.wire-item:last-of-type { border-bottom: 0; padding-bottom: 0; }
.wire-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.wire-cat { color: var(--accent); font-weight: 600; }
.wire-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text);
}
.wire-title a:hover { color: var(--accent); }

/* Clean 2-Column Bento Card Grid on /news/ (Zero Broken Gray Thumbnails) */
.stories-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.story-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 22px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow-sm);
  transition: border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
}
.story-card:hover {
  border-color: var(--accent-border);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.07);
  transform: translateY(-1px);
}
.story-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.story-card h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.42;
  color: var(--text);
}
.story-card h3 a:hover { color: var(--accent); }
.story-card p {
  margin: 0;
  font-size: 14px;
  line-height: 1.68;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.story-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 10px;
  margin-top: 2px;
  border-top: 1px solid var(--border-subtle);
  font-size: 12.5px;
}
.story-read-more { color: var(--accent); font-weight: 500; }
.story-read-more:hover { text-decoration: underline; text-underline-offset: 3px; }

/* Standalone Article & Daily Digest Optimal Reading Layout */
.article-measure { max-width: 720px; }
.article-grid {
  display: grid;
  grid-template-columns: minmax(0, 700px) 268px;
  justify-content: space-between;
  gap: 48px;
  align-items: start;
}
.article-main { min-width: 0; }
.article-head { margin-bottom: 18px; }
.rail-peer-cat {
  color: var(--accent);
  font-size: 11.5px;
  font-weight: 600;
}
.digest-spotlight h2 a:hover,
.wire-title a:hover,
.digest-entry-main h3 a:hover,
.rail-edition-title a:hover,
.rail-peer-link:hover .rail-peer-title {
  color: var(--accent);
  text-decoration: none;
}
.editorial-cover {
  margin: 0 0 26px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  color: var(--accent);
}
.editorial-cover svg {
  display: block;
  width: 100%;
  height: auto;
}
.article-hero-figure img {
  display: block;
  width: 100%;
  max-height: 340px;
  object-fit: cover;
  background: var(--surface-2);
}
.article-inline-figure {
  margin: 28px 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
}
.article-inline-figure img {
  display: block;
  width: 100%;
  max-height: 440px;
  object-fit: contain;
  background: var(--surface);
  border: 0 !important;
  border-radius: 0 !important;
}
.editorial-cover-cap {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 14px;
  border-top: 1px solid var(--border-subtle);
  font-family: var(--sans);
  font-size: 12px;
  color: var(--text-muted);
}
.editorial-cover-cap a { color: var(--text-2); white-space: nowrap; }
.editorial-cover-cap a:hover { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }

.article-rail { gap: 22px; }
.rail-section { padding-bottom: 18px; border-bottom: 1px solid var(--border-subtle); }
.rail-section:last-child { border-bottom: 0; padding-bottom: 0; }
.rail-toc { display: flex; flex-direction: column; gap: 4px; }
.rail-toc-link {
  display: flex;
  align-items: baseline;
  justify-content: flex-start;
  gap: 9px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-2);
  padding: 5px 8px;
  border-left: 2px solid transparent;
  border-radius: 0 5px 5px 0;
  transition: color 140ms ease, background 140ms ease, border-color 140ms ease;
}
.rail-toc-link .toc-count { margin-left: auto; }
.rail-toc-link:hover { color: var(--text); background: var(--surface); }
.rail-toc-link.active {
  color: var(--accent);
  font-weight: 600;
  background: var(--accent-soft);
  border-left-color: var(--accent);
}
.rail-edition-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 15px 16px;
}
.rail-edition-title {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.48;
  color: var(--text);
  margin: 4px 0 9px;
}
.rail-peers { display: flex; flex-direction: column; }
.rail-peer-link {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 0;
  border-bottom: 1px solid var(--border-subtle);
}
.rail-peer-link:first-child { padding-top: 2px; }
.rail-peer-link:last-child { border-bottom: 0; padding-bottom: 0; }
.rail-peer-title {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.48;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.news-article-h1 {
  margin: 0;
  font-size: clamp(24px, 2.8vw, 31px);
  font-weight: 750;
  letter-spacing: -0.025em;
  line-height: 1.28;
  color: var(--text);
}
.article-meta-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  font-family: var(--sans);
  font-size: 13px;
  color: var(--text-muted);
}
.article-meta-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.takeaway-box, .trends-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: 0 8px 8px 0;
  padding: 14px 18px;
  margin: 0 0 22px;
}
.takeaway-label {
  font-family: var(--sans);
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 5px;
}
.takeaway-box p { margin: 0; font-size: 15px; font-weight: 500; color: var(--text); line-height: 1.72; }
.trends-box ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 7px; font-size: 14.5px; color: var(--text-prose); line-height: 1.7; }
.trends-box li strong { color: var(--text); }

/* Comfortable Chinese & English Long-Form Article Prose */
.news-article-body { padding: 4px 0 0; }
.news-article-body .prose {
  font-size: 16.5px;
  line-height: 1.9;
  color: var(--text-prose);
  letter-spacing: 0.008em;
}
.news-article-body .prose p { margin: 0 0 1.28em; }
.news-article-body .prose h2,
.news-article-body .prose h3 {
  margin: 2.1em 0 0.85em;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.38;
  color: var(--text);
  padding-left: 12px;
  border-left: 3px solid var(--accent);
  letter-spacing: -0.015em;
  scroll-margin-top: 84px;
}
.news-article-body .prose ul,
.news-article-body .prose ol { margin: 0 0 1.35em; padding-left: 22px; }
.news-article-body .prose li { margin: 0.45em 0; }
.news-article-body .prose strong { color: var(--text); font-weight: 650; }
.news-article-body .prose blockquote { font-size: 15.5px; line-height: 1.82; }

.article-footer-tags { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 18px; }
.news-sources-box {
  margin-top: 36px;
  padding-top: 22px;
  border-top: 1px solid var(--border);
}
.source-links-row { display: flex; gap: 10px; flex-wrap: wrap; }
.ext-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--text-2);
  border: 1px solid var(--border);
  background: var(--surface);
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 12.5px;
  transition: border-color 140ms ease, color 140ms ease;
}
.ext-link:hover { color: var(--accent); border-color: var(--accent-border); }

/* Article -> Plugin Store Bridge Cards */
.article-plugin-bridge {
  margin-top: 38px;
  padding-top: 26px;
  border-top: 1px solid var(--border);
}
.bridge-plugin-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.bridge-plugin-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 9px;
  transition: border-color 140ms ease, background 140ms ease;
}
.bridge-plugin-card:hover { border-color: var(--accent-border); background: var(--bg); }
.bridge-plugin-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.bridge-plugin-name { font-size: 14px; font-weight: 650; color: var(--text); }
.bridge-plugin-card:hover .bridge-plugin-name { color: var(--accent); }
.bridge-plugin-card p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.related-news-list { border-top: 1px solid var(--border); }
.related-news-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-subtle);
}
.related-news-row:hover .related-news-title { text-decoration: underline; text-underline-offset: 3px; }
.related-news-title { font-size: 14.5px; font-weight: 500; color: var(--text); }

.digest-section { margin-bottom: 36px; }
.digest-section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text);
}
.digest-entry {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 18px;
  padding: 20px 0;
  border-bottom: 1px solid var(--border-subtle);
  align-items: start;
}
.digest-rank {
  font-family: var(--mono);
  font-size: 12.5px;
  color: var(--text-muted);
  padding-top: 3px;
}
.digest-entry-main h3 { margin: 0 0 6px; font-size: 17px; font-weight: 650; line-height: 1.38; letter-spacing: -0.015em; }
.digest-entry-main h3 a:hover { text-decoration: underline; text-underline-offset: 3px; }
.digest-takeaway-line { margin: 8px 0 10px; font-size: 13.5px; color: var(--text); }
.digest-entry-links { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 12px; }
.digest-nav-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 36px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
  font-size: 12.5px;
}
.digest-archive-row {
  padding: 24px 0;
  border-bottom: 1px solid var(--border-subtle);
}
.digest-archive-row h2 { margin: 8px 0 8px; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
.digest-archive-row h2 a:hover { text-decoration: underline; text-underline-offset: 4px; }

/* Search & Submit Forms */
.search-bar-form { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 22px; align-items: center; }
.field {
  height: 40px;
  padding: 0 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13.5px;
  outline: none;
  transition: border-color 140ms ease;
}
.field:focus { border-color: var(--text); }
.field-grow { flex: 1 1 280px; }

.submit-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(260px, 1fr); gap: 40px; align-items: start; }
.submit-card { padding: 24px 26px; }
.guide-card { padding: 4px 0; }
.form-row { margin-bottom: 18px; }
.form-label { display: block; font-size: 12.5px; font-weight: 600; margin-bottom: 7px; color: var(--text); }
.form-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13.5px;
  outline: none;
  transition: border-color 140ms ease;
}
.form-input:focus { border-color: var(--text); }
.examples { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 9px; }
.ex-btn { cursor: pointer; }
.ex-btn:hover { border-color: var(--text); color: var(--text); }
.btn-submit-main {
  width: 100%;
  height: 40px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
  font-size: 13.5px;
  cursor: pointer;
  transition: opacity 140ms ease;
}
.btn-submit-main:hover { opacity: 0.88; }
.guide-title {
  font-family: var(--mono);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 14px;
}
.guide-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13.5px;
  color: var(--text-2);
  line-height: 1.68;
}

/* Minimal Footer */
footer.site-footer {
  flex-shrink: 0;
  border-top: 1px solid var(--border-subtle);
  padding: 24px 0;
  font-size: 12.5px;
  color: var(--text-muted);
}
footer.site-footer a:hover { color: var(--text); }

/* Header Store CTA Pill */
.nav-pill-cta {
  padding: 4px 10px !important;
  border-radius: 999px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent) !important;
  font-weight: 600 !important;
  font-size: 12.5px !important;
}
.nav-pill-cta:hover { background: var(--accent); color: #fff !important; border-color: var(--accent); }

/* Hot Tags Strip on Homepage */
.hot-tags-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.hot-tags-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  margin-right: 4px;
}
.hot-tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  font-size: 12px;
  text-decoration: none;
  transition: border-color 120ms ease, color 120ms ease, background 120ms ease;
}
.hot-tag-chip:hover {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
}

/* View Switcher (Cards / Table) */
.view-toggle {
  display: inline-flex;
  align-items: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 2px;
  gap: 2px;
}
.view-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.view-btn:hover { color: var(--text); }
.view-btn.active {
  background: var(--bg);
  color: var(--text);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

/* 3-Column Store Plugin Cards */
.pcard-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.pcard {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
  transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
}
.pcard:hover {
  border-color: var(--accent-border);
  box-shadow: 0 6px 20px -10px rgba(37, 99, 235, 0.18);
  transform: translateY(-1px);
}
.pcard-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.pcard-cat {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  text-decoration: none;
}
.pcard-cat:hover { color: var(--accent); }
.pcard-badges {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.pcard-head {
  display: flex;
  align-items: center;
  gap: 11px;
  text-decoration: none;
  color: inherit;
  min-width: 0;
}
.pcard-avatar {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  object-fit: cover;
  border: 1px solid var(--border);
  background: var(--surface);
  flex-shrink: 0;
}
.pcard-avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 15px;
  color: var(--accent);
  background: var(--accent-soft);
}
.pcard-title-wrap { min-width: 0; flex: 1; }
.pcard-title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pcard-head:hover .pcard-title { color: var(--accent); }
.pcard-slug {
  font-size: 11.5px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pcard-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.pcard-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.pcard-tag {
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: var(--surface);
  color: var(--text-muted);
  text-decoration: none;
  white-space: nowrap;
}
.pcard-tag:hover {
  border-color: var(--accent-border);
  color: var(--accent);
  background: var(--accent-soft);
}
.pcard-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--border-subtle);
}
.pcard-metrics {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-muted);
}
.pcard-metric {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* Detail Page Header Avatar, Project Tags & Local DSH Deep Link */
.detail-title-row {
  display: flex;
  align-items: center;
  gap: 14px;
}
.detail-avatar {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  object-fit: cover;
  border: 1px solid var(--border);
  background: var(--surface);
  flex-shrink: 0;
}
.detail-avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  color: var(--accent);
  background: var(--accent-soft);
}
.detail-rel-time {
  font-size: 12px;
  color: var(--text-muted);
}
.detail-tags-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
}
.detail-tags-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  margin-right: 4px;
}
.dsh-deeplink-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--border);
}
.dsh-local-card {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dsh-local-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.dsh-local-hint {
  font-size: 12px;
  color: var(--text-muted);
}
.dsh-store-callout {
  padding: 13px 15px;
  border-radius: 10px;
  border: 1px solid var(--accent-border);
  background: linear-gradient(135deg, rgba(37, 99, 235, 0.06) 0%, rgba(79, 70, 229, 0.04) 100%);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
[data-theme="dark"] .dsh-store-callout {
  background: linear-gradient(135deg, rgba(59, 130, 246, 0.14) 0%, rgba(99, 102, 241, 0.1) 100%);
}
.dsh-store-callout-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  color: var(--text);
}
.dsh-callout-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
.dsh-store-callout-steps {
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.5;
}
.dsh-store-callout-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.dsh-callout-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text);
  font-family: var(--sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease, color 120ms ease;
}
.dsh-callout-btn:hover { border-color: var(--accent); color: var(--accent); }
.dsh-callout-btn-primary {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}
.dsh-callout-btn-primary:hover {
  background: var(--accent);
  color: #ffffff;
}
.dsh-callout-link {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--accent);
  margin-left: 2px;
}
.dsh-callout-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.btn-dsh-install {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  transition: opacity 120ms ease;
}
.btn-dsh-install:hover { opacity: 0.9; color: #fff; }
.dsh-port-btn {
  padding: 5px 9px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 11.5px;
  cursor: pointer;
}
.dsh-port-btn:hover { border-color: var(--accent-border); color: var(--text); }
.dsh-deeplink-note {
  font-size: 12px;
  color: var(--text-muted);
}
.dsh-deeplink-note code {
  font-family: var(--mono);
  font-size: 11.5px;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--surface-2);
}

/* DeepSeek Harness Practical Guide (/guide/) */
.guide-hub-hero {
  margin-bottom: 28px;
  max-width: 720px;
}
.guide-hub-hero h1 {
  margin: 6px 0 10px;
  font-size: 30px;
  letter-spacing: -0.025em;
}
.guide-hub-hero p {
  margin: 0;
  color: var(--text-2);
  font-size: 15px;
  line-height: 1.72;
}
.guide-hub-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.guide-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 22px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
  text-decoration: none;
  color: inherit;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
.guide-card:hover {
  border-color: var(--accent-border);
  box-shadow: 0 8px 24px -12px rgba(37, 99, 235, 0.2);
}
.guide-card-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.guide-step {
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
  background: var(--accent-soft);
  padding: 2px 7px;
  border-radius: 6px;
}
.guide-card h2 {
  margin: 2px 0 0;
  font-size: 17px;
  line-height: 1.42;
  color: var(--text);
}
.guide-card:hover h2 { color: var(--accent); }
.guide-card p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--text-2);
  flex: 1;
}
.guide-card-foot {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--accent);
  padding-top: 6px;
}
.guide-article-wrap {
  max-width: 820px;
  margin: 0 auto;
}
.guide-article-head {
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-subtle);
}
.guide-article-head h1 {
  margin: 0 0 10px;
  font-size: 28px;
  line-height: 1.3;
  letter-spacing: -0.02em;
}
.guide-article-lead {
  margin: 0;
  font-size: 15.5px;
  line-height: 1.72;
  color: var(--text-2);
}
.guide-prose {
  font-size: 15.5px;
  line-height: 1.82;
}
.guide-nav-foot {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 40px;
  padding-top: 24px;
  border-top: 1px solid var(--border);
}
.guide-nav-link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--surface);
  text-decoration: none;
  color: var(--text);
}
.guide-nav-link:hover { border-color: var(--accent-border); color: var(--accent); }
.guide-nav-next { text-align: right; }

/* Rich Flagship Hero Banner, Semantic Card Dots & Prominent GitHub/npm CTAs */
.hero-banner {
  position: relative;
  padding: 28px 30px !important;
  border-radius: 16px;
  border: 1px solid var(--border);
  background:
    radial-gradient(640px 260px at 10% -10%, rgba(37, 99, 235, 0.13), transparent 70%),
    radial-gradient(520px 260px at 92% 0%, rgba(99, 102, 241, 0.11), transparent 72%),
    var(--bg);
  box-shadow: 0 2px 10px -4px rgba(15, 23, 42, 0.06);
  margin-bottom: 18px !important;
}
[data-theme="dark"] .hero-banner {
  background:
    radial-gradient(640px 260px at 10% -10%, rgba(59, 130, 246, 0.18), transparent 70%),
    radial-gradient(520px 260px at 92% 0%, rgba(129, 140, 248, 0.14), transparent 72%),
    var(--surface);
}
.hero-gradient-title {
  background: linear-gradient(125deg, var(--text) 15%, var(--accent) 68%, #4f46e5 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent !important;
}
.live-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.22);
  margin-right: 7px;
  vertical-align: middle;
}
.hero-kpis {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.hero-kpi {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg);
  font-size: 12px;
  color: var(--text-2);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}
.hero-kpi strong { color: var(--text); font-weight: 700; }
.hero-kpi-link {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.hero-kpi-link strong { color: var(--accent); }
.hero-kpi-link:hover { background: var(--accent); color: #fff; border-color: var(--accent); }
.hero-kpi-link:hover strong { color: #fff; }

.cmd-box-dark {
  background: #0f172a !important;
  border-color: #1e293b !important;
  color: #e2e8f0 !important;
  box-shadow: 0 8px 20px -10px rgba(15, 23, 42, 0.45);
}
.cmd-box-dark code { color: #e2e8f0 !important; }
.cmd-box-dark .cmd-prefix { color: #38bdf8 !important; }
.copy-btn-dark {
  background: #2563eb !important;
  border-color: #2563eb !important;
  color: #ffffff !important;
}
.copy-btn-dark:hover { background: #1d4ed8 !important; }

.pcard {
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03);
  min-width: 0;
  max-width: 100%;
}
.pcard-head { min-width: 0; max-width: 100%; }
.sec-h2 {
  margin: 0;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.01em;
  color: var(--text-muted);
}
.sec-h2-strong {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--text);
}
.mobile-nav-strip {
  display: none;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  gap: 8px;
  padding: 8px 16px;
  background: var(--bg);
  border-bottom: 1px solid var(--border-subtle);
}
.mobile-nav-strip::-webkit-scrollbar { display: none; }
.mobile-nav-strip a {
  flex-shrink: 0;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
}
.mobile-nav-strip a.active {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.themes-picks-box {
  margin-bottom: 24px;
  padding: 18px 20px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg);
}
.themes-picks-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.themes-picks-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.themes-pick-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 9px;
  border: 1px solid var(--border-subtle);
  background: var(--canvas, var(--surface));
  text-decoration: none;
  color: inherit;
  transition: border-color 140ms ease;
}
.themes-pick-item:hover { border-color: var(--accent-border); }
.themes-pick-item strong { font-size: 14px; color: var(--text); }
.themes-pick-item:hover strong { color: var(--accent); }
.themes-pick-item p { margin: 0; font-size: 12.5px; line-height: 1.55; color: var(--text-2); }
.faq-a code {
  font-family: var(--mono);
  font-size: 12px;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--text);
  word-break: break-all;
}
.trust-page-wrap {
  max-width: 780px;
  margin: 0 auto;
}
.trust-page-wrap h1 {
  margin: 0 0 12px;
  font-size: clamp(24px, 3vw, 32px);
  letter-spacing: -0.025em;
}
.trust-page-wrap h2 {
  margin: 28px 0 10px;
  font-size: 18px;
  font-weight: 700;
}
.trust-page-wrap p, .trust-page-wrap li {
  font-size: 14.5px;
  line-height: 1.78;
  color: var(--text-prose);
}
.cat-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  margin-right: 6px;
  flex-shrink: 0;
}
.pcard-cat {
  display: inline-flex;
  align-items: center;
}
.pcard-metric-star svg { color: #f59e0b; }
.pcard-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.pcard-gh-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  transition: border-color 120ms ease, color 120ms ease, background 120ms ease;
}
.pcard-gh-btn:hover {
  border-color: #0f172a;
  background: #0f172a;
  color: #ffffff;
}
[data-theme="dark"] .pcard-gh-btn:hover {
  border-color: #f8fafc;
  background: #f8fafc;
  color: #0f172a;
}

/* Detail Page Hero Card, Prominent GitHub / npm / DSH Buttons & 4-Tile Stats */
.detail-hero-card {
  padding: 24px 26px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background:
    radial-gradient(520px 180px at 95% 0%, rgba(37, 99, 235, 0.08), transparent 70%),
    var(--bg);
  box-shadow: 0 2px 10px -4px rgba(15, 23, 42, 0.05);
  margin-bottom: 24px;
}
.detail-cta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
}
.btn-dsh-install {
  background: linear-gradient(135deg, #2563eb 0%, #4f46e5 100%);
  box-shadow: 0 4px 12px -4px rgba(37, 99, 235, 0.45);
}
.btn-github {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 15px;
  border-radius: 8px;
  background: #111827;
  border: 1px solid #111827;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 3px 10px -4px rgba(15, 23, 42, 0.35);
  transition: opacity 120ms ease, transform 120ms ease;
}
.btn-github:hover { opacity: 0.92; color: #ffffff; transform: translateY(-1px); }
[data-theme="dark"] .btn-github {
  background: #f8fafc;
  border-color: #f8fafc;
  color: #0f172a;
}
[data-theme="dark"] .btn-github:hover { color: #0f172a; }
.btn-npm {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 15px;
  border-radius: 8px;
  background: #cb3837;
  border: 1px solid #cb3837;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 3px 10px -4px rgba(203, 56, 55, 0.42);
  transition: opacity 120ms ease, transform 120ms ease;
}
.btn-npm:hover { opacity: 0.92; color: #ffffff; transform: translateY(-1px); }
.cta-pill {
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 11.5px;
  font-weight: 600;
}
[data-theme="dark"] .btn-github .cta-pill { background: rgba(15, 23, 42, 0.12); }

.detail-stats-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 18px;
}
.stat-tile {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 11px 14px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--canvas, var(--surface));
}
.stat-tile-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--text-muted);
}
.stat-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
}
.stat-tile strong {
  font-size: 16px;
  color: var(--text);
}
@media (max-width: 720px) {
  .detail-stats-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .hero-banner { padding: 20px 18px !important; }
}

/* Guided Local DSH Install Modal */
.dsh-modal-backdrop[hidden] { display: none !important; }
.dsh-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  overflow-y: auto;
}
.dsh-modal-card {
  width: 100%;
  max-width: 640px;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px 24px 24px;
  box-shadow: 0 24px 64px -16px rgba(15, 23, 42, 0.35);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.dsh-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}
.dsh-modal-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--accent);
}
.dsh-modal-head h2 {
  margin: 4px 0 0;
  font-size: 19px;
  line-height: 1.3;
  color: var(--text);
}
.dsh-modal-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-2);
  cursor: pointer;
  font-size: 14px;
  flex-shrink: 0;
}
.dsh-modal-close:hover { background: var(--surface-2); color: var(--text); }
.dsh-modal-section {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 18px;
  background: var(--canvas, var(--surface));
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dsh-modal-primary {
  border-color: var(--accent-border);
  background: linear-gradient(135deg, rgba(37, 99, 235, 0.06), rgba(79, 70, 229, 0.04));
}
.dsh-step-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}
.dsh-step-head strong { font-size: 14px; color: var(--text); }
.dsh-step-head p { margin: 4px 0 0; font-size: 12.5px; color: var(--text-2); line-height: 1.55; }
.dsh-step-badge {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}
.dsh-step-badge-alt {
  background: var(--surface-2);
  color: var(--text);
  border: 1px solid var(--border-strong);
}
.dsh-launch-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.dsh-port-field {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  font-size: 12.5px;
  color: var(--text-muted);
}
.dsh-port-field input {
  width: 54px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text);
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 600;
}
.dsh-direct-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--text-muted);
  cursor: pointer;
}
.dsh-direct-check input { accent-color: var(--accent); }
.dsh-mini-cmd-group { display: flex; flex-direction: column; gap: 5px; }
.dsh-mini-label { font-size: 12px; font-weight: 600; color: var(--text-2); }
.dsh-modal-cmd { padding: 8px 10px !important; }
.dsh-modal-cmd code { font-size: 12px !important; }
.dsh-modal-fold {
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg);
}
.dsh-modal-fold summary {
  padding: 11px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  cursor: pointer;
}
.dsh-modal-fold-body {
  padding: 0 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Chinese Language Suggestion Modal on /en/ pages */
.dsh-lang-card {
  max-width: 440px !important;
  gap: 14px !important;
}
.dsh-lang-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text-2);
}
.dsh-lang-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
}
.dsh-lang-stay {
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--text-2);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
.dsh-lang-stay:hover { background: var(--surface-2); color: var(--text); }

/* Dedicated DSH Themes Store Page (/themes/) */
.themes-hero {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: 24px;
  align-items: center;
  padding: 24px 26px;
  margin-bottom: 24px;
  border-radius: 14px;
  border: 1px solid rgba(147, 51, 234, 0.22);
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.06) 0%, rgba(37, 99, 235, 0.05) 55%, var(--bg) 100%);
  box-shadow: var(--shadow-sm);
}
[data-theme="dark"] .themes-hero {
  border-color: rgba(168, 85, 247, 0.3);
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.14) 0%, rgba(37, 99, 235, 0.1) 55%, var(--surface) 100%);
}
.themes-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #7e22ce;
  margin-bottom: 8px;
}
[data-theme="dark"] .themes-kicker { color: #c084fc; }
.themes-hero h1 {
  margin: 0;
  font-size: clamp(24px, 2.8vw, 32px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.18;
}
.themes-hero p {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text-2);
}
.themes-hero-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 16px;
}
.themes-sub-cta {
  padding: 7px 14px;
  font-family: var(--sans);
  font-size: 13px;
  font-weight: 500;
  background: var(--bg);
}
.themes-sub-cta:hover { border-color: var(--accent); color: var(--accent); }
.themes-stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.themes-stat {
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--bg);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.themes-stat strong {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.2;
}
.themes-stat span {
  font-family: var(--sans);
  font-size: 12px;
  color: var(--text-muted);
}
.themes-toolbar {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}
.theme-subfilters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.theme-chip {
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text-2);
  font-family: var(--sans);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}
.theme-chip:hover { border-color: var(--accent-border); color: var(--accent); }
.theme-chip.active {
  border-color: rgba(147, 51, 234, 0.45);
  background: rgba(147, 51, 234, 0.1);
  color: #7e22ce;
  font-weight: 600;
}
[data-theme="dark"] .theme-chip.active {
  border-color: rgba(192, 132, 252, 0.5);
  background: rgba(147, 51, 234, 0.22);
  color: #e9d5ff;
}
.themes-controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 18px;
}
.themes-search-box {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 280px;
  max-width: 440px;
}
.themes-search-box svg {
  position: absolute;
  left: 11px;
  color: var(--text-muted);
  pointer-events: none;
}
.themes-search-box input {
  width: 100%;
  height: 36px;
  padding: 0 12px 0 34px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  font-family: var(--sans);
  font-size: 13px;
  outline: none;
  transition: border-color 140ms ease;
}
.themes-search-box input:focus { border-color: var(--accent); }

/* Responsive Breakpoints */
@media (max-width: 1040px) {
  .pcard-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 960px) {
  .hero, .themes-hero, .news-top-split, .detail-grid, .article-grid, .submit-grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }
  .home-news-bento, .guide-hub-grid, .guide-nav-foot { grid-template-columns: 1fr; }
  .stories-grid, .bridge-plugin-grid { grid-template-columns: 1fr; }
  .detail-rail { position: static; border-top: 1px solid var(--border); padding-top: 24px; }
  .home-news-ticker { flex-direction: column; align-items: flex-start; gap: 8px; }
  .ticker-title { white-space: normal; }
  .col-runtime { display: none; }
  .quick-cats { display: none; }
}
@media (max-width: 680px) {
  .pcard-grid { grid-template-columns: minmax(0, 1fr); }
  .themes-picks-grid { grid-template-columns: minmax(0, 1fr); }
  .nav-links, .header-sep { display: none; }
  .mobile-nav-strip { display: flex; }
  .wrap, .header-inner { padding-left: 16px; padding-right: 16px; }
  main.wrap { padding: 24px 16px 64px; }
  .cat-popover { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .col-action { display: none; }
  .digest-entry { grid-template-columns: 1fr; gap: 6px; }
}
`.trim();
