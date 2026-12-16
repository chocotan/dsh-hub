window.__ModuleLoader__.load({ id: "dsh-store-plugin", factory: (require) => { var module = { exports: {} }; var exports = module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_react11 = __toESM(require("react"), 1);

// src/client/components/ErrorBoundary.tsx
var import_react = __toESM(require("react"), 1);
var StoreErrorBoundary = class extends import_react.default.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return /* @__PURE__ */ import_react.default.createElement("div", { style: { padding: 20, border: "1px solid rgba(239,68,68,0.4)", borderRadius: 8 } }, /* @__PURE__ */ import_react.default.createElement("strong", null, "DSH Store UI encountered an error"), /* @__PURE__ */ import_react.default.createElement("pre", { style: { marginTop: 8, fontSize: 12, whiteSpace: "pre-wrap" } }, this.state.error.message), /* @__PURE__ */ import_react.default.createElement(
        "button",
        {
          type: "button",
          onClick: () => this.setState({ error: null }),
          style: { marginTop: 8, padding: "5px 10px", cursor: "pointer" }
        },
        "Retry"
      ));
    }
    return this.props.children;
  }
};

// src/client/components/StoreApp.tsx
var import_react10 = __toESM(require("react"), 1);

// src/shared/categories.ts
var DSH_CATEGORY_LABELS = {
  agi: { en: "AGI Architecture", zh: "AGI \u67B6\u6784\u63A2\u7D22", ja: "AGI \u30A2\u30FC\u30AD\u30C6\u30AF\u30C1\u30E3" },
  ui: { en: "UI Enhancements", zh: "UI \u589E\u5F3A", ja: "UI \u62E1\u5F35" },
  usage: { en: "Usage & Billing", zh: "\u7528\u91CF\u4E0E\u8BA1\u8D39", ja: "\u5229\u7528\u91CF\u30FB\u8AB2\u91D1" },
  theme: { en: "Themes", zh: "\u4E3B\u9898\u4E0E\u5916\u89C2", ja: "\u30C6\u30FC\u30DE" },
  model: { en: "Models & Providers", zh: "\u6A21\u578B\u4E0E\u8D26\u53F7\u63A5\u5165", ja: "\u30E2\u30C7\u30EB\u9023\u643A" },
  identity: { en: "Identity & Comm", zh: "\u8EAB\u4EFD\u4E0E\u901A\u4FE1", ja: "\u30A2\u30A4\u30C7\u30F3\u30C6\u30A3\u30C6\u30A3" },
  session: { en: "Sessions", zh: "\u4F1A\u8BDD\u4E0E\u6D88\u606F", ja: "\u30BB\u30C3\u30B7\u30E7\u30F3" },
  memory: { en: "Memory", zh: "\u8BB0\u5FC6", ja: "\u30E1\u30E2\u30EA" },
  tools: { en: "Tools & Capabilities", zh: "\u5DE5\u5177\u4E0E\u80FD\u529B", ja: "\u30C4\u30FC\u30EB\u30FB\u6A5F\u80FD" },
  wsl: { en: "WSL & Windows", zh: "WSL \u4E0E Windows", ja: "WSL\u30FBWindows" },
  browser: { en: "Browser & Web", zh: "\u6D4F\u89C8\u5668\u4E0E\u7F51\u9875", ja: "\u30D6\u30E9\u30A6\u30B6" },
  vision: { en: "Vision", zh: "\u89C6\u89C9\u4E0E\u591A\u6A21\u6001", ja: "\u30D3\u30B8\u30E7\u30F3" },
  voice: { en: "Voice & Audio", zh: "\u8BED\u97F3\u4E0E\u97F3\u9891", ja: "\u97F3\u58F0" },
  docs: { en: "Docs & Rendering", zh: "\u6587\u6863\u4E0E\u6E32\u67D3", ja: "\u30C9\u30AD\u30E5\u30E1\u30F3\u30C8" },
  skill: { en: "Skills", zh: "\u6280\u80FD\u5305", ja: "\u30B9\u30AD\u30EB\u30D1\u30C3\u30AF" },
  workflow: { en: "Workflow", zh: "\u5DE5\u4F5C\u6D41\u4E0E\u81EA\u52A8\u5316", ja: "\u30EF\u30FC\u30AF\u30D5\u30ED\u30FC" },
  git: { en: "Git & Review", zh: "Git \u4E0E\u4EE3\u7801\u8BC4\u5BA1", ja: "Git\u30FB\u30EC\u30D3\u30E5\u30FC" },
  notify: { en: "Notifications", zh: "\u901A\u77E5\u4E0E\u96C6\u6210", ja: "\u901A\u77E5\u30FB\u9023\u643A" },
  dev: { en: "Dev & Runtime", zh: "\u5F00\u53D1\u4E0E\u8FD0\u884C\u65F6", ja: "\u958B\u767A\u30FB\u30E9\u30F3\u30BF\u30A4\u30E0" },
  security: { en: "Security", zh: "\u5B89\u5168\u4E0E\u6743\u9650", ja: "\u30BB\u30AD\u30E5\u30EA\u30C6\u30A3" },
  remote: { en: "Remote & Mobile", zh: "\u8FDC\u7A0B\u4E0E\u79FB\u52A8\u7AEF", ja: "\u30EA\u30E2\u30FC\u30C8" },
  market: { en: "Markets & Managers", zh: "\u63D2\u4EF6\u5E02\u573A\u4E0E\u7BA1\u7406", ja: "\u5E02\u5834\u30FB\u7BA1\u7406" },
  fun: { en: "Just for Fun", zh: "\u5A31\u4E50", ja: "\u30A8\u30F3\u30BF\u30E1" },
  coding: { en: "Coding & Git", zh: "\u4EE3\u7801\u4E0E Git", ja: "\u30B3\u30FC\u30C7\u30A3\u30F3\u30B0" },
  devops: { en: "DevOps", zh: "\u8FD0\u7EF4\u90E8\u7F72", ja: "DevOps" },
  database: { en: "Database", zh: "\u6570\u636E\u5E93", ja: "\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9" },
  search: { en: "Search", zh: "\u68C0\u7D22", ja: "\u691C\u7D22" },
  filesystem: { en: "Filesystem", zh: "\u6587\u4EF6\u7CFB\u7EDF", ja: "\u30D5\u30A1\u30A4\u30EB" },
  productivity: { en: "Productivity", zh: "\u6548\u7387\u534F\u4F5C", ja: "\u751F\u7523\u6027" },
  other: { en: "Other", zh: "\u5176\u4ED6", ja: "\u305D\u306E\u4ED6" }
};
function categoryLabel(category, lang) {
  return DSH_CATEGORY_LABELS[category]?.[lang] ?? DSH_CATEGORY_LABELS[category]?.en ?? category;
}

