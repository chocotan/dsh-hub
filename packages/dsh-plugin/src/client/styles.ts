export const STYLE_TAG_ID = 'dsh-store-plugin-styles';

export const STORE_CSS = `
.ds-main-scrollport {
  flex: 1 1 0%;
  height: 100%;
  max-height: 100%;
  width: 100%;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  box-sizing: border-box;
}

.ds-root {
  --ds-bg: var(--dsw-alias-bg-base, #0b0c0e);
  --ds-surface: var(--dsw-alias-bg-layer-1, #131519);
  --ds-surface-2: var(--dsw-alias-bg-layer-2, #1a1d23);
  --ds-border: var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.1));
  --ds-border-strong: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.2));
  --ds-fg: var(--dsw-alias-label-primary, #f3f4f6);
  --ds-fg-2: var(--dsw-alias-label-secondary, #a1a7b3);
  --ds-muted: var(--dsw-alias-label-tertiary, #737a87);
  --ds-accent: var(--dsw-alias-brand-primary, #3b82f6);
  --ds-accent-soft: rgba(59, 130, 246, 0.14);
  --ds-ok: #10b981;
  --ds-warn: #f59e0b;
  --ds-danger: #ef4444;
  --ds-mono: ui-monospace, "SF Mono", "Cascadia Code", Menlo, monospace;

  color: var(--ds-fg);
  font-family: inherit;
  font-size: 13.5px;
  line-height: 1.5;
  padding: 20px 24px 64px;
  margin: 0 auto;
  width: 100%;
  max-width: 1120px;
  box-sizing: border-box;
}

.ds-root[data-scheme="light"] {
  --ds-bg: var(--dsw-alias-bg-base, #ffffff);
  --ds-surface: var(--dsw-alias-bg-layer-1, #f8fafc);
  --ds-surface-2: var(--dsw-alias-bg-layer-2, #f1f5f9);
  --ds-border: var(--dsw-alias-border-l1, rgba(15, 23, 42, 0.12));
  --ds-border-strong: var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.24));
  --ds-fg: var(--dsw-alias-label-primary, #0f172a);
  --ds-fg-2: var(--dsw-alias-label-secondary, #475569);
  --ds-muted: var(--dsw-alias-label-tertiary, #64748b);
  --ds-accent: var(--dsw-alias-brand-primary, #2563eb);
}

.ds-root * { box-sizing: border-box; }
.ds-mono { font-family: var(--ds-mono); }

/* Header */
.ds-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--ds-border);
  margin-bottom: 14px;
}
.ds-title { margin: 0; font-size: 19px; font-weight: 700; letter-spacing: -0.02em; }
.ds-subtitle { margin: 3px 0 0; font-size: 12.5px; color: var(--ds-fg-2); }

/* Nav Tabs */
.ds-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--ds-border);
}
.ds-tab {
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--ds-fg-2);
  padding: 8px 12px 10px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  margin-bottom: -1px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ds-tab:hover { color: var(--ds-fg); }
.ds-tab.active { color: var(--ds-fg); font-weight: 600; border-bottom-color: var(--ds-accent); }
.ds-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--ds-surface-2);
  border: 1px solid var(--ds-border);
  color: var(--ds-fg-2);
}
.ds-badge-accent {
  background: var(--ds-accent-soft);
  border-color: rgba(59, 130, 246, 0.35);
  color: var(--ds-accent);
}
.ds-badge-ok {
  background: rgba(16, 185, 129, 0.14);
  border-color: rgba(16, 185, 129, 0.35);
  color: var(--ds-ok);
}
.ds-badge-warn {
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.4);
  color: var(--ds-warn);
}
.ds-badge-danger {
  background: rgba(239, 68, 68, 0.14);
  border-color: rgba(239, 68, 68, 0.45);
  color: var(--ds-danger);
}

/* Buttons & Inputs */
.ds-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid var(--ds-border-strong);
  background: var(--ds-surface);
  color: var(--ds-fg);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.ds-btn:hover:not(:disabled) { background: var(--ds-surface-2); }
.ds-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.ds-btn-primary {
  background: var(--ds-accent);
  border-color: var(--ds-accent);
  color: #fff;
  font-weight: 600;
}
.ds-btn-primary:hover:not(:disabled) { opacity: 0.92; background: var(--ds-accent); }
.ds-btn-danger {
  border-color: rgba(239, 68, 68, 0.45);
  color: var(--ds-danger);
}
.ds-btn-sm { padding: 4px 9px; font-size: 12px; }

.ds-input, .ds-select {
  background: var(--ds-surface);
  border: 1px solid var(--ds-border-strong);
  border-radius: 6px;
  color: var(--ds-fg);
  padding: 7px 11px;
  font-size: 13px;
  outline: none;
}
.ds-input:focus, .ds-select:focus { border-color: var(--ds-accent); }

/* Toolbar & Categories */
.ds-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.ds-search { flex: 1; min-width: 220px; }
.ds-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--ds-border);
  background: var(--ds-surface);
  color: var(--ds-fg-2);
  font-size: 12px;
  cursor: pointer;
}
.ds-toggle.on {
  border-color: rgba(59, 130, 246, 0.45);
  background: var(--ds-accent-soft);
  color: var(--ds-accent);
  font-weight: 600;
}
.ds-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}
.ds-cat {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--ds-border);
  background: var(--ds-surface);
  color: var(--ds-fg-2);
  font-size: 12px;
  cursor: pointer;
}
.ds-cat:hover { border-color: var(--ds-border-strong); color: var(--ds-fg); }
.ds-cat.active {
  background: var(--ds-accent-soft);
  border-color: rgba(59, 130, 246, 0.45);
  color: var(--ds-accent);
  font-weight: 600;
}

/* Task Banner */
.ds-task-banner {
  border: 1px solid var(--ds-border-strong);
  background: var(--ds-surface);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 14px;
}
.ds-task-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ds-task-logs {
  margin-top: 8px;
  padding: 8px 10px;
  background: var(--ds-bg);
  border: 1px solid var(--ds-border);
  border-radius: 6px;
  max-height: 180px;
  overflow: auto;
  font-family: var(--ds-mono);
  font-size: 11.5px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--ds-fg-2);
}
@keyframes ds-spin {
  to { transform: rotate(360deg); }
}
@keyframes ds-indeterminate {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(300%); }
}
.ds-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid var(--ds-border-strong);
  border-top-color: var(--ds-accent);
  display: inline-block;
  flex-shrink: 0;
  animation: ds-spin 0.75s linear infinite;
}
.ds-progress-track {
  margin-top: 12px;
  height: 4px;
  border-radius: 999px;
  background: var(--ds-surface-2);
  overflow: hidden;
}
.ds-progress-bar {
  width: 35%;
  height: 100%;
  border-radius: 999px;
  background: var(--ds-accent);
  animation: ds-indeterminate 1.2s ease-in-out infinite;
}

/* Grid & Cards */
.ds-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
}
.ds-card {
  border: 1px solid var(--ds-border);
  background: var(--ds-surface);
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 120ms ease;
}
.ds-card:hover { border-color: var(--ds-border-strong); }
.ds-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}
.ds-card-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 650;
  cursor: pointer;
  color: var(--ds-fg);
}
.ds-card-title:hover { color: var(--ds-accent); }
.ds-card-slug { font-size: 11.5px; color: var(--ds-muted); }
.ds-card-tldr {
  margin: 0;
  font-size: 12.5px;
  color: var(--ds-fg-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.ds-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--ds-muted);
}
.ds-card-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--ds-border);
}
.ds-fav-btn {
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  color: var(--ds-muted);
  padding: 2px 4px;
}
.ds-fav-btn.on { color: #f59e0b; }

/* Detail Modal */
.ds-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.62);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 28px 16px;
  overflow-y: auto;
  z-index: 9999;
}
.ds-modal {
  width: 100%;
  max-width: 820px;
  background: var(--ds-bg);
  border: 1px solid var(--ds-border-strong);
  border-radius: 12px;
  padding: 20px 24px 24px;
  color: var(--ds-fg);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
}
.ds-spec-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 22px;
  padding: 10px 0;
  margin: 12px 0;
  border-top: 1px solid var(--ds-border);
  border-bottom: 1px solid var(--ds-border);
  font-size: 12.5px;
}
.ds-install-panel {
  border: 1px solid rgba(59, 130, 246, 0.45);
  background: var(--ds-accent-soft);
  border-radius: 10px;
  padding: 14px 16px;
  margin: 14px 0 18px;
}
.ds-cmd-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: var(--ds-bg);
  border: 1px solid var(--ds-border-strong);
  border-radius: 7px;
  padding: 9px 12px;
  margin-top: 6px;
}
.ds-cmd-code {
  font-family: var(--ds-mono);
  font-size: 13px;
  overflow-x: auto;
  white-space: nowrap;
  flex: 1;
}
.ds-section-box {
  border: 1px solid var(--ds-border);
  background: var(--ds-surface);
  border-radius: 8px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.ds-section-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ds-muted);
  margin-bottom: 8px;
}
.ds-md { white-space: pre-wrap; font-size: 13px; line-height: 1.65; color: var(--ds-fg-2); word-break: break-word; }
.ds-md-rendered { font-size: 13px; line-height: 1.65; color: var(--ds-fg-2); word-break: break-word; }
.ds-md-rendered p:last-child { margin-bottom: 0 !important; }
.ds-fold {
  border: 1px solid var(--ds-border);
  background: var(--ds-surface);
  border-radius: 8px;
  margin-bottom: 10px;
}
.ds-fold summary {
  padding: 10px 14px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: var(--ds-fg-2);
  list-style: none;
  display: flex;
  justify-content: space-between;
}
.ds-fold-body {
  border-top: 1px solid var(--ds-border);
  padding: 10px 14px;
  overflow-x: auto;
}
.ds-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.ds-table th, .ds-table td {
  text-align: left;
  padding: 7px 8px;
  border-bottom: 1px solid var(--ds-border);
}
.ds-table th { color: var(--ds-muted); font-weight: 500; }

/* Installed & Settings rows */
.ds-list { display: flex; flex-direction: column; gap: 8px; }
.ds-list-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--ds-border);
  border-radius: 8px;
  background: var(--ds-surface);
}
.ds-form-group { margin-bottom: 14px; }
.ds-form-label { display: block; font-size: 12.5px; font-weight: 600; margin-bottom: 5px; }
.ds-form-hint { font-size: 12px; color: var(--ds-muted); margin-top: 4px; }
.ds-alert {
  padding: 9px 12px;
  border-radius: 7px;
  font-size: 12.5px;
  margin-bottom: 12px;
  border: 1px solid var(--ds-border-strong);
  background: var(--ds-surface);
}
.ds-alert-warn { border-color: rgba(245, 158, 11, 0.45); color: var(--ds-warn); }
.ds-alert-err { border-color: rgba(239, 68, 68, 0.45); color: var(--ds-danger); }
`;

export function mountStoreStyles(): () => void {
  if (typeof document === 'undefined') return () => {};
  // Replace any stale legacy style tag from older plugin versions so upgraded CSS always takes effect,
  // while keeping each mount's own <style> element isolated so overlapping HMR/uninstall cleanups
  // never strip the active instance's stylesheet.
  const legacy = document.getElementById(STYLE_TAG_ID);
  if (legacy) legacy.remove();
  const tag = document.createElement('style');
  tag.setAttribute('data-plugin', 'dsh-store-plugin');
  tag.setAttribute('data-style-key', STYLE_TAG_ID);
  tag.textContent = STORE_CSS;
  document.head.appendChild(tag);
  return () => {
    if (tag.isConnected) tag.remove();
  };
}
