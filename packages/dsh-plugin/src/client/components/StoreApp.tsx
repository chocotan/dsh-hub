import React from 'react';
import { categoryLabel } from '../../shared/categories.js';
import type {
  AiSearchResponse,
  CatalogItem,
  CatalogResponse,
  CatalogSort,
  InstalledPlugin,
  PluginDetail,
  SelfUpdateStatus,
  StoreConfig,
  StoreHealth,
  TaskKind,
  TaskState,
  UiLang,
} from '../../shared/types.js';
import { storeApi } from '../api.js';
import { en, ja, zh } from '../locales.js';
import { InstallConfirmModal } from './InstallConfirmModal.tsx';
import { InstalledTab } from './InstalledTab.tsx';
import { PluginCard } from './PluginCard.tsx';
import { PluginDetailModal } from './PluginDetailModal.tsx';
import { SettingsTab } from './SettingsTab.tsx';
import { TaskProgressModal } from './TaskProgressModal.tsx';
import { ThemesTab, type RegisteredThemeInfo } from './ThemesTab.tsx';

function makePendingTask(kind: TaskKind, target: string): TaskState {
  return {
    id: null,
    kind,
    target,
    status: 'running',
    phase: 'starting',
    startedAt: Date.now(),
    finishedAt: null,
    exitCode: null,
    application: null,
    restartReason: null,
    error: null,
    logs: [],
  };
}

function makeFailedTask(kind: TaskKind, target: string, error: string): TaskState {
  return {
    id: null,
    kind,
    target,
    status: 'failed',
    phase: 'failed',
    startedAt: Date.now(),
    finishedAt: Date.now(),
    exitCode: 1,
    application: null,
    restartReason: null,
    error,
    logs: [error],
  };
}

export interface StoreAppProps {
  lang: UiLang;
  colorScheme: 'dark' | 'light';
  openPackage?: (pkgName: string) => void;
  themePreference?: string;
  activeThemeId?: string;
  registeredThemes?: readonly RegisteredThemeInfo[];
  onSelectTheme?: (id: string) => void;
}

type ActiveTab = 'discover' | 'themes' | 'installed' | 'settings';