// src/client/api.ts
async function requestJson(url, init) {
  const res = await fetch(url, {
    credentials: "same-origin",
    ...init,
    headers: {
      ...init?.method === "POST" ? { "Content-Type": "application/json" } : {},
      ...init?.headers ?? {}
    }
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const errMsg = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return body;
}
var storeApi = {
  getHealth() {
    return requestJson("/dsh-store/health");
  },
  getCatalog(params) {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.category) qs.set("category", params.category);
    if (params.favoritesOnly) qs.set("favorites", "1");
    if (params.sort) qs.set("sort", params.sort);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.refresh) qs.set("refresh", "1");
    const query = qs.toString();
    return requestJson(query ? `/dsh-store/catalog?${query}` : "/dsh-store/catalog");
  },
  getPluginDetail(slug) {
    const encoded = slug.split("/").map((s) => encodeURIComponent(s)).join("/");
    return requestJson(`/dsh-store/plugin/${encoded}`);
  },
  getInstalled() {
    return requestJson("/dsh-store/installed");
  },
  getTask() {
    return requestJson("/dsh-store/task");
  },
  install(id) {
    return requestJson("/dsh-store/install", {
      method: "POST",
      body: JSON.stringify({ id })
    });
  },
  upgrade(name2) {
    return requestJson("/dsh-store/upgrade", {
      method: "POST",
      body: JSON.stringify({ name: name2 })
    });
  },
  upgradeAll() {
    return requestJson("/dsh-store/upgrade-all", {
      method: "POST",
      body: JSON.stringify({})
    });
  },
  uninstall(name2) {
    return requestJson("/dsh-store/uninstall", {
      method: "POST",
      body: JSON.stringify({ name: name2 })
    });
  },
  cancelTask() {
    return requestJson("/dsh-store/task/cancel", {
      method: "POST",
      body: JSON.stringify({})
    });
  },
  toggleFavorite(key, enabled) {
    return requestJson("/dsh-store/favorites", {
      method: "POST",
      body: JSON.stringify({ key, ...enabled !== void 0 ? { enabled } : {} })
    });
  },
  getConfig() {
    return requestJson("/dsh-store/config");
  },
  saveConfig(patch) {
    return requestJson("/dsh-store/config", {
      method: "POST",
      body: JSON.stringify(patch)
    });
  },
  exportBackup() {
    return requestJson("/dsh-store/backup");
  },
  importFavoritesBackup(favorites) {
    return requestJson("/dsh-store/backup", {
      method: "POST",
      body: JSON.stringify({ favorites })
    });
  },
  validateBackup(raw) {
    return requestJson("/dsh-store/backup/validate", {
      method: "POST",
      body: JSON.stringify(raw)
    });
  },
  restoreBackup(backup, installMissing = false) {
    return requestJson("/dsh-store/backup/restore", {
      method: "POST",
      body: JSON.stringify({ backup, installMissing })
    });
  },
  cloudSyncBackup(payload) {
    return requestJson("/dsh-store/backup/cloud", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  aiSearch(query, lang, limit = 8) {
    return requestJson("/dsh-store/ai/search", {
      method: "POST",
      body: JSON.stringify({ query, lang, limit })
    });
  },
  aiRecommend(lang, limit = 8) {
    return requestJson("/dsh-store/ai/recommend", {
      method: "POST",
      body: JSON.stringify({ lang, limit })
    });
  },
  restartHost() {
    return requestJson("/dsh-store/restart", {
      method: "POST",
      body: JSON.stringify({})
    });
  },
  checkSelfUpdate(refresh = false) {
    return requestJson(
      refresh ? "/dsh-store/self-update?refresh=1" : "/dsh-store/self-update"
    );
  },
  applySelfUpdate() {
    return requestJson("/dsh-store/self-update", {
      method: "POST",
      body: JSON.stringify({})
    });
  }
};

// src/client/locales.ts
var en = {
  nav: "DSH Store",
  title: "DSH Plugin Store",
  subtitle: "DeepSeek Harness community plugin registry & manager",
  tabDiscover: "Discover",
  tabInstalled: "Installed",
  tabSettings: "Settings",
  searchPlaceholder: "Search plugins by title, owner/repo, or npm package...",
  allCategories: "All",
  favoritesOnly: "Favorites",
  sortPopular: "Stars",
  sortDownloads: "Downloads",
  sortNew: "Newest",
  sortName: "A\u2013Z",
  refresh: "Refresh",
  install: "Install",
  installing: "Installing...",
  installed: "Installed",
  update: "Update",
  updateAll: "Update all",
  uninstall: "Uninstall",
  confirmUninstall: "Confirm remove?",
  manageInDsh: "Configure",
  details: "Details",
  copyCmd: "Copy install",
  copied: "Copied",
  close: "Close",
  cancel: "Cancel",
  showLogs: "Logs",
  hideLogs: "Hide logs",
  restartRequired: "Restart DSH to load the updated plugin code.",
  taskDone: "Completed",
  taskFailed: "Failed",
  taskCancelled: "Cancelled",
  readmeTitle: "README",
  versionsTitle: "Versions & DSH Compatibility",
  capabilitiesTitle: "Exposed Tools",
  configSchemaTitle: "Configuration Schema",
  installCommandTitle: "Install Command",
  fromNpm: "# from npm (prebuilt, recommended)",
  fromGithub: "# from GitHub (may prompt allowBuilds in pnpm-workspace.yaml)",
  emptyDiscover: "No matching plugins found.",
  emptyInstalled: "No community plugins installed in this profile yet.",
  exportBackup: "Export backup JSON",
  importBackup: "Import favorites JSON",
  backupCopied: "Backup exported",
  registryUrlLabel: "Primary Registry URL",
  registryUrlHint: "Points to your dsh-plugin-store server (or any DSH format-1 /index.json).",
  regionLabel: "Download Region / npm Mirror",
  regionGlobal: "Global (registry.npmjs.org)",
  regionChina: "China Mirror (registry.npmmirror.com)",
  extraCatalogsTitle: "Additional Catalog Sources",
  addCatalog: "Add catalog",
  catalogLabelPlaceholder: "Source name (e.g. Awesome DSH)",
  catalogUrlPlaceholder: "https://.../index.json or plugins.json",
  saveSettings: "Save settings",
  saved: "Saved",
  diagnosticsTitle: "Host Diagnostics",
  profileLabel: "Active Profile",
  installerModeLabel: "Installer Engine",
  loading: "Loading...",
  updatesAvailable: "updates available",
  githubManualOnly: "GitHub-only (copy CLI)",
  tabThemes: "Themes",
  aiSearchToggle: "AI Search",
  aiSearchPlaceholder: "Describe the plugin you want, then press Enter...",
  aiRecommendBtn: "AI Picks for Me",
  aiSearching: "AI is picking plugins...",
  aiClear: "Back to catalog",
  restartNow: "Restart DSH",
  confirmRestart: "Confirm Restart?",
  cloudBackupBtn: "Cloud Sync (WebDAV / Gist)",
  exportDiagBtn: "Export Diagnostics"
};
var zh = {
  nav: "\u63D2\u4EF6\u5546\u5E97",
  title: "DSH \u63D2\u4EF6\u5546\u5E97",
  subtitle: "DeepSeek Harness \u793E\u533A\u63D2\u4EF6\u5E02\u573A\u4E0E\u7BA1\u7406\u5668",
  tabDiscover: "\u53D1\u73B0\u63D2\u4EF6",
  tabInstalled: "\u5DF2\u5B89\u88C5",
  tabSettings: "\u6570\u636E\u6E90\u4E0E\u8BBE\u7F6E",
  searchPlaceholder: "\u641C\u7D22\u63D2\u4EF6\u540D\u79F0\u3001owner/repo \u6216 npm \u5305\u540D...",
  allCategories: "\u5168\u90E8",
  favoritesOnly: "\u6211\u7684\u6536\u85CF",
  sortPopular: "Star \u6392\u884C",
  sortDownloads: "\u5468\u4E0B\u8F7D\u91CF",
  sortNew: "\u6700\u65B0\u66F4\u65B0",
  sortName: "\u540D\u79F0 A\u2013Z",
  refresh: "\u5237\u65B0",
  install: "\u4E00\u952E\u5B89\u88C5",
  installing: "\u5B89\u88C5\u4E2D...",
  installed: "\u5DF2\u5B89\u88C5",
  update: "\u66F4\u65B0",
  updateAll: "\u5168\u90E8\u66F4\u65B0",
  uninstall: "\u5378\u8F7D",
  confirmUninstall: "\u786E\u8BA4\u5378\u8F7D\uFF1F",
  manageInDsh: "\u63D2\u4EF6\u914D\u7F6E",
  details: "\u8BE6\u60C5",
  copyCmd: "\u590D\u5236\u5B89\u88C5\u547D\u4EE4",
  copied: "\u5DF2\u590D\u5236",
  close: "\u5173\u95ED",
  cancel: "\u53D6\u6D88\u4EFB\u52A1",
  showLogs: "\u67E5\u770B\u65E5\u5FD7",
  hideLogs: "\u6536\u8D77\u65E5\u5FD7",
  restartRequired: "\u63D2\u4EF6\u5DF2\u66F4\u65B0\uFF0C\u8BF7\u91CD\u542F DSH \u4EE5\u52A0\u8F7D\u65B0\u7248\u672C\u4EE3\u7801\u3002",
  taskDone: "\u64CD\u4F5C\u5B8C\u6210",
  taskFailed: "\u64CD\u4F5C\u5931\u8D25",
  taskCancelled: "\u5DF2\u53D6\u6D88",
  readmeTitle: "README \u6587\u6863",
  versionsTitle: "\u5386\u53F2\u7248\u672C\u4E0E DSH \u517C\u5BB9\u77E9\u9635",
  capabilitiesTitle: "\u66B4\u9732\u5DE5\u5177\u4E0E\u80FD\u529B",
  configSchemaTitle: "\u914D\u7F6E\u53C2\u6570",
  installCommandTitle: "\u5B89\u88C5\u547D\u4EE4",
  fromNpm: "# \u4ECE npm \u5B89\u88C5\uFF08\u9884\u6784\u5EFA\uFF0C\u63A8\u8350\uFF09",
  fromGithub: "# \u4ECE GitHub \u5B89\u88C5\uFF08\u9996\u6B21\u53EF\u80FD\u9700\u5728 pnpm-workspace.yaml \u4E2D\u653E\u884C allowBuilds\uFF09",
  emptyDiscover: "\u672A\u627E\u5230\u5339\u914D\u7684\u63D2\u4EF6\u3002",
  emptyInstalled: "\u5F53\u524D Profile \u6682\u672A\u5B89\u88C5\u793E\u533A\u63D2\u4EF6\u3002",
  exportBackup: "\u5BFC\u51FA\u63D2\u4EF6\u6E05\u5355\u5907\u4EFD",
  importBackup: "\u5BFC\u5165\u6536\u85CF\u5907\u4EFD",
  backupCopied: "\u5DF2\u5BFC\u51FA\u5907\u4EFD",
  registryUrlLabel: "\u4E3B\u6CE8\u518C\u8868\u5730\u5740\uFF08Registry URL\uFF09",
  registryUrlHint: "\u586B\u5199\u4F60\u7684 dsh-plugin-store \u670D\u52A1\u5730\u5740\uFF0C\u6216\u4EFB\u610F DSH format-1 /index.json \u7D22\u5F15\u6E90\u3002",
  regionLabel: "\u4E0B\u8F7D\u7EBF\u8DEF / npm \u955C\u50CF\u6E90",
  regionGlobal: "\u5168\u7403\u5B98\u65B9\u6E90 (registry.npmjs.org)",
  regionChina: "\u4E2D\u56FD\u955C\u50CF\u52A0\u901F (registry.npmmirror.com)",
  extraCatalogsTitle: "\u9644\u52A0\u63D2\u4EF6\u76EE\u5F55\u6E90",
  addCatalog: "\u6DFB\u52A0\u76EE\u5F55\u6E90",
  catalogLabelPlaceholder: "\u76EE\u5F55\u540D\u79F0\uFF08\u5982 Awesome DSH\uFF09",
  catalogUrlPlaceholder: "https://.../index.json \u6216 plugins.json",
  saveSettings: "\u4FDD\u5B58\u8BBE\u7F6E",
  saved: "\u5DF2\u4FDD\u5B58",
  diagnosticsTitle: "\u5BBF\u4E3B\u8BCA\u65AD\u4FE1\u606F",
  profileLabel: "\u5F53\u524D Profile",
  installerModeLabel: "\u5B89\u88C5\u5F15\u64CE",
  loading: "\u52A0\u8F7D\u4E2D...",
  updatesAvailable: "\u4E2A\u53EF\u66F4\u65B0",
  githubManualOnly: "GitHub \u6E90\u7801\uFF08\u590D\u5236\u547D\u4EE4\uFF09",
  tabThemes: "\u4E3B\u9898",
  aiSearchToggle: "AI \u641C\u7D22",
  aiSearchPlaceholder: "\u4E00\u53E5\u8BDD\u63CF\u8FF0\u4F60\u60F3\u8981\u7684\u63D2\u4EF6\uFF0C\u6309\u56DE\u8F66\u7531\u5F53\u524D DSH \u6A21\u578B\u6311\u9009...",
  aiRecommendBtn: "AI \u731C\u4F60\u559C\u6B22",
  aiSearching: "AI \u6B63\u5728\u4E3A\u4F60\u7B5B\u9009\u63D2\u4EF6...",
  aiClear: "\u8FD4\u56DE\u5168\u90E8\u63D2\u4EF6",
  restartNow: "\u4E00\u952E\u91CD\u542F DSH",
  confirmRestart: "\u786E\u8BA4\u7ACB\u5373\u91CD\u542F\uFF1F",
  cloudBackupBtn: "\u4E91\u7AEF\u540C\u6B65 (WebDAV / Gist)",
  exportDiagBtn: "\u5BFC\u51FA\u8BCA\u65AD\u65E5\u5FD7"
};
var ja = {
  ...en,
  nav: "DSH \u30B9\u30C8\u30A2",
  title: "DSH \u30D7\u30E9\u30B0\u30A4\u30F3\u30B9\u30C8\u30A2",
  subtitle: "DeepSeek Harness \u30D7\u30E9\u30B0\u30A4\u30F3\u5E02\u5834\u30FB\u30DE\u30CD\u30FC\u30B8\u30E3\u30FC",
  tabDiscover: "\u63A2\u3059",
  tabInstalled: "\u30A4\u30F3\u30B9\u30C8\u30FC\u30EB\u6E08\u307F",
  tabSettings: "\u8A2D\u5B9A",
  searchPlaceholder: "\u30D7\u30E9\u30B0\u30A4\u30F3\u540D\u30FBowner/repo\u30FBnpm \u30D1\u30C3\u30B1\u30FC\u30B8\u3067\u691C\u7D22...",
  allCategories: "\u3059\u3079\u3066",
  favoritesOnly: "\u304A\u6C17\u306B\u5165\u308A",
  refresh: "\u66F4\u65B0",
  install: "\u30A4\u30F3\u30B9\u30C8\u30FC\u30EB",
  installed: "\u5C0E\u5165\u6E08\u307F",
  update: "\u30A2\u30C3\u30D7\u30C7\u30FC\u30C8",
  updateAll: "\u3059\u3079\u3066\u66F4\u65B0",
  uninstall: "\u524A\u9664",
  copyCmd: "\u30B3\u30DE\u30F3\u30C9\u3092\u30B3\u30D4\u30FC",
  copied: "\u30B3\u30D4\u30FC\u6E08\u307F",
  versionsTitle: "\u30D0\u30FC\u30B8\u30E7\u30F3 & DSH \u4E92\u63DB\u6027",
  saveSettings: "\u8A2D\u5B9A\u3092\u4FDD\u5B58"
};
function normalizeLang(raw) {
  const s = (raw ?? "en").toLowerCase();
  if (s.startsWith("zh")) return "zh";
  if (s.startsWith("ja")) return "ja";
  return "en";
}

// src/client/components/InstallConfirmModal.tsx
var import_react2 = __toESM(require("react"), 1);
function InstallConfirmModal({
  item,
  lang,
  t,
  busy,
  onCancel,
  onConfirm
}) {
  const isZh = lang === "zh";
  const [audit, setAudit] = import_react2.default.useState(null);
  const [loading, setLoading] = import_react2.default.useState(true);
  import_react2.default.useEffect(() => {
    let alive = true;
    setLoading(true);
    void storeApi.getPluginDetail(item.slug).then((detail) => {
      if (alive) setAudit(detail.permissions ?? null);
    }).catch(() => {
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [item.slug]);
  const riskLabel = (level) => {
    if (level === "high") return isZh ? "\u9AD8\u98CE\u9669 \xB7 \u542B\u6784\u5EFA\u811A\u672C/\u547D\u4EE4\u6267\u884C" : "High \xB7 Build scripts / Commands";
    if (level === "medium") return isZh ? "\u4E2D\u7B49 \xB7 \u8BFB\u5199\u4E0E\u7F51\u7EDC\u4EA4\u4E92" : "Medium \xB7 Files & Network";
    return isZh ? "\u4F4E\u98CE\u9669 \xB7 \u5E38\u89C4\u6269\u5C55" : "Low \xB7 Standard plugin";
  };
  return /* @__PURE__ */ import_react2.default.createElement("div", { className: "ds-modal-backdrop", onClick: onCancel }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ds-modal", style: { maxWidth: 540 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react2.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 } }, /* @__PURE__ */ import_react2.default.createElement("h2", { style: { margin: 0, fontSize: 17, fontWeight: 700 } }, isZh ? `\u786E\u8BA4\u5B89\u88C5 ${item.displayName}` : `Confirm Install: ${item.displayName}`), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ds-btn ds-btn-sm", onClick: onCancel }, t("close"))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ds-mono", style: { fontSize: 12, color: "var(--ds-muted)", marginTop: 6 } }, item.npmName ? `npm: ${item.npmName}` : `github: ${item.slug}`, item.latestVersion ? ` \xB7 v${item.latestVersion}` : ""), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ds-section-box", style: { marginTop: 14 } }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ds-section-label" }, isZh ? "\u88C5\u524D\u5B89\u5168\u4E0E\u6743\u9650\u9759\u6001\u626B\u63CF" : "Pre-Install Permission & Safety Scan"), loading ? /* @__PURE__ */ import_react2.default.createElement("div", { style: { fontSize: 12.5, color: "var(--ds-muted)" } }, isZh ? "\u6B63\u5728\u626B\u63CF\u5305\u6E05\u5355\u4E0E\u6743\u9650\u58F0\u660E..." : "Scanning package metadata & permissions...") : audit ? /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 } }, /* @__PURE__ */ import_react2.default.createElement(
    "span",
    {
      className: `ds-badge ${audit.riskLevel === "low" ? "ds-badge-ok" : audit.riskLevel === "high" ? "ds-badge-danger" : "ds-badge-accent"}`
    },
    riskLabel(audit.riskLevel)
  ), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ds-badge" }, isZh ? "\u8BFB\u5199\u6587\u4EF6" : "Files", ": ", audit.readsFiles ? "\u2713" : "\u2014"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ds-badge" }, isZh ? "\u8054\u7F51\u8BBF\u95EE" : "Network", ": ", audit.networkAccess ? "\u2713" : "\u2014"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ds-badge" }, isZh ? "\u6267\u884C\u547D\u4EE4" : "Commands", ": ", audit.runsCommands ? "\u2713" : "\u2014"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ds-badge" }, isZh ? "\u6784\u5EFA\u811A\u672C" : "Build scripts", ": ", audit.hasBuildScripts ? "\u26A0" : isZh ? "\u65E0" : "None")), /* @__PURE__ */ import_react2.default.createElement("ul", { style: { margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--ds-fg-2)", lineHeight: 1.6 } }, audit.notes.map((n, i) => /* @__PURE__ */ import_react2.default.createElement("li", { key: i }, n)))) : /* @__PURE__ */ import_react2.default.createElement("div", { style: { fontSize: 12.5, color: "var(--ds-fg-2)" } }, isZh ? "\u9ED8\u8BA4\u7981\u7528\u672A\u7ECF\u6388\u6743\u7684 pnpm \u6784\u5EFA\u811A\u672C\uFF08allowBuilds\uFF09\uFF0C\u5B89\u88C5\u8FC7\u7A0B\u53EF\u968F\u65F6\u53D6\u6D88\u3002" : "Untrusted pnpm build scripts remain blocked by default.")), /* @__PURE__ */ import_react2.default.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 } }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ds-btn", onClick: onCancel }, t("cancel")), /* @__PURE__ */ import_react2.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary",
      disabled: busy,
      onClick: () => onConfirm(item.npmName ?? item.slug)
    },
    isZh ? "\u786E\u8BA4\u5B89\u88C5" : "Install Now"
  ))));
}

