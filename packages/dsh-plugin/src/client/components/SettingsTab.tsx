import React from 'react';
import type {
  DownloadRegion,
  ExtraCatalogConfig,
  SelfUpdateStatus,
  StoreConfig,
  StoreHealth,
  UiLang,
} from '../../shared/types.js';
import { storeApi } from '../api.js';

export interface SettingsTabProps {
  config: StoreConfig | null;
  health: StoreHealth | null;
  selfUpdate: SelfUpdateStatus | null;
  checkingUpdate: boolean;
  busy: boolean;
  lang: UiLang;
  t: (key: string) => string;
  onCheckSelfUpdate: () => void;
  onApplySelfUpdate: () => void;
  onConfigSaved: (next: StoreConfig) => void;
}

export function SettingsTab({
  config,
  health,
  selfUpdate,
  checkingUpdate,
  busy,
  lang,
  t,
  onCheckSelfUpdate,
  onApplySelfUpdate,
  onConfigSaved,
}: SettingsTabProps): React.ReactElement {
  const [registryUrl, setRegistryUrl] = React.useState(config?.registryUrl ?? '');
  const [region, setRegion] = React.useState<DownloadRegion>(config?.region ?? 'global');
  const [extraCatalogs, setExtraCatalogs] = React.useState<ExtraCatalogConfig[]>(
    config?.extraCatalogs ?? [],
  );
  const [newLabel, setNewLabel] = React.useState('');
  const [newUrl, setNewUrl] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errMsg, setErrMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!config) return;
    setRegistryUrl(config.registryUrl);
    setRegion(config.region);
    setExtraCatalogs(config.extraCatalogs);
  }, [config]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      const saved = await storeApi.saveConfig({
        registryUrl: registryUrl.trim(),
        region,
        extraCatalogs,
      });
      onConfigSaved(saved);
      setStatusMsg(t('saved'));
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save settings');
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
    setNewLabel('');
    setNewUrl('');
  };

  return (
    <div style={{ maxWidth: 680 }}>
      {errMsg && <div className="ds-alert ds-alert-err">{errMsg}</div>}
      {statusMsg && <div className="ds-alert" style={{ borderColor: 'var(--ds-ok)', color: 'var(--ds-ok)' }}>{statusMsg}</div>}

      <form className="ds-section-box" onSubmit={(e) => void handleSave(e)}>
        <div className="ds-form-group">
          <label className="ds-form-label" htmlFor="ds-reg-url">{t('registryUrlLabel')}</label>
          <input
            id="ds-reg-url"
            className="ds-input ds-mono"
            style={{ width: '100%' }}
            value={registryUrl}
            onChange={(e) => setRegistryUrl(e.target.value)}
            placeholder="http://127.0.0.1:8787"
          />
          <div className="ds-form-hint">{t('registryUrlHint')}</div>
        </div>

        <div className="ds-form-group">
          <label className="ds-form-label" htmlFor="ds-region">{t('regionLabel')}</label>
          <select
            id="ds-region"
            className="ds-select"
            value={region}
            onChange={(e) => setRegion(e.target.value === 'china' ? 'china' : 'global')}
          >
            <option value="global">{t('regionGlobal')}</option>
            <option value="china">{t('regionChina')}</option>
          </select>
        </div>

        <div className="ds-form-group">
          <div className="ds-form-label">{t('extraCatalogsTitle')}</div>
          {extraCatalogs.length > 0 && (
            <div className="ds-list" style={{ marginBottom: 10 }}>
              {extraCatalogs.map((cat) => (
                <div key={cat.id} className="ds-list-row" style={{ padding: '8px 10px' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{cat.label}</div>
                    <div className="ds-card-slug ds-mono">{cat.url}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      onClick={() =>
                        setExtraCatalogs((prev) =>
                          prev.map((c) => (c.id === cat.id ? { ...c, enabled: !c.enabled } : c)),
                        )
                      }
                    >
                      {cat.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      className="ds-btn ds-btn-danger ds-btn-sm"
                      onClick={() => setExtraCatalogs((prev) => prev.filter((c) => c.id !== cat.id))}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input
              className="ds-input"
              style={{ width: 170 }}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={t('catalogLabelPlaceholder')}
            />
            <input
              className="ds-input ds-mono"
              style={{ flex: 1, minWidth: 200 }}
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder={t('catalogUrlPlaceholder')}
            />
            <button type="button" className="ds-btn" onClick={handleAddCatalog}>
              {t('addCatalog')}
            </button>
          </div>
        </div>

        <button type="submit" className="ds-btn ds-btn-primary" disabled={saving}>
          {saving ? t('loading') : t('saveSettings')}
        </button>
      </form>

      {health && (
        <section className="ds-section-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div className="ds-section-label ds-mono" style={{ margin: 0 }}>{t('diagnosticsTitle')}</div>
            <button
              type="button"
              className="ds-btn ds-btn-sm"
              onClick={() => {
                const blob = new Blob([JSON.stringify({ health, config, exportedAt: new Date().toISOString() }, null, 2)], {
                  type: 'application/json',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `dsh-store-diagnostics-${health.profileName}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              {t('exportDiagBtn')}
            </button>
          </div>
          <table className="ds-table">
            <tbody>
              <tr>
                <td>{t('profileLabel')}</td>
                <td className="ds-mono">{health.profileName} ({health.profileDir})</td>
              </tr>
              <tr>
                <td>{t('installerModeLabel')}</td>
                <td className="ds-mono">{health.installerMode}</td>
              </tr>
              <tr>
                <td>AI Model</td>
                <td className="ds-mono">{health.aiModelLabel ?? 'local-fallback'}</td>
              </tr>
              <tr>
                <td>Restart Helper</td>
                <td className="ds-mono">{health.restartAvailable ? 'available' : health.restartBlockedReason ?? 'disabled'}</td>
              </tr>
              <tr>
                <td>Plugin Version</td>
                <td style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="ds-mono">{health.pluginName}@{health.pluginVersion}</span>
                  <button
                    type="button"
                    className="ds-btn ds-btn-sm"
                    disabled={checkingUpdate}
                    onClick={onCheckSelfUpdate}
                  >
                    {checkingUpdate
                      ? lang === 'zh' ? '检查中...' : 'Checking...'
                      : lang === 'zh' ? '检查更新' : 'Check Updates'}
                  </button>
                  {selfUpdate?.updateAvailable && selfUpdate.latestVersion ? (
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary ds-btn-sm"
                      disabled={busy}
                      onClick={onApplySelfUpdate}
                    >
                      {lang === 'zh'
                        ? `更新到 v${selfUpdate.latestVersion}`
                        : `Update to v${selfUpdate.latestVersion}`}
                    </button>
                  ) : selfUpdate && !selfUpdate.error && selfUpdate.latestVersion ? (
                    <span className="ds-badge ds-badge-ok">
                      ✓ {lang === 'zh' ? '已是最新' : 'Up to date'}
                    </span>
                  ) : null}
                </td>
              </tr>
              <tr>
                <td>Registry</td>
                <td className="ds-mono">{health.registryUrl}</td>
              </tr>
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
