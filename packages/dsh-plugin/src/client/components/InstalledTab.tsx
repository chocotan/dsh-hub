import React from 'react';
import type { InstalledPlugin, UiLang } from '../../shared/types.js';
import { storeApi } from '../api.js';

export interface InstalledTabProps {
  items: InstalledPlugin[];
  updatableCount: number;
  lang: UiLang;
  t: (key: string) => string;
  busy: boolean;
  openPackage?: (pkgName: string) => void;
  onOpenDetail: (slug: string) => void;
  onUpgrade: (pkgName: string) => void;
  onUpgradeAll: () => void;
  onUninstall: (pkgName: string) => void;
  onFavoritesImported: () => void;
}

export function InstalledTab({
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
}: InstalledTabProps): React.ReactElement {
  const [confirming, setConfirming] = React.useState<string | null>(null);
  const [backupMsg, setBackupMsg] = React.useState<string | null>(null);

  const handleExport = async () => {
    try {
      const data = await storeApi.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dsh-plugins-backup-${data.profileName}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg(t('backupCopied'));
      setTimeout(() => setBackupMsg(null), 2500);
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as { favorites?: string[] };
        if (!Array.isArray(parsed.favorites)) {
          throw new Error('Invalid backup JSON (missing favorites array)');
        }
        await storeApi.importFavoritesBackup(parsed.favorites);
        setBackupMsg(`Imported ${parsed.favorites.length} favorites`);
        onFavoritesImported();
      } catch (err) {
        setBackupMsg(err instanceof Error ? err.message : 'Import failed');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <div className="ds-toolbar" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {updatableCount > 0 && (
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-sm"
              disabled={busy}
              onClick={onUpgradeAll}
            >
              {t('updateAll')} ({updatableCount})
            </button>
          )}
          <button type="button" className="ds-btn ds-btn-sm" onClick={() => void handleExport()}>
            {t('exportBackup')}
          </button>
          <label className="ds-btn ds-btn-sm" style={{ cursor: 'pointer' }}>
            {t('importBackup')}
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </label>
        </div>
        {backupMsg && <span className="ds-badge ds-badge-accent">{backupMsg}</span>}
      </div>

      {items.length === 0 ? (
        <div className="ds-alert">{t('emptyInstalled')}</div>
      ) : (
        <div className="ds-list">
          {items.map((item) => {
            const tldr =
              lang === 'zh'
                ? item.tldrZh ?? item.tldrEn
                : lang === 'ja'
                  ? item.tldrJa ?? item.tldrEn
                  : item.tldrEn;
            return (
              <div key={item.name} className="ds-list-row">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong
                      style={{ cursor: item.catalogSlug ? 'pointer' : 'default' }}
                      onClick={() => item.catalogSlug && onOpenDetail(item.catalogSlug)}
                    >
                      {item.displayName}
                    </strong>
                    <span className="ds-badge ds-mono">
                      v{item.installedVersion ?? '?'}
                    </span>
                    <span className="ds-badge ds-mono">{item.sourceKind}</span>
                    {item.updateAvailable && item.latestVersion && (
                      <span className="ds-badge ds-badge-accent ds-mono">
                        → v{item.latestVersion}
                      </span>
                    )}
                  </div>
                  <div className="ds-card-slug ds-mono">{item.name} ({item.spec})</div>
                  {tldr && (
                    <div style={{ fontSize: 12.5, color: 'var(--ds-fg-2)', marginTop: 3 }}>
                      {tldr}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  {item.catalogSlug && (
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      onClick={() => onOpenDetail(item.catalogSlug!)}
                    >
                      {t('details')}
                    </button>
                  )}
                  {openPackage && (
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      onClick={() => openPackage(item.name)}
                    >
                      {t('manageInDsh')}
                    </button>
                  )}
                  {item.updateAvailable && !item.isSelf && (
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary ds-btn-sm"
                      disabled={busy}
                      onClick={() => onUpgrade(item.name)}
                    >
                      {t('update')}
                    </button>
                  )}
                  {item.removable && !item.isSelf && (
                    confirming === item.name ? (
                      <>
                        <button
                          type="button"
                          className="ds-btn ds-btn-danger ds-btn-sm"
                          disabled={busy}
                          onClick={() => {
                            setConfirming(null);
                            onUninstall(item.name);
                          }}
                        >
                          {t('confirmUninstall')}
                        </button>
                        <button
                          type="button"
                          className="ds-btn ds-btn-sm"
                          onClick={() => setConfirming(null)}
                        >
                          {t('cancel')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="ds-btn ds-btn-danger ds-btn-sm"
                        disabled={busy}
                        onClick={() => setConfirming(item.name)}
                      >
                        {t('uninstall')}
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