// src/client/components/InstalledTab.tsx
var import_react3 = __toESM(require("react"), 1);
function InstalledTab({
  items,
  updatableCount,
  lang,
  t,
  busy,
  openPackage,
  onOpenDetail,
  onUpgrade,
  onUpgradeAll,
  onUninstall,
  onFavoritesImported,
  onTaskStarted
}) {
  const [confirming, setConfirming] = import_react3.default.useState(null);
  const [backupMsg, setBackupMsg] = import_react3.default.useState(null);
  const [pendingRestore, setPendingRestore] = import_react3.default.useState(null);
  const [showCloud, setShowCloud] = import_react3.default.useState(false);
  const [cloudProvider, setCloudProvider] = import_react3.default.useState("webdav");
  const [webdavUrl, setWebdavUrl] = import_react3.default.useState("");
  const [webdavUser, setWebdavUser] = import_react3.default.useState("");
  const [webdavPass, setWebdavPass] = import_react3.default.useState("");
  const [gistToken, setGistToken] = import_react3.default.useState("");
  const [gistId, setGistId] = import_react3.default.useState("");
  const [cloudBusy, setCloudBusy] = import_react3.default.useState(false);
  const isZh = lang === "zh";
  const handleExport = async () => {
    try {
      const data = await storeApi.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dsh-plugins-backup-${data.profileName}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg(t("backupCopied"));
      setTimeout(() => setBackupMsg(null), 2500);
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : "Export failed");
    }
  };
  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ""));
        const report = await storeApi.validateBackup(parsed);
        if (!report.valid) {
          setBackupMsg(report.errors.join("; ") || "Invalid backup");
          return;
        }
        setPendingRestore({ raw: parsed, report });
      } catch (err) {
        setBackupMsg(err instanceof Error ? err.message : "Import validation failed");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };
  const handleConfirmRestore = async (installMissing) => {
    if (!pendingRestore) return;
    try {
      const res = await storeApi.restoreBackup(pendingRestore.raw, installMissing);
      setPendingRestore(null);
      if (installMissing && res.task.status === "running") {
        onTaskStarted?.(res.task);
      }
      setBackupMsg(
        isZh ? `\u5DF2\u6062\u590D ${res.favorites.length} \u4E2A\u6536\u85CF${installMissing && res.validation.missingInstallable.length > 0 ? "\uFF0C\u5DF2\u5F00\u59CB\u5B89\u88C5\u7F3A\u5931\u63D2\u4EF6" : ""}` : `Restored ${res.favorites.length} favorites`
      );
      onFavoritesImported();
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : "Restore failed");
    }
  };
  const handleCloudSync = async (action) => {
    setCloudBusy(true);
    setBackupMsg(null);
    try {
      const res = await storeApi.cloudSyncBackup(
        cloudProvider === "webdav" ? { provider: "webdav", action, url: webdavUrl, username: webdavUser, password: webdavPass } : { provider: "gist", action, token: gistToken, gistId }
      );
      if (res.gistId && !gistId) setGistId(res.gistId);
      if (action === "pull" && res.backup) {
        const report = await storeApi.validateBackup(res.backup);
        setPendingRestore({ raw: res.backup, report });
        setBackupMsg(isZh ? "\u5DF2\u62C9\u53D6\u4E91\u7AEF\u5907\u4EFD\uFF0C\u8BF7\u786E\u8BA4\u6062\u590D\u3002" : "Pulled cloud backup \u2014 review below.");
      } else {
        setBackupMsg(isZh ? `\u4E91\u7AEF\u5907\u4EFD\u63A8\u9001\u6210\u529F${res.gistId ? ` (Gist: ${res.gistId})` : ""}` : "Cloud backup pushed.");
      }
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : "Cloud sync failed");
    } finally {
      setCloudBusy(false);
    }
  };
  return /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-toolbar", style: { justifyContent: "space-between", marginBottom: 14 } }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" } }, updatableCount > 0 && /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: busy,
      onClick: onUpgradeAll
    },
    t("updateAll"),
    " (",
    updatableCount,
    ")"
  ), /* @__PURE__ */ import_react3.default.createElement("button", { type: "button", className: "ds-btn ds-btn-sm", onClick: () => void handleExport() }, t("exportBackup")), /* @__PURE__ */ import_react3.default.createElement("label", { className: "ds-btn ds-btn-sm", style: { cursor: "pointer" } }, t("importBackup"), /* @__PURE__ */ import_react3.default.createElement(
    "input",
    {
      type: "file",
      accept: "application/json",
      style: { display: "none" },
      onChange: handleImportFile
    }
  )), /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-btn ds-btn-sm ${showCloud ? "ds-btn-primary" : ""}`,
      onClick: () => setShowCloud((v) => !v)
    },
    "\u2601\uFE0F ",
    t("cloudBackupBtn")
  )), backupMsg && /* @__PURE__ */ import_react3.default.createElement("span", { className: "ds-badge ds-badge-accent" }, backupMsg)), pendingRestore && /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-section-box", style: { marginBottom: 14 } }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-section-label" }, isZh ? "\u6062\u590D\u524D\u6821\u9A8C\u901A\u8FC7 \xB7 \u8BF7\u786E\u8BA4\u64CD\u4F5C" : "Backup Validated \xB7 Confirm Restore"), /* @__PURE__ */ import_react3.default.createElement("div", { style: { fontSize: 12.5, color: "var(--ds-fg-2)", marginBottom: 10 } }, isZh ? `\u6536\u85CF ${pendingRestore.report.favoritesCount} \u9879 \xB7 \u5DF2\u5B89\u88C5 ${pendingRestore.report.alreadyInstalled.length} \u6B3E \xB7 \u53EF\u8865\u88C5\u7F3A\u5931\u63D2\u4EF6 ${pendingRestore.report.missingInstallable.length} \u6B3E` : `${pendingRestore.report.favoritesCount} favorites \xB7 ${pendingRestore.report.alreadyInstalled.length} installed \xB7 ${pendingRestore.report.missingInstallable.length} installable missing plugins`), /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      onClick: () => void handleConfirmRestore(false)
    },
    isZh ? "\u4EC5\u6062\u590D\u6536\u85CF\u5939" : "Restore Favorites Only"
  ), pendingRestore.report.missingInstallable.length > 0 && /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      disabled: busy,
      onClick: () => void handleConfirmRestore(true)
    },
    isZh ? "\u6062\u590D\u6536\u85CF\u5E76\u5B89\u88C5\u9996\u4E2A\u7F3A\u5931\u63D2\u4EF6" : "Restore & Install First Missing"
  ), /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: () => setPendingRestore(null)
    },
    t("cancel")
  ))), showCloud && /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-section-box", style: { marginBottom: 14 } }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 8, marginBottom: 10, alignItems: "center", flexWrap: "wrap" } }, /* @__PURE__ */ import_react3.default.createElement("strong", { style: { fontSize: 13 } }, t("cloudBackupBtn")), /* @__PURE__ */ import_react3.default.createElement(
    "select",
    {
      className: "ds-select",
      value: cloudProvider,
      onChange: (e) => setCloudProvider(e.target.value === "gist" ? "gist" : "webdav")
    },
    /* @__PURE__ */ import_react3.default.createElement("option", { value: "webdav" }, "WebDAV"),
    /* @__PURE__ */ import_react3.default.createElement("option", { value: "gist" }, "GitHub Private Gist")
  )), cloudProvider === "webdav" ? /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 } }, /* @__PURE__ */ import_react3.default.createElement(
    "input",
    {
      className: "ds-input ds-mono",
      style: { flex: 2, minWidth: 220 },
      value: webdavUrl,
      onChange: (e) => setWebdavUrl(e.target.value),
      placeholder: "https://dav.example.com/dsh-backup.json"
    }
  ), /* @__PURE__ */ import_react3.default.createElement(
    "input",
    {
      className: "ds-input",
      style: { width: 120 },
      value: webdavUser,
      onChange: (e) => setWebdavUser(e.target.value),
      placeholder: isZh ? "\u7528\u6237\u540D\uFF08\u53EF\u9009\uFF09" : "Username"
    }
  ), /* @__PURE__ */ import_react3.default.createElement(
    "input",
    {
      type: "password",
      className: "ds-input",
      style: { width: 120 },
      value: webdavPass,
      onChange: (e) => setWebdavPass(e.target.value),
      placeholder: isZh ? "\u5BC6\u7801\uFF08\u53EF\u9009\uFF09" : "Password"
    }
  )) : /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 } }, /* @__PURE__ */ import_react3.default.createElement(
    "input",
    {
      type: "password",
      className: "ds-input ds-mono",
      style: { flex: 1, minWidth: 220 },
      value: gistToken,
      onChange: (e) => setGistToken(e.target.value),
      placeholder: "GitHub PAT (gist scope)"
    }
  ), /* @__PURE__ */ import_react3.default.createElement(
    "input",
    {
      className: "ds-input ds-mono",
      style: { width: 220 },
      value: gistId,
      onChange: (e) => setGistId(e.target.value),
      placeholder: isZh ? "Gist ID\uFF08\u65B0\u5EFA\u7559\u7A7A\uFF09" : "Gist ID (blank to create)"
    }
  )), /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 8 } }, /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: cloudBusy,
      onClick: () => void handleCloudSync("push")
    },
    isZh ? "\u63A8\u9001\u5907\u4EFD\u5230\u4E91\u7AEF" : "Push Backup"
  ), /* @__PURE__ */ import_react3.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      disabled: cloudBusy,
      onClick: () => void handleCloudSync("pull")
    },
    isZh ? "\u4ECE\u4E91\u7AEF\u62C9\u53D6\u5E76\u6821\u9A8C" : "Pull & Validate"
  ))), items.length === 0 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-alert" }, t("emptyInstalled")) : /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-list" }, items.map((item) => {
    const tldr = lang === "zh" ? item.tldrZh ?? item.tldrEn : lang === "ja" ? item.tldrJa ?? item.tldrEn : item.tldrEn;
    return /* @__PURE__ */ import_react3.default.createElement("div", { key: item.name, className: "ds-list-row" }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { minWidth: 0, flex: 1 } }, /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ import_react3.default.createElement(
      "strong",
      {
        style: { cursor: item.catalogSlug ? "pointer" : "default" },
        onClick: () => item.catalogSlug && onOpenDetail(item.catalogSlug)
      },
      item.displayName
    ), /* @__PURE__ */ import_react3.default.createElement("span", { className: "ds-badge ds-mono" }, "v", item.installedVersion ?? "?"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "ds-badge ds-mono" }, item.sourceKind), item.updateAvailable && item.latestVersion && /* @__PURE__ */ import_react3.default.createElement("span", { className: "ds-badge ds-badge-accent ds-mono" }, "\u2192 v", item.latestVersion)), /* @__PURE__ */ import_react3.default.createElement("div", { className: "ds-card-slug ds-mono" }, item.name, " (", item.spec, ")"), tldr && /* @__PURE__ */ import_react3.default.createElement("div", { style: { fontSize: 12.5, color: "var(--ds-fg-2)", marginTop: 3 } }, tldr)), /* @__PURE__ */ import_react3.default.createElement("div", { style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" } }, item.catalogSlug && /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-sm",
        onClick: () => onOpenDetail(item.catalogSlug)
      },
      t("details")
    ), openPackage && /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-sm",
        onClick: () => openPackage(item.name)
      },
      t("manageInDsh")
    ), item.updateAvailable && !item.isSelf && /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-primary ds-btn-sm",
        disabled: busy,
        onClick: () => onUpgrade(item.name)
      },
      t("update")
    ), item.removable && !item.isSelf && (confirming === item.name ? /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-danger ds-btn-sm",
        disabled: busy,
        onClick: () => {
          setConfirming(null);
          onUninstall(item.name);
        }
      },
      t("confirmUninstall")
    ), /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-sm",
        onClick: () => setConfirming(null)
      },
      t("cancel")
    )) : /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-danger ds-btn-sm",
        disabled: busy,
        onClick: () => setConfirming(item.name)
      },
      t("uninstall")
    ))));
  })));
}

// src/client/components/PluginCard.tsx
var import_react4 = __toESM(require("react"), 1);
function fmtNum(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return String(n);
}
function PluginCard({
  item,
  lang,
  t,
  busy,
  aiReason,
  onOpenDetail,
  onInstall,
  onUpgrade,
  onToggleFavorite
}) {
  const [copied, setCopied] = import_react4.default.useState(false);
  const tldr = lang === "zh" ? item.tldrZh ?? item.tldrEn ?? item.description ?? "" : lang === "ja" ? item.tldrJa ?? item.tldrEn ?? item.description ?? "" : item.tldrEn ?? item.description ?? "";
  const handleCopy = () => {
    void navigator.clipboard?.writeText(item.cliCommand).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  return /* @__PURE__ */ import_react4.default.createElement("article", { className: "ds-card" }, /* @__PURE__ */ import_react4.default.createElement("div", { className: "ds-card-head" }, /* @__PURE__ */ import_react4.default.createElement("div", { style: { minWidth: 0 } }, /* @__PURE__ */ import_react4.default.createElement("h3", { className: "ds-card-title", onClick: () => onOpenDetail(item.slug) }, item.displayName), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ds-card-slug ds-mono" }, item.npmName ?? item.slug)), /* @__PURE__ */ import_react4.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-fav-btn ${item.favorited ? "on" : ""}`,
      title: t("favoritesOnly"),
      onClick: () => onToggleFavorite(item)
    },
    item.favorited ? "\u2605" : "\u2606"
  )), aiReason && /* @__PURE__ */ import_react4.default.createElement(
    "div",
    {
      style: {
        fontSize: 12,
        padding: "6px 9px",
        borderRadius: 6,
        background: "var(--ds-accent-soft)",
        color: "var(--ds-accent)",
        lineHeight: 1.5,
        overflowWrap: "anywhere"
      }
    },
    "\u2728 ",
    aiReason
  ), tldr && /* @__PURE__ */ import_react4.default.createElement("p", { className: "ds-card-tldr" }, tldr), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ds-card-meta" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "ds-badge" }, categoryLabel(item.category, lang)), item.latestVersion && /* @__PURE__ */ import_react4.default.createElement("span", { className: "ds-badge ds-mono" }, "v", item.latestVersion), item.stars > 0 && /* @__PURE__ */ import_react4.default.createElement("span", { className: "ds-mono" }, "\u2605 ", fmtNum(item.stars)), item.weeklyDownloads > 0 && /* @__PURE__ */ import_react4.default.createElement("span", { className: "ds-mono" }, fmtNum(item.weeklyDownloads), "/wk")), /* @__PURE__ */ import_react4.default.createElement("div", { className: "ds-card-actions" }, /* @__PURE__ */ import_react4.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: () => onOpenDetail(item.slug)
    },
    t("details")
  ), /* @__PURE__ */ import_react4.default.createElement("div", { style: { display: "flex", gap: 6 } }, item.updateAvailable && item.npmName ? /* @__PURE__ */ import_react4.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: busy,
      onClick: () => onUpgrade(item)
    },
    t("update")
  ) : item.installedVersion ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "ds-badge ds-badge-ok" }, "\u2713 ", t("installed"), " v", item.installedVersion) : item.npmName || item.owner && item.repo ? /* @__PURE__ */ import_react4.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: busy,
      onClick: () => onInstall(item)
    },
    t("install")
  ) : /* @__PURE__ */ import_react4.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: handleCopy
    },
    copied ? t("copied") : t("githubManualOnly")
  ))));
}

// src/client/components/PluginDetailModal.tsx
var import_react6 = __toESM(require("react"), 1);

