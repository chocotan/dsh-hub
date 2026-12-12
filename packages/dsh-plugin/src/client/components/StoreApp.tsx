import React from 'react';
import { categoryLabel } from '../../shared/categories.js';
import type {
  CatalogItem,
  CatalogResponse,
  CatalogSort,
  InstalledPlugin,
  PluginDetail,
  StoreConfig,
  StoreHealth,
  TaskState,
  UiLang,
} from '../../shared/types.js';
import { storeApi } from '../api.js';
import { en, ja, zh } from '../locales.js';
import { InstalledTab } from './InstalledTab.tsx';
import { PluginCard } from './PluginCard.tsx';
import { PluginDetailModal } from './PluginDetailModal.tsx';
import { SettingsTab } from './SettingsTab.tsx';

export interface StoreAppProps {
  lang: UiLang;
  colorScheme: 'dark' | 'light';
  openPackage?: (pkgName: string) => void;
}

type ActiveTab = 'discover' | 'installed' | 'settings';

export function StoreApp({
  lang,
  colorScheme,
  openPackage,
}: StoreAppProps): React.ReactElement {
  const dict = lang === 'zh' ? zh : lang === 'ja' ? ja : en;
  const t = React.useCallback((key: string) => dict[key] ?? en[key] ?? key, [dict]);

  const [tab, setTab] = React.useState<ActiveTab>('discover');
  const [q, setQ] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [npmOnly, setNpmOnly] = React.useState(false);
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [sort, setSort] = React.useState<CatalogSort>('popular');

  const [catalog, setCatalog] = React.useState<CatalogResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = React.useState(true);
  const [catalogError, setCatalogError] = React.useState<string | null>(null);

  const [installed, setInstalled] = React.useState<InstalledPlugin[]>([]);
  const [updatableCount, setUpdatableCount] = React.useState(0);
  const [health, setHealth] = React.useState<StoreHealth | null>(null);
  const [config, setConfig] = React.useState<StoreConfig | null>(null);

  const [task, setTask] = React.useState<TaskState | null>(null);
  const [showLogs, setShowLogs] = React.useState(false);

  const [detailSlug, setDetailSlug] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<PluginDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);

  const loadCatalog = React.useCallback(
    async (refresh = false) => {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const res = await storeApi.getCatalog({
          q: q.trim() || undefined,
          category: category || undefined,
          npmOnly,
          favoritesOnly,
          sort,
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
    [q, category, npmOnly, favoritesOnly, sort],
  );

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
    const timer = setTimeout(() => {
      void loadCatalog(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [loadCatalog]);

  React.useEffect(() => {
    void loadSideData();
  }, [loadSideData]);

  // Poll active task while running
  const isRunning = task?.status === 'running';
  React.useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      void storeApi.getTask().then((next) => {
        setTask(next);
        if (next.status !== 'running') {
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
            <div style={{ display: 'flex', gap: 6 }}>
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
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('searchPlaceholder')}
            />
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
              className={`ds-toggle ${npmOnly ? 'on' : ''}`}
              onClick={() => setNpmOnly((v) => !v)}
            >
              {t('npmOnly')}
            </button>
            <button
              type="button"
              className={`ds-toggle ${favoritesOnly ? 'on' : ''}`}
              onClick={() => setFavoritesOnly((v) => !v)}
            >
              ★ {t('favoritesOnly')}
            </button>
          </div>

          {catalog && catalog.categories.length > 0 && (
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

          {loadingCatalog && !catalog ? (
            <div style={{ padding: 24, color: 'var(--ds-muted)' }}>{t('loading')}</div>
          ) : catalog && catalog.items.length === 0 ? (
            <div className="ds-alert">{t('emptyDiscover')}</div>
          ) : (
            <div className="ds-grid">
              {(catalog?.items ?? []).map((item) => (
                <PluginCard
                  key={`${item.sourceId}:${item.slug}`}
                  item={item}
                  lang={lang}
                  t={t}
                  busy={busy}
                  onOpenDetail={(slug) => void openDetail(slug)}
                  onInstall={(it) => void handleInstall(it.npmName ?? it.slug)}
                  onUpgrade={(it) => it.npmName && void handleUpgrade(it.npmName)}
                  onToggleFavorite={(it) => void handleToggleFavorite(it)}
                />
              ))}
            </div>
          )}
        </div>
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
          onFavoritesImported={() => void loadCatalog(false)}
        />
      )}

      {/* Settings Tab */}
      {tab === 'settings' && (
        <SettingsTab
          config={config}
          health={health}
          t={t}
          onConfigSaved={(next) => {
            setConfig(next);
            void loadCatalog(true);
            void loadSideData();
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
          onInstall={(id) => void handleInstall(id)}
          onUpgrade={(pkg) => void handleUpgrade(pkg)}
        />
      )}
    </div>
  );
}