export function StoreApp({
  lang,
  colorScheme,
  openPackage,
  themePreference,
  activeThemeId,
  registeredThemes,
  onSelectTheme,
}: StoreAppProps): React.ReactElement {
  const dict = lang === 'zh' ? zh : lang === 'ja' ? ja : en;
  const t = React.useCallback((key: string) => dict[key] ?? en[key] ?? key, [dict]);

  const [tab, setTab] = React.useState<ActiveTab>('discover');
  const [q, setQ] = React.useState('');
  const [aiSearchMode, setAiSearchMode] = React.useState(false);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiResult, setAiResult] = React.useState<AiSearchResponse | null>(null);
  const [aiBannerLabel, setAiBannerLabel] = React.useState<string>('');
  const [category, setCategory] = React.useState('');
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [sort, setSort] = React.useState<CatalogSort>('popular');
  const [page, setPage] = React.useState(1);

  const [catalog, setCatalog] = React.useState<CatalogResponse | null>(null);
  const [themeCatalog, setThemeCatalog] = React.useState<CatalogItem[]>([]);
  const [loadingThemes, setLoadingThemes] = React.useState(false);
  const [loadingCatalog, setLoadingCatalog] = React.useState(true);
  const [catalogError, setCatalogError] = React.useState<string | null>(null);

  const [installed, setInstalled] = React.useState<InstalledPlugin[]>([]);
  const [updatableCount, setUpdatableCount] = React.useState(0);
  const [health, setHealth] = React.useState<StoreHealth | null>(null);
  const [config, setConfig] = React.useState<StoreConfig | null>(null);

  const [task, setTask] = React.useState<TaskState | null>(null);
  const [showLogs, setShowLogs] = React.useState(false);
  const [confirmRestart, setConfirmRestart] = React.useState(false);
  const [selfUpdate, setSelfUpdate] = React.useState<SelfUpdateStatus | null>(null);
  const [checkingUpdate, setCheckingUpdate] = React.useState(false);
  const [updateDismissed, setUpdateDismissed] = React.useState(false);

  const [detailSlug, setDetailSlug] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<PluginDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [installCandidate, setInstallCandidate] = React.useState<CatalogItem | null>(null);

  const loadCatalog = React.useCallback(
    async (refresh = false) => {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const res = await storeApi.getCatalog({
          q: q.trim() || undefined,
          category: category || undefined,
          favoritesOnly,
          sort,
          page,
          limit: 60,
          refresh,
        });
        setCatalog(res);
      } catch (err) {
        setCatalogError(err instanceof Error ? err.message : 'Failed to load catalog');
      } finally {
        setLoadingCatalog(false);
      }
    },
    [q, category, favoritesOnly, sort, page],
  );

  React.useEffect(() => {
    setPage(1);
  }, [q, category, favoritesOnly, sort]);

  const loadSideData = React.useCallback(async () => {
    try {
      const [instRes, healthRes, cfgRes, taskRes] = await Promise.all([
        storeApi.getInstalled(),
        storeApi.getHealth(),
        storeApi.getConfig(),
        storeApi.getTask(),
      ]);
      setInstalled(instRes.items);
      setUpdatableCount(instRes.updatableCount);
      setHealth(healthRes);
      setConfig(cfgRes);
      setTask(taskRes);
    } catch {
      // keep existing state
    }
  }, []);

  React.useEffect(() => {
    if (aiSearchMode) return;
    const timer = setTimeout(() => {
      void loadCatalog(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [loadCatalog, aiSearchMode]);

  React.useEffect(() => {
    if (tab !== 'themes') return;
    setLoadingThemes(true);
    void storeApi
      .getCatalog({ category: 'theme', limit: 60, sort: 'popular' })
      .then((res) => setThemeCatalog(res.items))
      .catch(() => setThemeCatalog([]))
      .finally(() => setLoadingThemes(false));
  }, [tab]);

  const handleCheckSelfUpdate = React.useCallback(async (force = false) => {
    setCheckingUpdate(true);
    try {
      const status = await storeApi.checkSelfUpdate(force);
      setSelfUpdate(status);
      if (force && status.updateAvailable) setUpdateDismissed(false);
    } catch {
      // silent background check
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const handleApplySelfUpdate = async () => {
    try {
      const res = await storeApi.applySelfUpdate();
      setTask(res.task);
      setShowLogs(true);
      setUpdateDismissed(true);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Self-update failed');
    }
  };

  React.useEffect(() => {
    void loadSideData();
    void handleCheckSelfUpdate(false);
  }, [loadSideData, handleCheckSelfUpdate]);

  // Handle Web -> Local DSH deep-link install requests (`#dsh-plugin-install=<slug-or-pkg>`)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleTarget = async (rawTarget: string) => {
      const target = rawTarget.trim();
      if (!target) return;
      setTab('discover');
      setAiResult(null);
      setQ(target);
      try {
        const res = await storeApi.getCatalog({ q: target, limit: 12 });
        const lower = target.toLowerCase();
        const exact =
          res.items.find(
            (it) =>
              (it.npmName && it.npmName.toLowerCase() === lower) ||
              it.slug.toLowerCase() === lower ||
              it.displayName.toLowerCase() === lower,
          ) ?? res.items[0];
        if (exact) {
          setInstallCandidate(exact);
        }
      } catch {
        // search bar already prefilled with target
      }
    };

    const win = window as unknown as Record<string, unknown>;
    if (typeof win.__DSH_STORE_PENDING_INSTALL__ === 'string' && win.__DSH_STORE_PENDING_INSTALL__) {
      const pending = win.__DSH_STORE_PENDING_INSTALL__;
      delete win.__DSH_STORE_PENDING_INSTALL__;
      void handleTarget(pending);
    }

    const onDeepLink = (ev: Event) => {
      const detail = (ev as CustomEvent<{ target?: string }>).detail;
      if (detail?.target) {
        delete win.__DSH_STORE_PENDING_INSTALL__;
        void handleTarget(detail.target);
      }
    };
    window.addEventListener('dsh-store:deep-link-install', onDeepLink);
    return () => window.removeEventListener('dsh-store:deep-link-install', onDeepLink);
  }, []);

  const handleAiSearch = async () => {
    const query = q.trim();
    if (!query) return;
    setAiLoading(true);
    setCatalogError(null);
    try {
      const res = await storeApi.aiSearch(query, lang === 'zh' ? 'zh' : 'en', 8);
      setAiResult(res);
      setAiBannerLabel(lang === 'zh' ? `AI 搜索：「${query}」` : `AI Search: "${query}"`);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'AI search failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiRecommend = async () => {
    setAiLoading(true);
    setCatalogError(null);
    try {
      const res = await storeApi.aiRecommend(lang === 'zh' ? 'zh' : 'en', 8);
      setAiResult(res);
      setAiBannerLabel(lang === 'zh' ? 'AI 猜你喜欢（基于已安装与收藏）' : 'AI Picks for You');
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'AI recommendation failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRestartHost = async () => {
    try {
      setConfirmRestart(false);
      await storeApi.restartHost();
      setCatalogError(lang === 'zh' ? '正在重启 DSH，请等待几秒后刷新页面...' : 'Restarting DSH — reload in a few seconds...');
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Restart failed');
    }
  };

  // Poll active task while running
  const isRunning = task?.status === 'running';
  React.useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      void storeApi.getTask().then((next) => {
        setTask(next);
        if (next.status !== 'running') {
          if (next.status === 'failed') setShowLogs(true);
          void loadCatalog(false);
          void loadSideData();
        }
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, loadCatalog, loadSideData]);

  const openDetail = React.useCallback(async (slug: string) => {
    setDetailSlug(slug);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const data = await storeApi.getPluginDetail(slug);
      setDetail(data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Failed to load plugin details');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleInstall = async (id: string) => {
    try {
      const res = await storeApi.install(id);
      setTask(res.task);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Install failed');
    }
  };

  const handleUpgrade = async (pkgName: string) => {
    try {
      const res = await storeApi.upgrade(pkgName);
      setTask(res.task);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Upgrade failed');
    }
  };

  const handleUpgradeAll = async () => {
    try {
      const res = await storeApi.upgradeAll();
      setTask(res.task);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Upgrade all failed');
    }
  };

  const handleUninstall = async (pkgName: string) => {
    try {
      const res = await storeApi.uninstall(pkgName);
      setTask(res.task);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Uninstall failed');
    }
  };

  const handleToggleFavorite = async (item: CatalogItem) => {
    const key = item.npmName ?? item.slug;
    try {
      await storeApi.toggleFavorite(key, !item.favorited);
      await loadCatalog(false);
    } catch {
      // ignore
    }
  };

  const busy = task?.status === 'running';

  return (
    <div className="ds-root" data-scheme={colorScheme}>
      <header className="ds-header">
        <div>
          <h1 className="ds-title">{t('title')}</h1>
          <p className="ds-subtitle">{t('subtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {health && (
            <span className="ds-badge ds-mono" title={health.registryUrl}>
              {health.profileName}
            </span>
          )}
          <button
            type="button"
            className="ds-btn ds-btn-sm"
            onClick={() => {
              void loadCatalog(true);
              void loadSideData();
            }}
          >
            {t('refresh')}
          </button>
        </div>
      </header>

      {/* Self-Update Available Banner */}
      {selfUpdate?.updateAvailable && !updateDismissed && (
        <div
          className="ds-task-banner"
          style={{
            borderColor: 'rgba(59, 130, 246, 0.45)',
            background: 'var(--ds-accent-soft)',
          }}
        >
          <div className="ds-task-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="ds-badge ds-badge-accent ds-mono">
                v{selfUpdate.currentVersion} → v{selfUpdate.latestVersion}
              </span>
              <strong>
                {lang === 'zh'
                  ? '发现「DeepSeek Guide 插件商店」新版本'
                  : 'New version of DeepSeek Guide Plugin Store available'}
              </strong>
              {(lang === 'zh' ? selfUpdate.notesZh : selfUpdate.notesEn) && (
                <span style={{ fontSize: 12.5, color: 'var(--ds-fg-2)' }}>
                  {lang === 'zh' ? selfUpdate.notesZh : selfUpdate.notesEn}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                className="ds-btn ds-btn-primary ds-btn-sm"
                disabled={busy}
                onClick={() => void handleApplySelfUpdate()}
              >
                {lang === 'zh' ? '一键更新商店' : 'Update Store'}
              </button>
              <button
                type="button"
                className="ds-btn ds-btn-sm"
                onClick={() => setUpdateDismissed(true)}
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Task Banner */}
      {task && task.status !== 'idle' && (
        <div className="ds-task-banner">
          <div className="ds-task-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong className="ds-mono">
                {task.kind}: {task.target}
              </strong>
              <span
                className={`ds-badge ${
                  task.status === 'succeeded'
                    ? 'ds-badge-ok'
                    : task.status === 'running'
                      ? 'ds-badge-accent'
                      : ''
                }`}
              >
                {task.status === 'running'
                  ? task.phase
                  : task.status === 'succeeded'
                    ? t('taskDone')
                    : task.status === 'cancelled'
                      ? t('taskCancelled')
                      : t('taskFailed')}
              </span>
              {task.application === 'restart-required' && (
                <span style={{ color: 'var(--ds-warn)', fontSize: 12 }}>
                  {task.restartReason ?? t('restartRequired')}
                </span>
              )}
              {task.error && (
                <span style={{ color: 'var(--ds-danger)', fontSize: 12 }}>{task.error}</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {task.application === 'restart-required' && health?.restartAvailable && (
                confirmRestart ? (
                  <>
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary ds-btn-sm"
                      onClick={() => void handleRestartHost()}
                    >
                      {t('confirmRestart')}
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      onClick={() => setConfirmRestart(false)}
                    >
                      {t('cancel')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="ds-btn ds-btn-primary ds-btn-sm"
                    onClick={() => setConfirmRestart(true)}
                  >
                    {t('restartNow')}
                  </button>
                )
              )}
              {task.logs.length > 0 && (
                <button
                  type="button"
                  className="ds-btn ds-btn-sm"
                  onClick={() => setShowLogs((v) => !v)}
                >
                  {showLogs ? t('hideLogs') : t('showLogs')} ({task.logs.length})
                </button>
              )}
              {task.status === 'running' && (
                <button
                  type="button"
                  className="ds-btn ds-btn-danger ds-btn-sm"
                  onClick={() => void storeApi.cancelTask().then((r) => setTask(r.task))}
                >
                  {t('cancel')}
                </button>
              )}
            </div>
          </div>
          {showLogs && task.logs.length > 0 && (
            <div className="ds-task-logs">{task.logs.join('\n')}</div>
          )}
        </div>
      )}

      {/* Primary Sub-tabs */}
      <nav className="ds-tabs">
        <button
          type="button"
          className={`ds-tab ${tab === 'discover' ? 'active' : ''}`}
          onClick={() => setTab('discover')}
        >
          <span>{t('tabDiscover')}</span>
          {catalog && <span className="ds-badge">{catalog.total}</span>}
        </button>
        <button
          type="button"
          className={`ds-tab ${tab === 'themes' ? 'active' : ''}`}
          onClick={() => setTab('themes')}
        >
          <span>{t('tabThemes')}</span>
        </button>
        <button
          type="button"
          className={`ds-tab ${tab === 'installed' ? 'active' : ''}`}
          onClick={() => setTab('installed')}
        >
          <span>{t('tabInstalled')}</span>
          <span className="ds-badge">{installed.length}</span>
          {updatableCount > 0 && (
            <span className="ds-badge ds-badge-accent">
              {updatableCount} {t('updatesAvailable')}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`ds-tab ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          {t('tabSettings')}
        </button>
      </nav>

      {catalogError && <div className="ds-alert ds-alert-err">{catalogError}</div>}
      {catalog?.warning && <div className="ds-alert ds-alert-warn">{catalog.warning}</div>}

      {/* Discover Tab */}
      {tab === 'discover' && (
        <div>
          <div className="ds-toolbar">
            <input
              type="search"
              className="ds-input ds-search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                if (!aiSearchMode && aiResult) setAiResult(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && aiSearchMode) {
                  e.preventDefault();
                  void handleAiSearch();
                }
              }}
              placeholder={aiSearchMode ? t('aiSearchPlaceholder') : t('searchPlaceholder')}
            />
            <button
              type="button"
              className={`ds-toggle ${aiSearchMode ? 'on' : ''}`}
              title={health?.aiModelLabel ? `Model: ${health.aiModelLabel}` : undefined}
              onClick={() => {
                setAiSearchMode((v) => {
                  const next = !v;
                  if (!next) setAiResult(null);
                  return next;
                });
              }}
            >
              ✨ {t('aiSearchToggle')}
            </button>
            {aiSearchMode && (
              <button
                type="button"
                className="ds-btn ds-btn-primary ds-btn-sm"
                disabled={aiLoading || !q.trim()}
                onClick={() => void handleAiSearch()}
              >
                {aiLoading ? t('loading') : t('aiSearchToggle')}
              </button>
            )}
            <button
              type="button"
              className="ds-btn ds-btn-sm"
              disabled={aiLoading}
              onClick={() => void handleAiRecommend()}
            >
              ✨ {t('aiRecommendBtn')}
            </button>
            <select
              className="ds-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as CatalogSort)}
            >
              <option value="popular">{t('sortPopular')}</option>
              <option value="downloads">{t('sortDownloads')}</option>
              <option value="new">{t('sortNew')}</option>
              <option value="name">{t('sortName')}</option>
            </select>
            <button
              type="button"
              className={`ds-toggle ${favoritesOnly ? 'on' : ''}`}
              onClick={() => setFavoritesOnly((v) => !v)}
            >
              ★ {t('favoritesOnly')}
            </button>
          </div>

          {aiLoading && <div className="ds-alert">{t('aiSearching')}</div>}

          {aiResult && !aiLoading && (
            <div style={{ marginBottom: 18 }}>
              <div
                className="ds-section-box"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 12,
                  padding: '10px 14px',
                }}
              >
                <div>
                  <strong style={{ fontSize: 13.5 }}>✨ {aiBannerLabel}</strong>
                  {aiResult.modelUsed && (
                    <span className="ds-badge ds-badge-accent ds-mono" style={{ marginLeft: 8 }}>
                      {aiResult.modelUsed}
                    </span>
                  )}
                  {aiResult.notice && (
                    <div style={{ fontSize: 12, color: 'var(--ds-muted)', marginTop: 4 }}>{aiResult.notice}</div>
                  )}
                </div>
                <button
                  type="button"
                  className="ds-btn ds-btn-sm"
                  onClick={() => setAiResult(null)}
                >
                  {t('aiClear')}
                </button>
              </div>
              <div className="ds-grid">
                {aiResult.items.map(({ item, reason }) => (
                  <PluginCard
                    key={`ai:${item.slug}`}
                    item={item}
                    lang={lang}
                    t={t}
                    busy={busy}
                    aiReason={reason}
                    onOpenDetail={(slug) => void openDetail(slug)}
                    onInstall={(it) => setInstallCandidate(it)}
                    onUpgrade={(it) => it.npmName && void handleUpgrade(it.npmName)}
                    onToggleFavorite={(it) => void handleToggleFavorite(it)}
                  />
                ))}
              </div>
            </div>
          )}

          {!aiResult && catalog && catalog.categories.length > 0 && (
            <div className="ds-cats">
              <button
                type="button"
                className={`ds-cat ${category === '' ? 'active' : ''}`}
                onClick={() => setCategory('')}
              >
                {t('allCategories')}
              </button>
              {catalog.categories.map((c) => (
                <button
                  key={c.category}
                  type="button"
                  className={`ds-cat ${category === c.category ? 'active' : ''}`}
                  onClick={() => setCategory(c.category)}
                >
                  {categoryLabel(c.category, lang)} ({c.count})
                </button>
              ))}
            </div>
          )}

          {!aiResult && (loadingCatalog && !catalog ? (
            <div style={{ padding: 24, color: 'var(--ds-muted)' }}>{t('loading')}</div>
          ) : catalog && catalog.items.length === 0 ? (
            <div className="ds-alert">{t('emptyDiscover')}</div>
          ) : (
            <>
              <div className="ds-grid">
                {(catalog?.items ?? []).map((item) => (
                  <PluginCard
                    key={`${item.sourceId}:${item.slug}`}
                    item={item}
                    lang={lang}
                    t={t}
                    busy={busy}
                    onOpenDetail={(slug) => void openDetail(slug)}
                    onInstall={(it) => setInstallCandidate(it)}
                    onUpgrade={(it) => it.npmName && void handleUpgrade(it.npmName)}
                    onToggleFavorite={(it) => void handleToggleFavorite(it)}
                  />
                ))}
              </div>
              {catalog && catalog.total > catalog.limit && (() => {
                const totalPages = Math.max(1, Math.ceil(catalog.total / catalog.limit));
                const scrollTop = () => {
                  const sp = document.querySelector('[data-dsh-store-scrollport]');
                  if (sp) sp.scrollTo({ top: 0, behavior: 'smooth' });
                };
                return (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: 12,
                      marginTop: 20,
                      paddingTop: 14,
                      borderTop: '1px solid var(--ds-border)',
                    }}
                  >
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      disabled={page <= 1 || loadingCatalog}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        scrollTop();
                      }}
                    >
                      ← {lang === 'zh' ? '上一页' : 'Prev'}
                    </button>
                    <span className="ds-mono" style={{ fontSize: 12.5, color: 'var(--ds-muted)' }}>
                      {lang === 'zh'
                        ? `第 ${page} / ${totalPages} 页 · 共 ${catalog.total.toLocaleString()} 个插件`
                        : `Page ${page} / ${totalPages} · ${catalog.total.toLocaleString()} plugins`}
                    </span>
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      disabled={page >= totalPages || loadingCatalog}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        scrollTop();
                      }}
                    >
                      {lang === 'zh' ? '下一页' : 'Next'} →
                    </button>
                  </div>
                );
              })()}
            </>
          ))}
        </div>
      )}

      {/* Themes Tab */}
      {tab === 'themes' && (
        <ThemesTab
          lang={lang}
          t={t}
          busy={busy}
          themePreference={themePreference}
          activeThemeId={activeThemeId}
          registeredThemes={registeredThemes}
          onSelectTheme={onSelectTheme}
          communityThemes={themeCatalog}
          loadingCommunity={loadingThemes}
          onOpenDetail={(slug) => void openDetail(slug)}
          onInstall={(it) => setInstallCandidate(it)}
          onUpgrade={(it) => it.npmName && void handleUpgrade(it.npmName)}
          onToggleFavorite={(it) => void handleToggleFavorite(it)}
        />
      )}

      {/* Installed Tab */}
      {tab === 'installed' && (
        <InstalledTab
          items={installed}
          updatableCount={updatableCount}
          lang={lang}
          t={t}
          busy={busy}
          openPackage={openPackage}
          onOpenDetail={(slug) => void openDetail(slug)}
          onUpgrade={(pkg) => void handleUpgrade(pkg)}
          onUpgradeAll={() => void handleUpgradeAll()}
          onUninstall={(pkg) => void handleUninstall(pkg)}
          onFavoritesImported={() => {
            void loadCatalog(false);
            void loadSideData();
          }}
        />
      )}

      {/* Settings Tab */}
      {tab === 'settings' && (
        <SettingsTab
          config={config}
          health={health}
          selfUpdate={selfUpdate}
          checkingUpdate={checkingUpdate}
          busy={busy}
          lang={lang}
          t={t}
          onCheckSelfUpdate={() => void handleCheckSelfUpdate(true)}
          onApplySelfUpdate={() => void handleApplySelfUpdate()}
          onConfigSaved={(next) => {
            setConfig(next);
            void loadCatalog(true);
            void loadSideData();
          }}
        />
      )}

      {/* Pre-Install Permission Confirmation Modal */}
      {installCandidate && (
        <InstallConfirmModal
          item={installCandidate}
          lang={lang}
          t={t}
          busy={busy}
          onCancel={() => setInstallCandidate(null)}
          onConfirm={(id) => {
            setInstallCandidate(null);
            void handleInstall(id);
          }}
        />
      )}

      {/* Detail Modal */}
      {detailSlug && (
        <PluginDetailModal
          detail={detail}
          loading={detailLoading}
          error={detailError}
          lang={lang}
          t={t}
          busy={busy}
          onClose={() => {
            setDetailSlug(null);
            setDetail(null);
          }}
          onInstall={(id) => {
            setDetailSlug(null);
            setDetail(null);
            void handleInstall(id);
          }}
          onUpgrade={(pkg) => {
            setDetailSlug(null);
            setDetail(null);
            void handleUpgrade(pkg);
          }}
        />
      )}
    </div>
  );
}