// src/client/components/SimpleMarkdown.tsx
var import_react5 = __toESM(require("react"), 1);
function renderInline(text) {
  const cleaned = text.replace(/<[^>]+>/g, "");
  const tokens = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let key = 0;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    if (m.index > last) {
      tokens.push(cleaned.slice(last, m.index));
    }
    const full = m[0];
    if (full.startsWith("**") && full.endsWith("**")) {
      tokens.push(/* @__PURE__ */ import_react5.default.createElement("strong", { key: key++ }, full.slice(2, -2)));
    } else if (full.startsWith("`") && full.endsWith("`")) {
      tokens.push(
        /* @__PURE__ */ import_react5.default.createElement(
          "code",
          {
            key: key++,
            className: "ds-mono",
            style: {
              padding: "1px 5px",
              borderRadius: 4,
              background: "var(--ds-surface-2)",
              border: "1px solid var(--ds-border)",
              fontSize: "0.9em"
            }
          },
          full.slice(1, -1)
        )
      );
    } else if (m[2] && m[3]) {
      tokens.push(
        /* @__PURE__ */ import_react5.default.createElement(
          "a",
          {
            key: key++,
            href: m[3],
            target: "_blank",
            rel: "noopener noreferrer",
            style: { color: "var(--ds-accent)", textDecoration: "underline" }
          },
          m[2]
        )
      );
    }
    last = m.index + full.length;
  }
  if (last < cleaned.length) {
    tokens.push(cleaned.slice(last));
  }
  return tokens;
}
function SimpleMarkdown({ content }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    if (/^<\/?(?:p|div|img|a|br|picture|source|hr|table|tr|td|th|details|summary)\b[^>]*>$/i.test(trimmed)) {
      i++;
      continue;
    }
    if (trimmed.startsWith("```")) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        /* @__PURE__ */ import_react5.default.createElement(
          "pre",
          {
            key: key++,
            className: "ds-mono",
            style: {
              margin: "8px 0",
              padding: "10px 12px",
              borderRadius: 6,
              background: "var(--ds-bg)",
              border: "1px solid var(--ds-border)",
              overflowX: "auto",
              fontSize: 12,
              lineHeight: 1.5
            }
          },
          /* @__PURE__ */ import_react5.default.createElement("code", null, codeLines.join("\n"))
        )
      );
      continue;
    }
    const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1].length;
      const size = level === 1 ? 16 : level === 2 ? 15 : 14;
      blocks.push(
        /* @__PURE__ */ import_react5.default.createElement(
          "div",
          {
            key: key++,
            style: {
              fontWeight: 700,
              fontSize: size,
              color: "var(--ds-fg)",
              margin: "12px 0 6px"
            }
          },
          renderInline(hMatch[2])
        )
      );
      i++;
      continue;
    }
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(
          /* @__PURE__ */ import_react5.default.createElement("li", { key: i, style: { marginBottom: 4 } }, renderInline(lines[i].trim().replace(/^[-*+]\s+/, "")))
        );
        i++;
      }
      blocks.push(
        /* @__PURE__ */ import_react5.default.createElement("ul", { key: key++, style: { margin: "6px 0 10px", paddingLeft: 20 } }, items)
      );
      continue;
    }
    const paraLines = [trimmed];
    i++;
    while (i < lines.length && lines[i].trim() !== "" && !lines[i].trim().startsWith("#") && !lines[i].trim().startsWith("```") && !/^[-*+]\s+/.test(lines[i].trim()) && !/^<\/?(?:p|div|img|br)\b/i.test(lines[i].trim())) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const text = paraLines.join(" ").replace(/<[^>]+>/g, "").trim();
    if (text) {
      blocks.push(
        /* @__PURE__ */ import_react5.default.createElement("p", { key: key++, style: { margin: "0 0 10px" } }, renderInline(text))
      );
    }
  }
  return /* @__PURE__ */ import_react5.default.createElement("div", { className: "ds-md-rendered" }, blocks);
}

// src/client/components/PluginDetailModal.tsx
function PluginDetailModal({
  detail,
  loading,
  error,
  lang,
  t,
  busy,
  onClose,
  onInstall,
  onUpgrade
}) {
  const [copiedKey, setCopiedKey] = import_react6.default.useState(null);
  const [readmeTab, setReadmeTab] = import_react6.default.useState(
    lang === "zh" ? "zh-CN" : lang === "ja" ? "ja" : "en"
  );
  import_react6.default.useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const copyText = (key, text) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  };
  const tldr = detail ? lang === "zh" ? detail.tldrZh ?? detail.tldrEn : lang === "ja" ? detail.tldrJa ?? detail.tldrEn : detail.tldrEn : null;
  const availableReadmes = [];
  if (detail?.readmes["zh-CN"]) availableReadmes.push({ id: "zh-CN", label: "README (\u4E2D\u6587)", content: detail.readmes["zh-CN"] });
  if (detail?.readmes.en) availableReadmes.push({ id: "en", label: "README (EN)", content: detail.readmes.en });
  if (detail?.readmes.ja) availableReadmes.push({ id: "ja", label: "README (\u65E5\u672C\u8A9E)", content: detail.readmes.ja });
  const activeReadme = availableReadmes.find((r) => r.id === readmeTab) ?? availableReadmes[0] ?? null;
  const installTarget = detail ? detail.npmName ?? (detail.owner && detail.repo ? detail.slug : null) : null;
  return /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-modal-backdrop", onClick: onClose }, /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-modal", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ import_react6.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" } }, /* @__PURE__ */ import_react6.default.createElement("div", { style: { minWidth: 0, flex: 1 } }, detail ? /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, /* @__PURE__ */ import_react6.default.createElement("h2", { style: { margin: 0, fontSize: 20, fontWeight: 700 } }, detail.owner && /* @__PURE__ */ import_react6.default.createElement("span", { style: { color: "var(--ds-muted)", fontWeight: 500 } }, detail.owner, "/"), detail.displayName, detail.latestVersion && /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge ds-badge-accent ds-mono", style: { marginLeft: 8, verticalAlign: "middle" } }, "v", detail.latestVersion)), tldr && /* @__PURE__ */ import_react6.default.createElement("p", { style: { margin: "6px 0 0", color: "var(--ds-fg-2)", fontSize: 13.5 } }, tldr)) : /* @__PURE__ */ import_react6.default.createElement("h2", { style: { margin: 0, fontSize: 18 } }, t("details"))), /* @__PURE__ */ import_react6.default.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, flexShrink: 0 } }, detail && !loading && (detail.updateAvailable && detail.npmName ? /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: busy,
      onClick: () => onUpgrade(detail.npmName)
    },
    t("update"),
    " \u2192 v",
    detail.latestVersion
  ) : detail.installedVersion ? /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge ds-badge-ok" }, "\u2713 ", t("installed"), " v", detail.installedVersion) : installTarget ? /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: busy,
      onClick: () => onInstall(installTarget)
    },
    t("install")
  ) : null), /* @__PURE__ */ import_react6.default.createElement("button", { type: "button", className: "ds-btn ds-btn-sm", onClick: onClose }, t("close")))), loading && /* @__PURE__ */ import_react6.default.createElement("div", { style: { padding: "24px 0", color: "var(--ds-muted)" } }, t("loading")), error && /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-alert ds-alert-err", style: { marginTop: 12 } }, error), detail && !loading && /* @__PURE__ */ import_react6.default.createElement(import_react6.default.Fragment, null, /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-spec-row" }, /* @__PURE__ */ import_react6.default.createElement("span", null, /* @__PURE__ */ import_react6.default.createElement("strong", null, "\u2605"), " ", /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-mono" }, detail.stars)), detail.weeklyDownloads > 0 && /* @__PURE__ */ import_react6.default.createElement("span", null, "DL/wk: ", /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-mono" }, detail.weeklyDownloads)), /* @__PURE__ */ import_react6.default.createElement("span", null, categoryLabel(detail.category, lang)), detail.npmName && /* @__PURE__ */ import_react6.default.createElement("span", null, "npm: ", /* @__PURE__ */ import_react6.default.createElement("code", { className: "ds-mono" }, detail.npmName)), detail.harnessCompat && /* @__PURE__ */ import_react6.default.createElement("span", null, "DSH: ", /* @__PURE__ */ import_react6.default.createElement("code", { className: "ds-mono" }, detail.harnessCompat)), detail.license && /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-mono" }, detail.license), detail.repoUrl && /* @__PURE__ */ import_react6.default.createElement(
    "a",
    {
      href: detail.repoUrl,
      target: "_blank",
      rel: "noopener noreferrer",
      style: { color: "var(--ds-accent)", textDecoration: "none" }
    },
    "GitHub \u2197"
  )), detail.permissions && /* @__PURE__ */ import_react6.default.createElement(
    "div",
    {
      className: "ds-section-box",
      style: {
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
        padding: "10px 14px",
        marginBottom: 12
      }
    },
    /* @__PURE__ */ import_react6.default.createElement(
      "span",
      {
        className: `ds-badge ${detail.permissions.riskLevel === "high" ? "ds-badge-danger" : detail.permissions.riskLevel === "medium" ? "ds-badge-warn" : "ds-badge-ok"}`
      },
      detail.permissions.riskLevel === "high" ? lang === "zh" ? "\u9AD8\u98CE\u9669 \xB7 \u542B\u6784\u5EFA\u811A\u672C/\u547D\u4EE4\u6267\u884C" : "High \xB7 Build scripts / Commands" : detail.permissions.riskLevel === "medium" ? lang === "zh" ? "\u4E2D\u7B49 \xB7 \u8BFB\u5199\u4E0E\u7F51\u7EDC\u4EA4\u4E92" : "Medium \xB7 Files & Network" : lang === "zh" ? "\u4F4E\u98CE\u9669 \xB7 \u5E38\u89C4\u6269\u5C55" : "Low \xB7 Standard plugin"
    ),
    detail.permissions.hasBuildScripts && /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge ds-badge-danger" }, "\u26A0 ", lang === "zh" ? "\u542B\u6784\u5EFA\u811A\u672C" : "Build scripts"),
    detail.permissions.runsCommands && /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge" }, "\u26A1 ", lang === "zh" ? "\u6267\u884C\u547D\u4EE4" : "Commands"),
    detail.permissions.readsFiles && /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge" }, "\u{1F4C1} ", lang === "zh" ? "\u8BFB\u5199\u6587\u4EF6" : "Files"),
    detail.permissions.networkAccess && /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge" }, "\u{1F310} ", lang === "zh" ? "\u8054\u7F51\u8BBF\u95EE" : "Network"),
    detail.permissions.notes.length > 0 && /* @__PURE__ */ import_react6.default.createElement("span", { style: { fontSize: 12, color: "var(--ds-muted)" } }, detail.permissions.notes[0])
  ), /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-install-panel" }, /* @__PURE__ */ import_react6.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 } }, /* @__PURE__ */ import_react6.default.createElement("strong", { style: { fontSize: 14 } }, t("installCommandTitle")), /* @__PURE__ */ import_react6.default.createElement("div", { style: { display: "flex", gap: 8, alignItems: "center" } }, detail.updateAvailable && detail.npmName ? /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary",
      disabled: busy,
      onClick: () => onUpgrade(detail.npmName)
    },
    t("update"),
    " \u2192 v",
    detail.latestVersion
  ) : detail.installedVersion ? /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-badge ds-badge-ok" }, "\u2713 ", t("installed"), " v", detail.installedVersion) : installTarget ? /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary",
      disabled: busy,
      onClick: () => onInstall(installTarget)
    },
    t("install")
  ) : null)), detail.npmInstallCmd && /* @__PURE__ */ import_react6.default.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-mono", style: { fontSize: 11.5, color: "var(--ds-muted)" } }, t("fromNpm")), /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-cmd-bar" }, /* @__PURE__ */ import_react6.default.createElement("code", { className: "ds-cmd-code" }, "$ ", detail.npmInstallCmd), /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      onClick: () => copyText("npm", detail.npmInstallCmd)
    },
    copiedKey === "npm" ? t("copied") : t("copyCmd")
  ))), detail.githubInstallCmd && /* @__PURE__ */ import_react6.default.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-mono", style: { fontSize: 11.5, color: "var(--ds-muted)" } }, t("fromGithub")), /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-cmd-bar" }, /* @__PURE__ */ import_react6.default.createElement("code", { className: "ds-cmd-code" }, "$ ", detail.githubInstallCmd), /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: () => copyText("gh", detail.githubInstallCmd)
    },
    copiedKey === "gh" ? t("copied") : t("copyCmd")
  )))), activeReadme && /* @__PURE__ */ import_react6.default.createElement("section", { className: "ds-section-box" }, /* @__PURE__ */ import_react6.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ import_react6.default.createElement("span", { className: "ds-section-label ds-mono", style: { margin: 0 } }, t("readmeTitle")), availableReadmes.length > 1 && /* @__PURE__ */ import_react6.default.createElement("div", { style: { display: "flex", gap: 6 } }, availableReadmes.map((r) => /* @__PURE__ */ import_react6.default.createElement(
    "button",
    {
      key: r.id,
      type: "button",
      className: `ds-btn ds-btn-sm ${activeReadme.id === r.id ? "ds-btn-primary" : ""}`,
      onClick: () => setReadmeTab(r.id)
    },
    r.label
  )))), /* @__PURE__ */ import_react6.default.createElement("div", { style: { maxHeight: 380, overflowY: "auto" } }, /* @__PURE__ */ import_react6.default.createElement(SimpleMarkdown, { content: activeReadme.content }))), detail.capabilities.length > 0 && /* @__PURE__ */ import_react6.default.createElement("details", { className: "ds-fold" }, /* @__PURE__ */ import_react6.default.createElement("summary", { className: "ds-mono" }, /* @__PURE__ */ import_react6.default.createElement("span", null, t("capabilitiesTitle")), /* @__PURE__ */ import_react6.default.createElement("span", null, detail.capabilities.length)), /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-fold-body" }, /* @__PURE__ */ import_react6.default.createElement("table", { className: "ds-table" }, /* @__PURE__ */ import_react6.default.createElement("tbody", null, detail.capabilities.map((c) => /* @__PURE__ */ import_react6.default.createElement("tr", { key: c.toolName }, /* @__PURE__ */ import_react6.default.createElement("td", { className: "ds-mono", style: { color: "var(--ds-accent)" } }, c.toolName), /* @__PURE__ */ import_react6.default.createElement("td", null, lang === "zh" ? c.descZh : c.descEn))))))), detail.configSchema.length > 0 && /* @__PURE__ */ import_react6.default.createElement("details", { className: "ds-fold" }, /* @__PURE__ */ import_react6.default.createElement("summary", { className: "ds-mono" }, /* @__PURE__ */ import_react6.default.createElement("span", null, t("configSchemaTitle")), /* @__PURE__ */ import_react6.default.createElement("span", null, detail.configSchema.length)), /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-fold-body" }, /* @__PURE__ */ import_react6.default.createElement("table", { className: "ds-table" }, /* @__PURE__ */ import_react6.default.createElement("thead", null, /* @__PURE__ */ import_react6.default.createElement("tr", null, /* @__PURE__ */ import_react6.default.createElement("th", null, "Key"), /* @__PURE__ */ import_react6.default.createElement("th", null, "Required"), /* @__PURE__ */ import_react6.default.createElement("th", null, "Default"), /* @__PURE__ */ import_react6.default.createElement("th", null, "Description"))), /* @__PURE__ */ import_react6.default.createElement("tbody", null, detail.configSchema.map((c) => /* @__PURE__ */ import_react6.default.createElement("tr", { key: c.key }, /* @__PURE__ */ import_react6.default.createElement("td", { className: "ds-mono" }, c.key), /* @__PURE__ */ import_react6.default.createElement("td", null, c.required ? "Yes" : "No"), /* @__PURE__ */ import_react6.default.createElement("td", { className: "ds-mono" }, c.defaultValue ?? "\u2014"), /* @__PURE__ */ import_react6.default.createElement("td", null, c.description || "\u2014"))))))), detail.versions.length > 0 && /* @__PURE__ */ import_react6.default.createElement("details", { className: "ds-fold" }, /* @__PURE__ */ import_react6.default.createElement("summary", { className: "ds-mono" }, /* @__PURE__ */ import_react6.default.createElement("span", null, t("versionsTitle")), /* @__PURE__ */ import_react6.default.createElement("span", null, detail.versions.length)), /* @__PURE__ */ import_react6.default.createElement("div", { className: "ds-fold-body" }, /* @__PURE__ */ import_react6.default.createElement("table", { className: "ds-table" }, /* @__PURE__ */ import_react6.default.createElement("thead", null, /* @__PURE__ */ import_react6.default.createElement("tr", null, /* @__PURE__ */ import_react6.default.createElement("th", null, "Version"), /* @__PURE__ */ import_react6.default.createElement("th", null, "DSH Compat"), /* @__PURE__ */ import_react6.default.createElement("th", null, "Runtime"), /* @__PURE__ */ import_react6.default.createElement("th", null, "Published"))), /* @__PURE__ */ import_react6.default.createElement("tbody", null, detail.versions.map((v) => /* @__PURE__ */ import_react6.default.createElement("tr", { key: v.version }, /* @__PURE__ */ import_react6.default.createElement("td", { className: "ds-mono" }, "v", v.version), /* @__PURE__ */ import_react6.default.createElement("td", { className: "ds-mono" }, v.harnessCompat ?? "\u2014"), /* @__PURE__ */ import_react6.default.createElement("td", null, v.runtime), /* @__PURE__ */ import_react6.default.createElement("td", { className: "ds-mono" }, v.publishedAt ? new Date(v.publishedAt * 1e3).toISOString().slice(0, 10) : "\u2014"))))))))));
}

