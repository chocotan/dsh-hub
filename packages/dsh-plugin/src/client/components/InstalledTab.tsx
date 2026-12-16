import React from 'react';
import type { BackupValidationResult, InstalledPlugin, TaskState, UiLang } from '../../shared/types.js';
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
  onTaskStarted?: (task: TaskState) => void;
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
  onTaskStarted,
}: InstalledTabProps): React.ReactElement {
  const [confirming, setConfirming] = React.useState<string | null>(null);
  const [backupMsg, setBackupMsg] = React.useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = React.useState<{
    raw: unknown;
    report: BackupValidationResult;
  } | null>(null);
  const [showCloud, setShowCloud] = React.useState(false);
  const [cloudProvider, setCloudProvider] = React.useState<'webdav' | 'gist'>('webdav');
  const [webdavUrl, setWebdavUrl] = React.useState('');
  const [webdavUser, setWebdavUser] = React.useState('');
  const [webdavPass, setWebdavPass] = React.useState('');
  const [gistToken, setGistToken] = React.useState('');
  const [gistId, setGistId] = React.useState('');
  const [cloudBusy, setCloudBusy] = React.useState(false);
  const isZh = lang === 'zh';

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
        const parsed = JSON.parse(String(reader.result ?? '')) as unknown;
        const report = await storeApi.validateBackup(parsed);
        if (!report.valid) {
          setBackupMsg(report.errors.join('; ') || 'Invalid backup');
          return;
        }
        setPendingRestore({ raw: parsed, report });
      } catch (err) {
        setBackupMsg(err instanceof Error ? err.message : 'Import validation failed');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async (installMissing: boolean) => {
    if (!pendingRestore) return;
    try {
      const res = await storeApi.restoreBackup(pendingRestore.raw, installMissing);
      setPendingRestore(null);
      if (installMissing && res.task.status === 'running') {
        onTaskStarted?.(res.task);
      }
      setBackupMsg(
        isZh
          ? `已恢复 ${res.favorites.length} 个收藏${installMissing && res.validation.missingInstallable.length > 0 ? '，已开始安装缺失插件' : ''}`
          : `Restored ${res.favorites.length} favorites`,
      );
      onFavoritesImported();
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Restore failed');
    }
  };

  const handleCloudSync = async (action: 'push' | 'pull') => {
    setCloudBusy(true);
    setBackupMsg(null);
    try {
      const res = await storeApi.cloudSyncBackup(
        cloudProvider === 'webdav'
          ? { provider: 'webdav', action, url: webdavUrl, username: webdavUser, password: webdavPass }
          : { provider: 'gist', action, token: gistToken, gistId },
      );
      if (res.gistId && !gistId) setGistId(res.gistId);
      if (action === 'pull' && res.backup) {
        const report = await storeApi.validateBackup(res.backup);
        setPendingRestore({ raw: res.backup, report });
        setBackupMsg(isZh ? '已拉取云端备份，请确认恢复。' : 'Pulled cloud backup — review below.');
      } else {
        setBackupMsg(isZh ? `云端备份推送成功${res.gistId ? ` (Gist: ${res.gistId})` : ''}` : 'Cloud backup pushed.');
      }
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Cloud sync failed');
    } finally {
      setCloudBusy(false);
    }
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
          <button
            type="button"
            className={`ds-btn ds-btn-sm ${showCloud ? 'ds-btn-primary' : ''}`}
            onClick={() => setShowCloud((v) => !v)}
          >
            ☁️ {t('cloudBackupBtn')}
          </button>
        </div>
        {backupMsg && <span className="ds-badge ds-badge-accent">{backupMsg}</span>}
      </div>

      {pendingRestore && (
        <div className="ds-section-box" style={{ marginBottom: 14 }}>
          <div className="ds-section-label">
            {isZh ? '恢复前校验通过 · 请确认操作' : 'Backup Validated · Confirm Restore'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ds-fg-2)', marginBottom: 10 }}>
            {isZh
              ? `收藏 ${pendingRestore.report.favoritesCount} 项 · 已安装 ${pendingRestore.report.alreadyInstalled.length} 款 · 可补装缺失插件 ${pendingRestore.report.missingInstallable.length} 款`
              : `${pendingRestore.report.favoritesCount} favorites · ${pendingRestore.report.alreadyInstalled.length} installed · ${pendingRestore.report.missingInstallable.length} installable missing plugins`}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-sm"
              onClick={() => void handleConfirmRestore(false)}
            >
              {isZh ? '仅恢复收藏夹' : 'Restore Favorites Only'}
            </button>
            {pendingRestore.report.missingInstallable.length > 0 && (
              <button
                type="button"
                className="ds-btn ds-btn-sm"
                disabled={busy}
                onClick={() => void handleConfirmRestore(true)}
              >
                {isZh ? '恢复收藏并安装首个缺失插件' : 'Restore & Install First Missing'}
              </button>
            )}
            <button
              type="button"
              className="ds-btn ds-btn-sm"
              onClick={() => setPendingRestore(null)}
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      )}

      {showCloud && (
        <div className="ds-section-box" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 13 }}>{t('cloudBackupBtn')}</strong>
            <select
              className="ds-select"
              value={cloudProvider}
              onChange={(e) => setCloudProvider(e.target.value === 'gist' ? 'gist' : 'webdav')}
            >
              <option value="webdav">WebDAV</option>
              <option value="gist">GitHub Private Gist</option>
            </select>
          </div>
          {cloudProvider === 'webdav' ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <input
                className="ds-input ds-mono"
                style={{ flex: 2, minWidth: 220 }}
                value={webdavUrl}
                onChange={(e) => setWebdavUrl(e.target.value)}
                placeholder="https://dav.example.com/dsh-backup.json"
              />
              <input
                className="ds-input"
                style={{ width: 120 }}
                value={webdavUser}
                onChange={(e) => setWebdavUser(e.target.value)}
                placeholder={isZh ? '用户名（可选）' : 'Username'}
              />
              <input
                type="password"
                className="ds-input"
                style={{ width: 120 }}
                value={webdavPass}
                onChange={(e) => setWebdavPass(e.target.value)}
                placeholder={isZh ? '密码（可选）' : 'Password'}
              />
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <input
                type="password"
                className="ds-input ds-mono"
                style={{ flex: 1, minWidth: 220 }}
                value={gistToken}
                onChange={(e) => setGistToken(e.target.value)}
                placeholder="GitHub PAT (gist scope)"
              />
              <input
                className="ds-input ds-mono"
                style={{ width: 220 }}
                value={gistId}
                onChange={(e) => setGistId(e.target.value)}
                placeholder={isZh ? 'Gist ID（新建留空）' : 'Gist ID (blank to create)'}
              />
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-sm"
              disabled={cloudBusy}
              onClick={() => void handleCloudSync('push')}
            >
              {isZh ? '推送备份到云端' : 'Push Backup'}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-sm"
              disabled={cloudBusy}
              onClick={() => void handleCloudSync('pull')}
            >
              {isZh ? '从云端拉取并校验' : 'Pull & Validate'}
            </button>
          </div>
        </div>
      )}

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