// src/client/components/SettingsTab.tsx
var import_react7 = __toESM(require("react"), 1);
function SettingsTab({
  config,
  health,
  selfUpdate,
  checkingUpdate,
  busy,
  lang,
  t,
  onCheckSelfUpdate,
  onApplySelfUpdate,
  onConfigSaved
}) {
  const [registryUrl, setRegistryUrl] = import_react7.default.useState(config?.registryUrl ?? "");
  const [region, setRegion] = import_react7.default.useState(config?.region ?? "global");
  const [extraCatalogs, setExtraCatalogs] = import_react7.default.useState(
    config?.extraCatalogs ?? []
  );
  const [newLabel, setNewLabel] = import_react7.default.useState("");
  const [newUrl, setNewUrl] = import_react7.default.useState("");
  const [saving, setSaving] = import_react7.default.useState(false);
  const [statusMsg, setStatusMsg] = import_react7.default.useState(null);
  const [errMsg, setErrMsg] = import_react7.default.useState(null);
  import_react7.default.useEffect(() => {
    if (!config) return;
    setRegistryUrl(config.registryUrl);
    setRegion(config.region);
    setExtraCatalogs(config.extraCatalogs);
  }, [config]);
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      const saved = await storeApi.saveConfig({
        registryUrl: registryUrl.trim(),
        region,
        extraCatalogs
      });
      onConfigSaved(saved);
      setStatusMsg(t("saved"));
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };
  const handleAddCatalog = () => {
    const label = newLabel.trim();
    const url = newUrl.trim();
    if (!label || !url) return;
    const id = `extra-${Date.now()}`;
    setExtraCatalogs((prev) => [...prev, { id, label, url, enabled: true }]);
    setNewLabel("");
    setNewUrl("");
  };
  return /* @__PURE__ */ import_react7.default.createElement("div", { style: { maxWidth: 680 } }, errMsg && /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-alert ds-alert-err" }, errMsg), statusMsg && /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-alert", style: { borderColor: "var(--ds-ok)", color: "var(--ds-ok)" } }, statusMsg), /* @__PURE__ */ import_react7.default.createElement("form", { className: "ds-section-box", onSubmit: (e) => void handleSave(e) }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-form-group" }, /* @__PURE__ */ import_react7.default.createElement("label", { className: "ds-form-label", htmlFor: "ds-reg-url" }, t("registryUrlLabel")), /* @__PURE__ */ import_react7.default.createElement(
    "input",
    {
      id: "ds-reg-url",
      className: "ds-input ds-mono",
      style: { width: "100%" },
      value: registryUrl,
      onChange: (e) => setRegistryUrl(e.target.value),
      placeholder: "http://127.0.0.1:8787"
    }
  ), /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-form-hint" }, t("registryUrlHint"))), /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-form-group" }, /* @__PURE__ */ import_react7.default.createElement("label", { className: "ds-form-label", htmlFor: "ds-region" }, t("regionLabel")), /* @__PURE__ */ import_react7.default.createElement(
    "select",
    {
      id: "ds-region",
      className: "ds-select",
      value: region,
      onChange: (e) => setRegion(e.target.value === "china" ? "china" : "global")
    },
    /* @__PURE__ */ import_react7.default.createElement("option", { value: "global" }, t("regionGlobal")),
    /* @__PURE__ */ import_react7.default.createElement("option", { value: "china" }, t("regionChina"))
  )), /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-form-group" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-form-label" }, t("extraCatalogsTitle")), extraCatalogs.length > 0 && /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-list", style: { marginBottom: 10 } }, extraCatalogs.map((cat) => /* @__PURE__ */ import_react7.default.createElement("div", { key: cat.id, className: "ds-list-row", style: { padding: "8px 10px" } }, /* @__PURE__ */ import_react7.default.createElement("div", { style: { minWidth: 0, flex: 1 } }, /* @__PURE__ */ import_react7.default.createElement("div", { style: { fontWeight: 600, fontSize: 12.5 } }, cat.label), /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-card-slug ds-mono" }, cat.url)), /* @__PURE__ */ import_react7.default.createElement("div", { style: { display: "flex", gap: 6 } }, /* @__PURE__ */ import_react7.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: () => setExtraCatalogs(
        (prev) => prev.map((c) => c.id === cat.id ? { ...c, enabled: !c.enabled } : c)
      )
    },
    cat.enabled ? "ON" : "OFF"
  ), /* @__PURE__ */ import_react7.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-danger ds-btn-sm",
      onClick: () => setExtraCatalogs((prev) => prev.filter((c) => c.id !== cat.id))
    },
    "\xD7"
  ))))), /* @__PURE__ */ import_react7.default.createElement("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" } }, /* @__PURE__ */ import_react7.default.createElement(
    "input",
    {
      className: "ds-input",
      style: { width: 170 },
      value: newLabel,
      onChange: (e) => setNewLabel(e.target.value),
      placeholder: t("catalogLabelPlaceholder")
    }
  ), /* @__PURE__ */ import_react7.default.createElement(
    "input",
    {
      className: "ds-input ds-mono",
      style: { flex: 1, minWidth: 200 },
      value: newUrl,
      onChange: (e) => setNewUrl(e.target.value),
      placeholder: t("catalogUrlPlaceholder")
    }
  ), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "ds-btn", onClick: handleAddCatalog }, t("addCatalog")))), /* @__PURE__ */ import_react7.default.createElement("button", { type: "submit", className: "ds-btn ds-btn-primary", disabled: saving }, saving ? t("loading") : t("saveSettings"))), health && /* @__PURE__ */ import_react7.default.createElement("section", { className: "ds-section-box" }, /* @__PURE__ */ import_react7.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "ds-section-label ds-mono", style: { margin: 0 } }, t("diagnosticsTitle")), /* @__PURE__ */ import_react7.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: () => {
        const blob = new Blob([JSON.stringify({ health, config, exportedAt: (/* @__PURE__ */ new Date()).toISOString() }, null, 2)], {
          type: "application/json"
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `dsh-store-diagnostics-${health.profileName}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
    },
    t("exportDiagBtn")
  )), /* @__PURE__ */ import_react7.default.createElement("table", { className: "ds-table" }, /* @__PURE__ */ import_react7.default.createElement("tbody", null, /* @__PURE__ */ import_react7.default.createElement("tr", null, /* @__PURE__ */ import_react7.default.createElement("td", null, t("profileLabel")), /* @__PURE__ */ import_react7.default.createElement("td", { className: "ds-mono" }, health.profileName, " (", health.profileDir, ")")), /* @__PURE__ */ import_react7.default.createElement("tr", null, /* @__PURE__ */ import_react7.default.createElement("td", null, t("installerModeLabel")), /* @__PURE__ */ import_react7.default.createElement("td", { className: "ds-mono" }, health.installerMode)), /* @__PURE__ */ import_react7.default.createElement("tr", null, /* @__PURE__ */ import_react7.default.createElement("td", null, "AI Model"), /* @__PURE__ */ import_react7.default.createElement("td", { className: "ds-mono" }, health.aiModelLabel ?? "local-fallback")), /* @__PURE__ */ import_react7.default.createElement("tr", null, /* @__PURE__ */ import_react7.default.createElement("td", null, "Restart Helper"), /* @__PURE__ */ import_react7.default.createElement("td", { className: "ds-mono" }, health.restartAvailable ? "available" : health.restartBlockedReason ?? "disabled")), /* @__PURE__ */ import_react7.default.createElement("tr", null, /* @__PURE__ */ import_react7.default.createElement("td", null, "Plugin Version"), /* @__PURE__ */ import_react7.default.createElement("td", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "ds-mono" }, health.pluginName, "@", health.pluginVersion), /* @__PURE__ */ import_react7.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      disabled: checkingUpdate,
      onClick: onCheckSelfUpdate
    },
    checkingUpdate ? lang === "zh" ? "\u68C0\u67E5\u4E2D..." : "Checking..." : lang === "zh" ? "\u68C0\u67E5\u66F4\u65B0" : "Check Updates"
  ), selfUpdate?.updateAvailable && selfUpdate.latestVersion ? /* @__PURE__ */ import_react7.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: busy,
      onClick: onApplySelfUpdate
    },
    lang === "zh" ? `\u66F4\u65B0\u5230 v${selfUpdate.latestVersion}` : `Update to v${selfUpdate.latestVersion}`
  ) : selfUpdate && !selfUpdate.error && selfUpdate.latestVersion ? /* @__PURE__ */ import_react7.default.createElement("span", { className: "ds-badge ds-badge-ok" }, "\u2713 ", lang === "zh" ? "\u5DF2\u662F\u6700\u65B0" : "Up to date") : null)), /* @__PURE__ */ import_react7.default.createElement("tr", null, /* @__PURE__ */ import_react7.default.createElement("td", null, "Registry"), /* @__PURE__ */ import_react7.default.createElement("td", { className: "ds-mono" }, health.registryUrl))))));
}

// src/client/components/TaskProgressModal.tsx
var import_react8 = __toESM(require("react"), 1);
function getTaskTitle(kind, status, lang) {
  const isZh = lang === "zh";
  const isJa = lang === "ja";
  const actionMap = {
    install: {
      running: ["\u6B63\u5728\u5B89\u88C5\u63D2\u4EF6", "Installing Plugin", "\u30D7\u30E9\u30B0\u30A4\u30F3\u3092\u30A4\u30F3\u30B9\u30C8\u30FC\u30EB\u4E2D"],
      done: ["\u63D2\u4EF6\u5B89\u88C5\u5B8C\u6210", "Plugin Installed", "\u30A4\u30F3\u30B9\u30C8\u30FC\u30EB\u5B8C\u4E86"],
      fail: ["\u63D2\u4EF6\u5B89\u88C5\u5931\u8D25", "Installation Failed", "\u30A4\u30F3\u30B9\u30C8\u30FC\u30EB\u5931\u6557"]
    },
    upgrade: {
      running: ["\u6B63\u5728\u66F4\u65B0\u63D2\u4EF6", "Updating Plugin", "\u30D7\u30E9\u30B0\u30A4\u30F3\u3092\u66F4\u65B0\u4E2D"],
      done: ["\u63D2\u4EF6\u66F4\u65B0\u5B8C\u6210", "Plugin Updated", "\u30A2\u30C3\u30D7\u30C7\u30FC\u30C8\u5B8C\u4E86"],
      fail: ["\u63D2\u4EF6\u66F4\u65B0\u5931\u8D25", "Update Failed", "\u30A2\u30C3\u30D7\u30C7\u30FC\u30C8\u5931\u6557"]
    },
    "upgrade-all": {
      running: ["\u6B63\u5728\u6279\u91CF\u66F4\u65B0\u63D2\u4EF6", "Updating Plugins", "\u30D7\u30E9\u30B0\u30A4\u30F3\u3092\u4E00\u62EC\u66F4\u65B0\u4E2D"],
      done: ["\u6279\u91CF\u66F4\u65B0\u5B8C\u6210", "All Plugins Updated", "\u4E00\u62EC\u30A2\u30C3\u30D7\u30C7\u30FC\u30C8\u5B8C\u4E86"],
      fail: ["\u6279\u91CF\u66F4\u65B0\u5931\u8D25", "Batch Update Failed", "\u4E00\u62EC\u30A2\u30C3\u30D7\u30C7\u30FC\u30C8\u5931\u6557"]
    },
    uninstall: {
      running: ["\u6B63\u5728\u5378\u8F7D\u63D2\u4EF6", "Uninstalling Plugin", "\u30D7\u30E9\u30B0\u30A4\u30F3\u3092\u524A\u9664\u4E2D"],
      done: ["\u63D2\u4EF6\u5DF2\u5378\u8F7D", "Plugin Removed", "\u524A\u9664\u5B8C\u4E86"],
      fail: ["\u63D2\u4EF6\u5378\u8F7D\u5931\u8D25", "Uninstall Failed", "\u524A\u9664\u5931\u6557"]
    }
  };
  const idx = isZh ? 0 : isJa ? 2 : 1;
  if (status === "cancelled") {
    return isZh ? "\u4EFB\u52A1\u5DF2\u53D6\u6D88" : isJa ? "\u30AD\u30E3\u30F3\u30BB\u30EB\u3055\u308C\u307E\u3057\u305F" : "Task Cancelled";
  }
  const entry = kind ? actionMap[kind] : actionMap.install;
  if (status === "running") return entry.running[idx];
  if (status === "succeeded") return entry.done[idx];
  return entry.fail[idx];
}
function TaskProgressModal({
  task,
  lang,
  t,
  restartAvailable,
  restarting,
  onCancel,
  onRestartHost,
  onClose
}) {
  const isZh = lang === "zh";
  const isRunning = task.status === "running";
  const isSucceeded = task.status === "succeeded";
  const isFailed = task.status === "failed";
  const isCancelled = task.status === "cancelled";
  const [confirmRestart, setConfirmRestart] = import_react8.default.useState(false);
  const logBoxRef = import_react8.default.useRef(null);
  import_react8.default.useEffect(() => {
    const el = logBoxRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [task.logs.length]);
  import_react8.default.useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !isRunning) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isRunning, onClose]);
  const title = getTaskTitle(task.kind, task.status, lang);
  return /* @__PURE__ */ import_react8.default.createElement(
    "div",
    {
      className: "ds-modal-backdrop",
      onClick: () => {
        if (!isRunning) onClose();
      }
    },
    /* @__PURE__ */ import_react8.default.createElement(
      "div",
      {
        className: "ds-modal",
        style: { maxWidth: 560 },
        onClick: (e) => e.stopPropagation()
      },
      /* @__PURE__ */ import_react8.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 } }, /* @__PURE__ */ import_react8.default.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, minWidth: 0 } }, isRunning && /* @__PURE__ */ import_react8.default.createElement("span", { className: "ds-spinner", "aria-hidden": "true" }), /* @__PURE__ */ import_react8.default.createElement("h2", { style: { margin: 0, fontSize: 17, fontWeight: 700 } }, title), /* @__PURE__ */ import_react8.default.createElement(
        "span",
        {
          className: `ds-badge ${isSucceeded ? "ds-badge-ok" : isRunning ? "ds-badge-accent" : isFailed ? "ds-badge-danger" : ""}`
        },
        isRunning ? task.phase : isSucceeded ? t("taskDone") : isCancelled ? t("taskCancelled") : t("taskFailed")
      )), !isRunning && /* @__PURE__ */ import_react8.default.createElement("button", { type: "button", className: "ds-btn ds-btn-sm", onClick: onClose }, t("close"))),
      task.target && /* @__PURE__ */ import_react8.default.createElement("div", { className: "ds-mono", style: { fontSize: 12, color: "var(--ds-muted)", marginTop: 6, wordBreak: "break-all" } }, task.target),
      isRunning && /* @__PURE__ */ import_react8.default.createElement("div", { className: "ds-progress-track", "aria-hidden": "true" }, /* @__PURE__ */ import_react8.default.createElement("div", { className: "ds-progress-bar" })),
      isSucceeded && task.application !== "restart-required" && /* @__PURE__ */ import_react8.default.createElement(
        "div",
        {
          className: "ds-alert",
          style: {
            marginTop: 14,
            marginBottom: 0,
            borderColor: "rgba(16, 185, 129, 0.4)",
            color: "var(--ds-ok)"
          }
        },
        "\u2713 ",
        isZh ? "\u64CD\u4F5C\u5DF2\u6210\u529F\u5E94\u7528\uFF0C\u63D2\u4EF6\u72B6\u6001\u5DF2\u5237\u65B0\u3002" : "Completed and applied successfully."
      ),
      task.application === "restart-required" && /* @__PURE__ */ import_react8.default.createElement("div", { className: "ds-alert ds-alert-warn", style: { marginTop: 14, marginBottom: 0 } }, /* @__PURE__ */ import_react8.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" } }, /* @__PURE__ */ import_react8.default.createElement("span", null, task.restartReason ?? t("restartRequired")), restartAvailable && /* @__PURE__ */ import_react8.default.createElement("div", { style: { display: "flex", gap: 6 } }, confirmRestart ? /* @__PURE__ */ import_react8.default.createElement(import_react8.default.Fragment, null, /* @__PURE__ */ import_react8.default.createElement(
        "button",
        {
          type: "button",
          className: "ds-btn ds-btn-primary ds-btn-sm",
          disabled: restarting,
          onClick: () => {
            setConfirmRestart(false);
            onRestartHost();
          }
        },
        t("confirmRestart")
      ), /* @__PURE__ */ import_react8.default.createElement(
        "button",
        {
          type: "button",
          className: "ds-btn ds-btn-sm",
          onClick: () => setConfirmRestart(false)
        },
        t("cancel")
      )) : /* @__PURE__ */ import_react8.default.createElement(
        "button",
        {
          type: "button",
          className: "ds-btn ds-btn-primary ds-btn-sm",
          disabled: restarting,
          onClick: () => setConfirmRestart(true)
        },
        t("restartNow")
      )))),
      task.error && /* @__PURE__ */ import_react8.default.createElement("div", { className: "ds-alert ds-alert-err", style: { marginTop: 14, marginBottom: 0, wordBreak: "break-word" } }, task.error),
      /* @__PURE__ */ import_react8.default.createElement("div", { style: { marginTop: 14 } }, /* @__PURE__ */ import_react8.default.createElement("div", { className: "ds-section-label", style: { marginBottom: 6 } }, isZh ? "\u6267\u884C\u65E5\u5FD7" : "Output Log"), /* @__PURE__ */ import_react8.default.createElement("div", { ref: logBoxRef, className: "ds-task-logs", style: { marginTop: 0, maxHeight: 220, minHeight: 72 } }, task.logs.length > 0 ? task.logs.join("\n") : isRunning ? isZh ? "\u6B63\u5728\u51C6\u5907\u6267\u884C..." : "Preparing..." : isZh ? "\u6682\u65E0\u65E5\u5FD7\u8F93\u51FA\u3002" : "No log output.")),
      /* @__PURE__ */ import_react8.default.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 } }, isRunning ? /* @__PURE__ */ import_react8.default.createElement(import_react8.default.Fragment, null, /* @__PURE__ */ import_react8.default.createElement("button", { type: "button", className: "ds-btn ds-btn-sm", onClick: onClose }, isZh ? "\u540E\u53F0\u8FD0\u884C" : "Run in Background"), /* @__PURE__ */ import_react8.default.createElement("button", { type: "button", className: "ds-btn ds-btn-danger ds-btn-sm", onClick: onCancel }, t("cancel"))) : /* @__PURE__ */ import_react8.default.createElement("button", { type: "button", className: "ds-btn ds-btn-primary", onClick: onClose }, isZh ? "\u5B8C\u6210" : "Done"))
    )
  );
}

// src/client/components/ThemesTab.tsx
var import_react9 = __toESM(require("react"), 1);
function ThemesTab({
  lang,
  t,
  busy,
  themePreference,
  activeThemeId,
  registeredThemes = [],
  onSelectTheme,
  communityThemes,
  loadingCommunity,
  onOpenDetail,
  onInstall,
  onUpgrade,
  onToggleFavorite
}) {
  const isZh = lang === "zh";
  const liveOptions = [
    { id: "system", label: isZh ? "\u8DDF\u968F\u7CFB\u7EDF (System)" : "System", scheme: "auto" },
    ...registeredThemes.map((th) => ({
      id: th.id,
      label: th.id === "light" ? isZh ? "\u6D45\u8272\u9ED8\u8BA4 (Light)" : "Light" : th.id === "dark" ? isZh ? "\u6DF1\u8272\u9ED8\u8BA4 (Dark)" : "Dark" : th.id,
      scheme: th.colorScheme
    }))
  ];
  return /* @__PURE__ */ import_react9.default.createElement("div", null, /* @__PURE__ */ import_react9.default.createElement("section", { className: "ds-section-box", style: { marginBottom: 20 } }, /* @__PURE__ */ import_react9.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" } }, /* @__PURE__ */ import_react9.default.createElement("div", null, /* @__PURE__ */ import_react9.default.createElement("div", { className: "ds-section-label", style: { margin: 0 } }, isZh ? "\u5DF2\u8F7D\u5165\u4E3B\u9898 \xB7 \u514D\u91CD\u542F\u4E00\u952E\u5207\u6362" : "Loaded Themes \xB7 Instant Live Switch"), /* @__PURE__ */ import_react9.default.createElement("div", { style: { fontSize: 12, color: "var(--ds-muted)", marginTop: 3 } }, isZh ? "\u4E3B\u9898\u4E4B\u95F4\u81EA\u52A8\u4E92\u65A5\uFF0C\u5207\u6362\u540E\u7ACB\u5373\u751F\u6548\u5E76\u5728\u91CD\u542F\u540E\u4FDD\u7559\u3002" : "Mutually exclusive live switching \u2014 applies immediately with no restart.")), activeThemeId && /* @__PURE__ */ import_react9.default.createElement("span", { className: "ds-badge ds-badge-accent ds-mono" }, isZh ? `\u5F53\u524D: ${themePreference ?? activeThemeId}` : `Active: ${themePreference ?? activeThemeId}`)), /* @__PURE__ */ import_react9.default.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: 10 } }, liveOptions.map((opt) => {
    const isActive = themePreference === opt.id || themePreference !== "system" && activeThemeId === opt.id;
    return /* @__PURE__ */ import_react9.default.createElement(
      "button",
      {
        key: opt.id,
        type: "button",
        className: `ds-card`,
        style: {
          textAlign: "left",
          cursor: onSelectTheme ? "pointer" : "default",
          padding: "12px 14px",
          borderColor: isActive ? "var(--ds-accent)" : void 0,
          background: isActive ? "var(--ds-accent-soft)" : void 0
        },
        disabled: !onSelectTheme,
        onClick: () => onSelectTheme?.(opt.id)
      },
      /* @__PURE__ */ import_react9.default.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 } }, /* @__PURE__ */ import_react9.default.createElement("strong", { style: { fontSize: 13 } }, opt.label), isActive && /* @__PURE__ */ import_react9.default.createElement("span", { className: "ds-badge ds-badge-ok" }, "\u2713")),
      /* @__PURE__ */ import_react9.default.createElement("div", { className: "ds-mono", style: { fontSize: 11, color: "var(--ds-muted)", marginTop: 4 } }, opt.scheme)
    );
  }))), /* @__PURE__ */ import_react9.default.createElement("div", { className: "ds-section-label", style: { marginBottom: 10 } }, isZh ? `\u793E\u533A\u4E3B\u9898\u5546\u5E97 (${communityThemes.length})` : `Community Theme Store (${communityThemes.length})`), loadingCommunity ? /* @__PURE__ */ import_react9.default.createElement("div", { style: { padding: "24px 0", color: "var(--ds-muted)" } }, t("loading")) : communityThemes.length === 0 ? /* @__PURE__ */ import_react9.default.createElement("div", { className: "ds-alert" }, isZh ? "\u6682\u65E0\u793E\u533A\u4E3B\u9898\u63D2\u4EF6\u3002" : "No community theme plugins found.") : /* @__PURE__ */ import_react9.default.createElement("div", { className: "ds-grid" }, communityThemes.map((item) => /* @__PURE__ */ import_react9.default.createElement(
    PluginCard,
    {
      key: item.id,
      item,
      lang,
      t,
      busy,
      onOpenDetail,
      onInstall,
      onUpgrade,
      onToggleFavorite
    }
  ))));
}

// src/client/components/StoreApp.tsx
function makePendingTask(kind, target) {
  return {
    id: null,
    kind,
    target,
    status: "running",
    phase: "starting",
    startedAt: Date.now(),
    finishedAt: null,
    exitCode: null,
    application: null,
    restartReason: null,
    error: null,
    logs: []
  };
}
function makeFailedTask(kind, target, error) {
  return {
    id: null,
    kind,
    target,
    status: "failed",
    phase: "failed",
    startedAt: Date.now(),
    finishedAt: Date.now(),
    exitCode: 1,
    application: null,
    restartReason: null,
    error,
    logs: [error]
  };
}
function StoreApp({
  lang,
  colorScheme,
  openPackage,
  themePreference,
  activeThemeId,
  registeredThemes,
  onSelectTheme
}) {
  const dict = lang === "zh" ? zh : lang === "ja" ? ja : en;
  const t = import_react10.default.useCallback((key) => dict[key] ?? en[key] ?? key, [dict]);
  const [tab, setTab] = import_react10.default.useState("discover");
  const [q, setQ] = import_react10.default.useState("");
  const [aiSearchMode, setAiSearchMode] = import_react10.default.useState(false);
  const [aiLoading, setAiLoading] = import_react10.default.useState(false);
  const [aiResult, setAiResult] = import_react10.default.useState(null);
  const [aiBannerLabel, setAiBannerLabel] = import_react10.default.useState("");
  const [category, setCategory] = import_react10.default.useState("");
  const [favoritesOnly, setFavoritesOnly] = import_react10.default.useState(false);
  const [sort, setSort] = import_react10.default.useState("popular");
  const [page, setPage] = import_react10.default.useState(1);
  const [catalog, setCatalog] = import_react10.default.useState(null);
  const [themeCatalog, setThemeCatalog] = import_react10.default.useState([]);
  const [loadingThemes, setLoadingThemes] = import_react10.default.useState(false);
  const [loadingCatalog, setLoadingCatalog] = import_react10.default.useState(true);
  const [catalogError, setCatalogError] = import_react10.default.useState(null);
  const [installed, setInstalled] = import_react10.default.useState([]);
  const [updatableCount, setUpdatableCount] = import_react10.default.useState(0);
  const [health, setHealth] = import_react10.default.useState(null);
  const [config, setConfig] = import_react10.default.useState(null);
  const [task, setTask] = import_react10.default.useState(null);
  const [taskModalOpen, setTaskModalOpen] = import_react10.default.useState(false);
  const [restartingHost, setRestartingHost] = import_react10.default.useState(false);
  const [selfUpdate, setSelfUpdate] = import_react10.default.useState(null);
  const [checkingUpdate, setCheckingUpdate] = import_react10.default.useState(false);
  const [updateDismissed, setUpdateDismissed] = import_react10.default.useState(false);
  const [detailSlug, setDetailSlug] = import_react10.default.useState(null);
  const [detail, setDetail] = import_react10.default.useState(null);
  const [detailLoading, setDetailLoading] = import_react10.default.useState(false);
  const [detailError, setDetailError] = import_react10.default.useState(null);
  const [installCandidate, setInstallCandidate] = import_react10.default.useState(null);
  const rootRef = import_react10.default.useRef(null);
  const scrollStoreToTop = import_react10.default.useCallback((smooth = false) => {
    let el = rootRef.current?.parentElement ?? null;
    while (el && el !== document.documentElement) {
      const ovY = window.getComputedStyle(el).overflowY;
      if ((ovY === "auto" || ovY === "scroll" || ovY === "overlay") && el.scrollHeight > el.clientHeight + 2) {
        el.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
        return;
      }
      el = el.parentElement;
    }
    const sp = document.querySelector("[data-dsh-store-scrollport]");
    if (sp) sp.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
  }, []);
  const loadCatalog = import_react10.default.useCallback(
    async (refresh = false) => {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const res = await storeApi.getCatalog({
          q: q.trim() || void 0,
          category: category || void 0,
          favoritesOnly,
          sort,
          page,
          limit: 60,
          refresh
        });
        setCatalog(res);
      } catch (err) {
        setCatalogError(err instanceof Error ? err.message : "Failed to load catalog");
      } finally {
        setLoadingCatalog(false);
      }
    },
    [q, category, favoritesOnly, sort, page]
  );
  import_react10.default.useEffect(() => {
    setPage(1);
  }, [q, category, favoritesOnly, sort]);
  const loadThemes = import_react10.default.useCallback(async () => {
    setLoadingThemes(true);
    try {
      const res = await storeApi.getCatalog({ category: "theme", limit: 60, sort: "popular" });
      setThemeCatalog(res.items);
    } catch {
      setThemeCatalog([]);
    } finally {
      setLoadingThemes(false);
    }
  }, []);
  const loadSideData = import_react10.default.useCallback(async () => {
    try {
      const [instRes, healthRes, cfgRes, taskRes] = await Promise.all([
        storeApi.getInstalled(),
        storeApi.getHealth(),
        storeApi.getConfig(),
        storeApi.getTask()
      ]);
      setInstalled(instRes.items);
      setUpdatableCount(instRes.updatableCount);
      setHealth(healthRes);
      setConfig(cfgRes);
      if (taskRes.status === "running") {
        setTask(taskRes);
        setTaskModalOpen(true);
      }
    } catch {
    }
  }, []);
  import_react10.default.useEffect(() => {
    if (aiSearchMode) return;
    const timer = setTimeout(() => {
      void loadCatalog(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [loadCatalog, aiSearchMode]);
  import_react10.default.useEffect(() => {
    if (tab !== "themes") return;
    void loadThemes();
  }, [tab, loadThemes]);
  const handleCheckSelfUpdate = import_react10.default.useCallback(async (force = false) => {
    setCheckingUpdate(true);
    try {
      const status = await storeApi.checkSelfUpdate(force);
      setSelfUpdate(status);
      if (force && status.updateAvailable) setUpdateDismissed(false);
    } catch {
    } finally {
      setCheckingUpdate(false);
    }
  }, []);
  const handleApplySelfUpdate = async () => {
    const target = selfUpdate?.latestVersion ? `dsh-store-plugin@${selfUpdate.latestVersion}` : "dsh-store-plugin";
    setUpdateDismissed(true);
    setTask(makePendingTask("upgrade", target));
    setTaskModalOpen(true);
    try {
      const res = await storeApi.applySelfUpdate();
      setTask(res.task);
    } catch (err) {
      setTask(makeFailedTask("upgrade", target, err instanceof Error ? err.message : "Self-update failed"));
    }
  };
  import_react10.default.useEffect(() => {
    void loadSideData();
    void handleCheckSelfUpdate(false);
  }, [loadSideData, handleCheckSelfUpdate]);
  import_react10.default.useEffect(() => {
    if (typeof window === "undefined") return;
    const handleTarget = async (rawTarget) => {
      const target = rawTarget.trim();
      if (!target) return;
      setTab("discover");
      setAiResult(null);
      setQ(target);
      try {
        const res = await storeApi.getCatalog({ q: target, limit: 12 });
        const lower = target.toLowerCase();
        const exact = res.items.find(
          (it) => it.npmName && it.npmName.toLowerCase() === lower || it.slug.toLowerCase() === lower || it.displayName.toLowerCase() === lower
        ) ?? res.items[0];
        if (exact) {
          setInstallCandidate(exact);
        }
      } catch {
      }
    };
    const win = window;
    if (typeof win.__DSH_STORE_PENDING_INSTALL__ === "string" && win.__DSH_STORE_PENDING_INSTALL__) {
      const pending = win.__DSH_STORE_PENDING_INSTALL__;
      delete win.__DSH_STORE_PENDING_INSTALL__;
      void handleTarget(pending);
    }
    const onDeepLink = (ev) => {
      const detail2 = ev.detail;
      if (detail2?.target) {
        delete win.__DSH_STORE_PENDING_INSTALL__;
        void handleTarget(detail2.target);
      }
    };
    window.addEventListener("dsh-store:deep-link-install", onDeepLink);
    return () => window.removeEventListener("dsh-store:deep-link-install", onDeepLink);
  }, []);
  const handleAiSearch = async () => {
    const query = q.trim();
    if (!query) return;
    setAiLoading(true);
    setCatalogError(null);
    try {
      const res = await storeApi.aiSearch(query, lang === "zh" ? "zh" : "en", 8);
      setAiResult(res);
      setAiBannerLabel(lang === "zh" ? `AI \u641C\u7D22\uFF1A\u300C${query}\u300D` : `AI Search: "${query}"`);
      scrollStoreToTop(false);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : "AI search failed");
    } finally {
      setAiLoading(false);
    }
  };
  const handleAiRecommend = async () => {
    setAiLoading(true);
    setCatalogError(null);
    try {
      const res = await storeApi.aiRecommend(lang === "zh" ? "zh" : "en", 8);
      setAiResult(res);
      setAiBannerLabel(lang === "zh" ? "AI \u731C\u4F60\u559C\u6B22\uFF08\u57FA\u4E8E\u5DF2\u5B89\u88C5\u4E0E\u6536\u85CF\uFF09" : "AI Picks for You");
      scrollStoreToTop(false);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : "AI recommendation failed");
    } finally {
      setAiLoading(false);
    }
  };
  const handleRestartHost = async () => {
    setRestartingHost(true);
    try {
      await storeApi.restartHost();
      setTaskModalOpen(false);
      setTask(null);
      setCatalogError(lang === "zh" ? "\u6B63\u5728\u91CD\u542F DSH\uFF0C\u8BF7\u7B49\u5F85\u51E0\u79D2\u540E\u5237\u65B0\u9875\u9762..." : "Restarting DSH \u2014 reload in a few seconds...");
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : "Restart failed");
    } finally {
      setRestartingHost(false);
    }
  };
  const isRunning = task?.status === "running";
  import_react10.default.useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      void storeApi.getTask().then((next) => {
        if (next.status === "idle") return;
        setTask(next);
        if (next.status !== "running") {
          setTaskModalOpen(true);
          void loadCatalog(false);
          void loadSideData();
          if (tab === "themes") void loadThemes();
        }
      });
    }, 1e3);
    return () => clearInterval(interval);
  }, [isRunning, loadCatalog, loadSideData, loadThemes, tab]);
  const openDetail = import_react10.default.useCallback(async (slug) => {
    setDetailSlug(slug);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const data = await storeApi.getPluginDetail(slug);
      setDetail(data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load plugin details");
    } finally {
      setDetailLoading(false);
    }
  }, []);
  const handleInstall = async (id) => {
    setTask(makePendingTask("install", id));
    setTaskModalOpen(true);
    try {
      const res = await storeApi.install(id);
      setTask(res.task);
    } catch (err) {
      setTask(makeFailedTask("install", id, err instanceof Error ? err.message : "Install failed"));
    }
  };
  const handleUpgrade = async (pkgName) => {
    setTask(makePendingTask("upgrade", pkgName));
    setTaskModalOpen(true);
    try {
      const res = await storeApi.upgrade(pkgName);
      setTask(res.task);
    } catch (err) {
      setTask(makeFailedTask("upgrade", pkgName, err instanceof Error ? err.message : "Upgrade failed"));
    }
  };
  const handleUpgradeAll = async () => {
    setTask(makePendingTask("upgrade-all", `${updatableCount} plugins`));
    setTaskModalOpen(true);
    try {
      const res = await storeApi.upgradeAll();
      if (res.task.status === "idle") {
        setTaskModalOpen(false);
        setTask(null);
      } else {
        setTask(res.task);
      }
    } catch (err) {
      setTask(makeFailedTask("upgrade-all", "all", err instanceof Error ? err.message : "Upgrade all failed"));
    }
  };
  const handleUninstall = async (pkgName) => {
    setTask(makePendingTask("uninstall", pkgName));
    setTaskModalOpen(true);
    try {
      const res = await storeApi.uninstall(pkgName);
      setTask(res.task);
    } catch (err) {
      setTask(makeFailedTask("uninstall", pkgName, err instanceof Error ? err.message : "Uninstall failed"));
    }
  };
  const handleCancelTask = async () => {
    try {
      const res = await storeApi.cancelTask();
      setTask(res.task);
    } catch {
    }
  };
  const handleToggleFavorite = async (item) => {
    const key = item.npmName ?? item.slug;
    try {
      await storeApi.toggleFavorite(key, !item.favorited);
      await loadCatalog(false);
    } catch {
    }
  };
  const busy = task?.status === "running";
  return /* @__PURE__ */ import_react10.default.createElement("div", { ref: rootRef, className: "ds-root", "data-scheme": colorScheme }, /* @__PURE__ */ import_react10.default.createElement("header", { className: "ds-header" }, /* @__PURE__ */ import_react10.default.createElement("div", null, /* @__PURE__ */ import_react10.default.createElement("h1", { className: "ds-title" }, t("title")), /* @__PURE__ */ import_react10.default.createElement("p", { className: "ds-subtitle" }, t("subtitle"))), /* @__PURE__ */ import_react10.default.createElement("div", { style: { display: "flex", gap: 8, alignItems: "center" } }, busy && !taskModalOpen && /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm ds-badge-accent",
      onClick: () => setTaskModalOpen(true)
    },
    /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-spinner", "aria-hidden": "true" }),
    /* @__PURE__ */ import_react10.default.createElement("span", null, t("installing"))
  ), health && /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-badge ds-mono", title: health.registryUrl }, health.profileName), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      onClick: () => {
        void loadCatalog(true);
        void loadSideData();
      }
    },
    t("refresh")
  ))), selfUpdate?.updateAvailable && !updateDismissed && /* @__PURE__ */ import_react10.default.createElement(
    "div",
    {
      className: "ds-task-banner",
      style: {
        borderColor: "rgba(59, 130, 246, 0.45)",
        background: "var(--ds-accent-soft)"
      }
    },
    /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-task-row" }, /* @__PURE__ */ import_react10.default.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-badge ds-badge-accent ds-mono" }, "v", selfUpdate.currentVersion, " \u2192 v", selfUpdate.latestVersion), /* @__PURE__ */ import_react10.default.createElement("strong", null, lang === "zh" ? "\u53D1\u73B0\u300CDeepSeek Guide \u63D2\u4EF6\u5546\u5E97\u300D\u65B0\u7248\u672C" : "New version of DeepSeek Guide Plugin Store available"), (lang === "zh" ? selfUpdate.notesZh : selfUpdate.notesEn) && /* @__PURE__ */ import_react10.default.createElement("span", { style: { fontSize: 12.5, color: "var(--ds-fg-2)" } }, lang === "zh" ? selfUpdate.notesZh : selfUpdate.notesEn)), /* @__PURE__ */ import_react10.default.createElement("div", { style: { display: "flex", gap: 6, alignItems: "center" } }, /* @__PURE__ */ import_react10.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-primary ds-btn-sm",
        disabled: busy,
        onClick: () => void handleApplySelfUpdate()
      },
      lang === "zh" ? "\u4E00\u952E\u66F4\u65B0\u5546\u5E97" : "Update Store"
    ), /* @__PURE__ */ import_react10.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-sm",
        onClick: () => setUpdateDismissed(true)
      },
      t("close")
    )))
  ), /* @__PURE__ */ import_react10.default.createElement("nav", { className: "ds-tabs" }, /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-tab ${tab === "discover" ? "active" : ""}`,
      onClick: () => setTab("discover")
    },
    /* @__PURE__ */ import_react10.default.createElement("span", null, t("tabDiscover")),
    catalog && /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-badge" }, catalog.total)
  ), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-tab ${tab === "themes" ? "active" : ""}`,
      onClick: () => setTab("themes")
    },
    /* @__PURE__ */ import_react10.default.createElement("span", null, t("tabThemes"))
  ), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-tab ${tab === "installed" ? "active" : ""}`,
      onClick: () => setTab("installed")
    },
    /* @__PURE__ */ import_react10.default.createElement("span", null, t("tabInstalled")),
    /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-badge" }, installed.length),
    updatableCount > 0 && /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-badge ds-badge-accent" }, updatableCount, " ", t("updatesAvailable"))
  ), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-tab ${tab === "settings" ? "active" : ""}`,
      onClick: () => setTab("settings")
    },
    t("tabSettings")
  )), catalogError && /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-alert ds-alert-err" }, catalogError), catalog?.warning && /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-alert ds-alert-warn" }, catalog.warning), tab === "discover" && /* @__PURE__ */ import_react10.default.createElement("div", null, /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-toolbar" }, /* @__PURE__ */ import_react10.default.createElement(
    "input",
    {
      type: "search",
      className: "ds-input ds-search",
      value: q,
      onChange: (e) => {
        setQ(e.target.value);
        if (!aiSearchMode && aiResult) setAiResult(null);
      },
      onKeyDown: (e) => {
        if (e.key === "Enter" && aiSearchMode) {
          e.preventDefault();
          void handleAiSearch();
        }
      },
      placeholder: aiSearchMode ? t("aiSearchPlaceholder") : t("searchPlaceholder")
    }
  ), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-toggle ${aiSearchMode ? "on" : ""}`,
      title: health?.aiModelLabel ? `Model: ${health.aiModelLabel}` : void 0,
      onClick: () => {
        setAiSearchMode((v) => {
          const next = !v;
          if (!next) setAiResult(null);
          return next;
        });
      }
    },
    "\u2728 ",
    t("aiSearchToggle")
  ), aiSearchMode && /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-primary ds-btn-sm",
      disabled: aiLoading || !q.trim(),
      onClick: () => void handleAiSearch()
    },
    aiLoading ? t("loading") : t("aiSearchToggle")
  ), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: "ds-btn ds-btn-sm",
      disabled: aiLoading,
      onClick: () => void handleAiRecommend()
    },
    "\u2728 ",
    t("aiRecommendBtn")
  ), /* @__PURE__ */ import_react10.default.createElement(
    "select",
    {
      className: "ds-select",
      value: sort,
      onChange: (e) => setSort(e.target.value)
    },
    /* @__PURE__ */ import_react10.default.createElement("option", { value: "popular" }, t("sortPopular")),
    /* @__PURE__ */ import_react10.default.createElement("option", { value: "downloads" }, t("sortDownloads")),
    /* @__PURE__ */ import_react10.default.createElement("option", { value: "new" }, t("sortNew")),
    /* @__PURE__ */ import_react10.default.createElement("option", { value: "name" }, t("sortName"))
  ), /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-toggle ${favoritesOnly ? "on" : ""}`,
      onClick: () => setFavoritesOnly((v) => !v)
    },
    "\u2605 ",
    t("favoritesOnly")
  )), aiLoading && /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-alert" }, t("aiSearching")), aiResult && !aiLoading && /* @__PURE__ */ import_react10.default.createElement("div", { style: { marginBottom: 18 } }, /* @__PURE__ */ import_react10.default.createElement(
    "div",
    {
      className: "ds-section-box",
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
        marginBottom: 12,
        padding: "10px 14px"
      }
    },
    /* @__PURE__ */ import_react10.default.createElement("div", null, /* @__PURE__ */ import_react10.default.createElement("strong", { style: { fontSize: 13.5 } }, "\u2728 ", aiBannerLabel), aiResult.modelUsed && /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-badge ds-badge-accent ds-mono", style: { marginLeft: 8 } }, aiResult.modelUsed), aiResult.notice && /* @__PURE__ */ import_react10.default.createElement("div", { style: { fontSize: 12, color: "var(--ds-muted)", marginTop: 4 } }, aiResult.notice)),
    /* @__PURE__ */ import_react10.default.createElement(
      "button",
      {
        type: "button",
        className: "ds-btn ds-btn-sm",
        onClick: () => setAiResult(null)
      },
      t("aiClear")
    )
  ), /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-grid" }, aiResult.items.map(({ item, reason }) => /* @__PURE__ */ import_react10.default.createElement(
    PluginCard,
    {
      key: `ai:${item.slug}`,
      item,
      lang,
      t,
      busy,
      aiReason: reason,
      onOpenDetail: (slug) => void openDetail(slug),
      onInstall: (it) => setInstallCandidate(it),
      onUpgrade: (it) => it.npmName && void handleUpgrade(it.npmName),
      onToggleFavorite: (it) => void handleToggleFavorite(it)
    }
  )))), !aiResult && catalog && catalog.categories.length > 0 && /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-cats" }, /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      type: "button",
      className: `ds-cat ${category === "" ? "active" : ""}`,
      onClick: () => setCategory("")
    },
    t("allCategories")
  ), catalog.categories.map((c) => /* @__PURE__ */ import_react10.default.createElement(
    "button",
    {
      key: c.category,
      type: "button",
      className: `ds-cat ${category === c.category ? "active" : ""}`,
      onClick: () => setCategory(c.category)
    },
    categoryLabel(c.category, lang),
    " (",
    c.count,
    ")"
  ))), !aiResult && (loadingCatalog && !catalog ? /* @__PURE__ */ import_react10.default.createElement("div", { style: { padding: 24, color: "var(--ds-muted)" } }, t("loading")) : catalog && catalog.items.length === 0 ? /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-alert" }, t("emptyDiscover")) : /* @__PURE__ */ import_react10.default.createElement(import_react10.default.Fragment, null, /* @__PURE__ */ import_react10.default.createElement("div", { className: "ds-grid" }, (catalog?.items ?? []).map((item) => /* @__PURE__ */ import_react10.default.createElement(
    PluginCard,
    {
      key: `${item.sourceId}:${item.slug}`,
      item,
      lang,
      t,
      busy,
      onOpenDetail: (slug) => void openDetail(slug),
      onInstall: (it) => setInstallCandidate(it),
      onUpgrade: (it) => it.npmName && void handleUpgrade(it.npmName),
      onToggleFavorite: (it) => void handleToggleFavorite(it)
    }
  ))), catalog && catalog.total > catalog.limit && (() => {
    const totalPages = Math.max(1, Math.ceil(catalog.total / catalog.limit));
    const scrollTop = () => scrollStoreToTop(true);
    return /* @__PURE__ */ import_react10.default.createElement(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 12,
          marginTop: 20,
          paddingTop: 14,
          borderTop: "1px solid var(--ds-border)"
        }
      },
      /* @__PURE__ */ import_react10.default.createElement(
        "button",
        {
          type: "button",
          className: "ds-btn ds-btn-sm",
          disabled: page <= 1 || loadingCatalog,
          onClick: () => {
            setPage((p) => Math.max(1, p - 1));
            scrollTop();
          }
        },
        "\u2190 ",
        lang === "zh" ? "\u4E0A\u4E00\u9875" : "Prev"
      ),
      /* @__PURE__ */ import_react10.default.createElement("span", { className: "ds-mono", style: { fontSize: 12.5, color: "var(--ds-muted)" } }, lang === "zh" ? `\u7B2C ${page} / ${totalPages} \u9875 \xB7 \u5171 ${catalog.total.toLocaleString()} \u4E2A\u63D2\u4EF6` : `Page ${page} / ${totalPages} \xB7 ${catalog.total.toLocaleString()} plugins`),
      /* @__PURE__ */ import_react10.default.createElement(
        "button",
        {
          type: "button",
          className: "ds-btn ds-btn-sm",
          disabled: page >= totalPages || loadingCatalog,
          onClick: () => {
            setPage((p) => Math.min(totalPages, p + 1));
            scrollTop();
          }
        },
        lang === "zh" ? "\u4E0B\u4E00\u9875" : "Next",
        " \u2192"
      )
    );
  })()))), tab === "themes" && /* @__PURE__ */ import_react10.default.createElement(
    ThemesTab,
    {
      lang,
      t,
      busy,
      themePreference,
      activeThemeId,
      registeredThemes,
      onSelectTheme,
      communityThemes: themeCatalog,
      loadingCommunity: loadingThemes,
      onOpenDetail: (slug) => void openDetail(slug),
      onInstall: (it) => setInstallCandidate(it),
      onUpgrade: (it) => it.npmName && void handleUpgrade(it.npmName),
      onToggleFavorite: (it) => void handleToggleFavorite(it)
    }
  ), tab === "installed" && /* @__PURE__ */ import_react10.default.createElement(
    InstalledTab,
    {
      items: installed,
      updatableCount,
      lang,
      t,
      busy,
      openPackage,
      onOpenDetail: (slug) => void openDetail(slug),
      onUpgrade: (pkg) => void handleUpgrade(pkg),
      onUpgradeAll: () => void handleUpgradeAll(),
      onUninstall: (pkg) => void handleUninstall(pkg),
      onFavoritesImported: () => {
        void loadCatalog(false);
        void loadSideData();
      },
      onTaskStarted: (nextTask) => {
        setTask(nextTask);
        setTaskModalOpen(true);
      }
    }
  ), tab === "settings" && /* @__PURE__ */ import_react10.default.createElement(
    SettingsTab,
    {
      config,
      health,
      selfUpdate,
      checkingUpdate,
      busy,
      lang,
      t,
      onCheckSelfUpdate: () => void handleCheckSelfUpdate(true),
      onApplySelfUpdate: () => void handleApplySelfUpdate(),
      onConfigSaved: (next) => {
        setConfig(next);
        void loadCatalog(true);
        void loadSideData();
      }
    }
  ), installCandidate && /* @__PURE__ */ import_react10.default.createElement(
    InstallConfirmModal,
    {
      item: installCandidate,
      lang,
      t,
      busy,
      onCancel: () => setInstallCandidate(null),
      onConfirm: (id) => {
        setInstallCandidate(null);
        void handleInstall(id);
      }
    }
  ), taskModalOpen && task && task.status !== "idle" && /* @__PURE__ */ import_react10.default.createElement(
    TaskProgressModal,
    {
      task,
      lang,
      t,
      restartAvailable: Boolean(health?.restartAvailable),
      restarting: restartingHost,
      onCancel: () => void handleCancelTask(),
      onRestartHost: () => void handleRestartHost(),
      onClose: () => {
        setTaskModalOpen(false);
        if (task.status !== "running") {
          setTask(null);
        }
      }
    }
  ), detailSlug && /* @__PURE__ */ import_react10.default.createElement(
    PluginDetailModal,
    {
      detail,
      loading: detailLoading,
      error: detailError,
      lang,
      t,
      busy,
      onClose: () => {
        setDetailSlug(null);
        setDetail(null);
      },
      onInstall: (id) => {
        setDetailSlug(null);
        setDetail(null);
        void handleInstall(id);
      },
      onUpgrade: (pkg) => {
        setDetailSlug(null);
        setDetail(null);
        void handleUpgrade(pkg);
      }
    }
  ));
}

// src/client/styles.ts
var STYLE_TAG_ID = "dsh-store-plugin-styles";
var STORE_CSS = `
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
function mountStoreStyles() {
  if (typeof document === "undefined") return () => {
  };
  const legacy = document.getElementById(STYLE_TAG_ID);
  if (legacy) legacy.remove();
  const tag = document.createElement("style");
  tag.setAttribute("data-plugin", "dsh-store-plugin");
  tag.setAttribute("data-style-key", STYLE_TAG_ID);
  tag.textContent = STORE_CSS;
  document.head.appendChild(tag);
  return () => {
    if (tag.isConnected) tag.remove();
  };
}

// src/client/index.ts
var NS = "dsh-store";
var DEEP_LINK_EVENT = "dsh-store:deep-link-install";
var MAIN_SCROLLPORT_STYLE = {
  flex: "1 1 0%",
  height: "100%",
  maxHeight: "100%",
  width: "100%",
  minHeight: 0,
  minWidth: 0,
  overflowY: "auto",
  overflowX: "hidden",
  overscrollBehavior: "contain",
  boxSizing: "border-box"
};
function parseDeepLinkInstallHash(hash) {
  const m = /dsh-plugin-install=([^&]+)/i.exec(hash || "");
  if (!m || !m[1]) return null;
  try {
    const decoded = decodeURIComponent(m[1]).trim();
    return decoded.length > 0 && decoded.length <= 200 ? decoded : null;
  } catch {
    return null;
  }
}
function StoreIcon({ size = 16 }) {
  return import_react11.default.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round"
    },
    import_react11.default.createElement("path", { d: "M12 2 2 7l10 5 10-5-10-5Z" }),
    import_react11.default.createElement("path", { d: "m2 17 10 5 10-5" }),
    import_react11.default.createElement("path", { d: "m2 12 10 5 10-5" })
  );
}
function ReactiveStoreRoot({
  ctx,
  openPackage
}) {
  const readLang = () => normalizeLang(ctx.locale.getSnapshot()?.active);
  const readThemeState = () => {
    const snap = ctx.theme.getTheme();
    return {
      scheme: snap?.active?.colorScheme === "light" ? "light" : "dark",
      preference: snap?.preference ?? snap?.active?.id ?? "system",
      activeId: snap?.active?.id ?? "light",
      themes: Array.isArray(snap?.themes) ? snap.themes.map((t) => ({ id: t.id, colorScheme: t.colorScheme })) : []
    };
  };
  const [lang, setLang] = import_react11.default.useState(readLang);
  const [themeState, setThemeState] = import_react11.default.useState(readThemeState);
  import_react11.default.useEffect(() => {
    const offLocale = ctx.locale.subscribe(() => setLang(readLang()));
    const offTheme = ctx.on("theme/change", () => setThemeState(readThemeState()));
    return () => {
      if (typeof offLocale === "function") offLocale();
      if (typeof offTheme === "function") offTheme();
    };
  }, [ctx]);
  const handleOpenPackage = import_react11.default.useMemo(() => {
    if (openPackage) return openPackage;
    const nav = ctx.get?.("pluginNavigation");
    return typeof nav?.openBundle === "function" ? (pkg) => nav.openBundle(pkg) : void 0;
  }, [ctx, openPackage]);
  const handleSelectTheme = import_react11.default.useCallback(
    (id) => {
      try {
        ctx.theme.setTheme?.(id);
        setThemeState(readThemeState());
      } catch {
      }
    },
    [ctx]
  );
  return import_react11.default.createElement(
    StoreErrorBoundary,
    null,
    import_react11.default.createElement(StoreApp, {
      lang,
      colorScheme: themeState.scheme,
      openPackage: handleOpenPackage,
      themePreference: themeState.preference,
      activeThemeId: themeState.activeId,
      registeredThemes: themeState.themes,
      onSelectTheme: typeof ctx.theme.setTheme === "function" ? handleSelectTheme : void 0
    })
  );
}
var name = "dsh-store";
var inject = ["slots", "locale", "theme"];
function apply(ctx) {
  try {
    ctx.effect(() => mountStoreStyles(), "dsh-store: styles");
    ctx.effect(() => ctx.locale.register(NS, { zh, en, ja }), "dsh-store: locale");
    ctx.effect(() => {
      if (typeof window === "undefined") return () => {
      };
      const dispatchDeepLink = () => {
        const target = parseDeepLinkInstallHash(window.location.hash);
        if (!target) return;
        try {
          window.__DSH_STORE_PENDING_INSTALL__ = target;
          const layout = ctx.get?.("layout");
          layout?.selectPanel?.(NS);
          window.dispatchEvent(new CustomEvent(DEEP_LINK_EVENT, { detail: { target } }));
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        } catch {
        }
      };
      dispatchDeepLink();
      window.addEventListener("hashchange", dispatchDeepLink);
      return () => window.removeEventListener("hashchange", dispatchDeepLink);
    }, "dsh-store: deep-link-install");
    const t = ctx.locale.bind(NS);
    ctx.slots.inject(
      "main",
      () => ctx.slots.register(
        {
          name: "main",
          key: NS,
          locale: NS
        },
        () => import_react11.default.createElement(
          "div",
          {
            className: "ds-main-scrollport",
            "data-dsh-store-scrollport": "1",
            style: MAIN_SCROLLPORT_STYLE
          },
          import_react11.default.createElement(ReactiveStoreRoot, { ctx })
        )
      )
    );
    ctx.slots.inject(
      "sidebar.panellist",
      () => ctx.slots.register(
        {
          name: "sidebar.panellist",
          id: NS,
          order: 5,
          label: () => t("nav"),
          locale: NS
        },
        (ownerProps = {}) => import_react11.default.createElement(StoreIcon, {
          size: typeof ownerProps.size === "number" ? ownerProps.size : 16
        })
      )
    );
    ctx.slots.inject(
      "plugins.tab",
      () => ctx.slots.register(
        {
          name: "plugins.tab",
          id: NS,
          order: 10,
          label: () => t("nav"),
          locale: NS
        },
        (ownerProps = {}) => import_react11.default.createElement(ReactiveStoreRoot, {
          ctx,
          openPackage: typeof ownerProps.openPackage === "function" ? ownerProps.openPackage : void 0
        })
      )
    );
    ctx.slots.inject(
      "settings.section.icon",
      () => ctx.slots.register(
        {
          name: "settings.section.icon",
          id: NS
        },
        (ownerProps = {}) => import_react11.default.createElement(StoreIcon, {
          size: typeof ownerProps.size === "number" ? ownerProps.size : 16
        })
      )
    );
    ctx.slots.inject(
      "settings.section",
      () => ctx.slots.register(
        {
          name: "settings.section",
          id: NS,
          order: 45,
          label: () => t("nav"),
          locale: NS
        },
        () => import_react11.default.createElement(ReactiveStoreRoot, { ctx })
      )
    );
  } catch (err) {
    console.error("[dsh-store] client mount failed (host shell unaffected):", err);
  }
}
return module.exports; } });
