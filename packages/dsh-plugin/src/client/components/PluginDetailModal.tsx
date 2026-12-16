import React from 'react';
import { categoryLabel } from '../../shared/categories.js';
import type { PluginDetail, UiLang } from '../../shared/types.js';
import { SimpleMarkdown } from './SimpleMarkdown.tsx';

export interface PluginDetailModalProps {
  detail: PluginDetail | null;
  loading: boolean;
  error: string | null;
  lang: UiLang;
  t: (key: string) => string;
  busy: boolean;
  onClose: () => void;
  onInstall: (slugOrPkg: string) => void;
  onUpgrade: (pkgName: string) => void;
}

export function PluginDetailModal({
  detail,
  loading,
  error,
  lang,
  t,
  busy,
  onClose,
  onInstall,
  onUpgrade,
}: PluginDetailModalProps): React.ReactElement {
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [readmeTab, setReadmeTab] = React.useState<'zh-CN' | 'en' | 'ja'>(
    lang === 'zh' ? 'zh-CN' : lang === 'ja' ? 'ja' : 'en',
  );

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  };

  const overview = detail
    ? lang === 'zh'
      ? detail.overviewZh ?? detail.overviewEn
      : lang === 'ja'
        ? detail.overviewJa ?? detail.overviewEn
        : detail.overviewEn ?? detail.overviewZh
    : null;

  const tldr = detail
    ? lang === 'zh'
      ? detail.tldrZh ?? detail.tldrEn
      : lang === 'ja'
        ? detail.tldrJa ?? detail.tldrEn
        : detail.tldrEn
    : null;

  const availableReadmes: Array<{ id: 'zh-CN' | 'en' | 'ja'; label: string; content: string }> = [];
  if (detail?.readmes['zh-CN']) availableReadmes.push({ id: 'zh-CN', label: 'README (中文)', content: detail.readmes['zh-CN'] });
  if (detail?.readmes.en) availableReadmes.push({ id: 'en', label: 'README (EN)', content: detail.readmes.en });
  if (detail?.readmes.ja) availableReadmes.push({ id: 'ja', label: 'README (日本語)', content: detail.readmes.ja });

  const activeReadme =
    availableReadmes.find((r) => r.id === readmeTab) ?? availableReadmes[0] ?? null;

  const installTarget = detail ? (detail.npmName ?? (detail.owner && detail.repo ? detail.slug : null)) : null;

  return (
    <div className="ds-modal-backdrop" onClick={onClose}>
      <div className="ds-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            {detail ? (
              <>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
                  {detail.owner && <span style={{ color: 'var(--ds-muted)', fontWeight: 500 }}>{detail.owner}/</span>}
                  {detail.displayName}
                  {detail.latestVersion && (
                    <span className="ds-badge ds-badge-accent ds-mono" style={{ marginLeft: 8, verticalAlign: 'middle' }}>
                      v{detail.latestVersion}
                    </span>
                  )}
                </h2>
                {tldr && <p style={{ margin: '6px 0 0', color: 'var(--ds-fg-2)', fontSize: 13.5 }}>{tldr}</p>}
              </>
            ) : (
              <h2 style={{ margin: 0, fontSize: 18 }}>{t('details')}</h2>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {detail && !loading && (
              detail.updateAvailable && detail.npmName ? (
                <button
                  type="button"
                  className="ds-btn ds-btn-primary ds-btn-sm"
                  disabled={busy}
                  onClick={() => onUpgrade(detail.npmName!)}
                >
                  {t('update')} → v{detail.latestVersion}
                </button>
              ) : detail.installedVersion ? (
                <span className="ds-badge ds-badge-ok">✓ {t('installed')} v{detail.installedVersion}</span>
              ) : installTarget ? (
                <button
                  type="button"
                  className="ds-btn ds-btn-primary ds-btn-sm"
                  disabled={busy}
                  onClick={() => onInstall(installTarget)}
                >
                  {t('install')}
                </button>
              ) : null
            )}
            <button type="button" className="ds-btn ds-btn-sm" onClick={onClose}>
              {t('close')}
            </button>
          </div>
        </div>

        {loading && <div style={{ padding: '24px 0', color: 'var(--ds-muted)' }}>{t('loading')}</div>}
        {error && <div className="ds-alert ds-alert-err" style={{ marginTop: 12 }}>{error}</div>}

        {detail && !loading && (
          <>
            {/* Spec Bar */}
            <div className="ds-spec-row">
              <span><strong>★</strong> <span className="ds-mono">{detail.stars}</span></span>
              {detail.weeklyDownloads > 0 && (
                <span>DL/wk: <span className="ds-mono">{detail.weeklyDownloads}</span></span>
              )}
              <span>{categoryLabel(detail.category, lang)}</span>
              {detail.npmName && <span>npm: <code className="ds-mono">{detail.npmName}</code></span>}
              {detail.harnessCompat && <span>DSH: <code className="ds-mono">{detail.harnessCompat}</code></span>}
              {detail.license && <span className="ds-mono">{detail.license}</span>}
              {detail.repoUrl && (
                <a
                  href={detail.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--ds-accent)', textDecoration: 'none' }}
                >
                  GitHub ↗
                </a>
              )}
            </div>

            {/* Static Permission & Risk Audit */}
            {detail.permissions && (
              <div
                className="ds-section-box"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  marginBottom: 12,
                }}
              >
                <span
                  className={`ds-badge ${
                    detail.permissions.riskLevel === 'high'
                      ? 'ds-badge-danger'
                      : detail.permissions.riskLevel === 'medium'
                        ? 'ds-badge-warn'
                        : 'ds-badge-ok'
                  }`}
                >
                  {detail.permissions.riskLevel === 'high'
                    ? lang === 'zh' ? '高风险 · 含构建脚本/命令执行' : 'High · Build scripts / Commands'
                    : detail.permissions.riskLevel === 'medium'
                      ? lang === 'zh' ? '中等 · 读写与网络交互' : 'Medium · Files & Network'
                      : lang === 'zh' ? '低风险 · 常规扩展' : 'Low · Standard plugin'}
                </span>
                {detail.permissions.hasBuildScripts && (
                  <span className="ds-badge ds-badge-danger">
                    ⚠ {lang === 'zh' ? '含构建脚本' : 'Build scripts'}
                  </span>
                )}
                {detail.permissions.runsCommands && (
                  <span className="ds-badge">⚡ {lang === 'zh' ? '执行命令' : 'Commands'}</span>
                )}
                {detail.permissions.readsFiles && (
                  <span className="ds-badge">📁 {lang === 'zh' ? '读写文件' : 'Files'}</span>
                )}
                {detail.permissions.networkAccess && (
                  <span className="ds-badge">🌐 {lang === 'zh' ? '联网访问' : 'Network'}</span>
                )}
                {detail.permissions.notes.length > 0 && (
                  <span style={{ fontSize: 12, color: 'var(--ds-muted)' }}>
                    {detail.permissions.notes[0]}
                  </span>
                )}
              </div>
            )}

            {/* Prominent Install Panel (Top Priority) */}
            <div className="ds-install-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <strong style={{ fontSize: 14 }}>{t('installCommandTitle')}</strong>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {detail.updateAvailable && detail.npmName ? (
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary"
                      disabled={busy}
                      onClick={() => onUpgrade(detail.npmName!)}
                    >
                      {t('update')} → v{detail.latestVersion}
                    </button>
                  ) : detail.installedVersion ? (
                    <span className="ds-badge ds-badge-ok">✓ {t('installed')} v{detail.installedVersion}</span>
                  ) : installTarget ? (
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary"
                      disabled={busy}
                      onClick={() => onInstall(installTarget)}
                    >
                      {t('install')}
                    </button>
                  ) : null}
                </div>
              </div>

              {detail.npmInstallCmd && (
                <div style={{ marginTop: 10 }}>
                  <div className="ds-mono" style={{ fontSize: 11.5, color: 'var(--ds-muted)' }}>{t('fromNpm')}</div>
                  <div className="ds-cmd-bar">
                    <code className="ds-cmd-code">$ {detail.npmInstallCmd}</code>
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary ds-btn-sm"
                      onClick={() => copyText('npm', detail.npmInstallCmd!)}
                    >
                      {copiedKey === 'npm' ? t('copied') : t('copyCmd')}
                    </button>
                  </div>
                </div>
              )}

              {detail.githubInstallCmd && (
                <div style={{ marginTop: 10 }}>
                  <div className="ds-mono" style={{ fontSize: 11.5, color: 'var(--ds-muted)' }}>{t('fromGithub')}</div>
                  <div className="ds-cmd-bar">
                    <code className="ds-cmd-code">$ {detail.githubInstallCmd}</code>
                    <button
                      type="button"
                      className="ds-btn ds-btn-sm"
                      onClick={() => copyText('gh', detail.githubInstallCmd!)}
                    >
                      {copiedKey === 'gh' ? t('copied') : t('copyCmd')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* AI Project Overview */}
            {overview && (
              <section className="ds-section-box ds-overview-box">
                <div className="ds-section-label ds-mono">{t('overviewTitle')}</div>
                <SimpleMarkdown content={overview} />
              </section>
            )}

            {/* README directly below AI Overview */}
            {activeReadme && (
              <section className="ds-section-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
                  <span className="ds-section-label ds-mono" style={{ margin: 0 }}>{t('readmeTitle')}</span>
                  {availableReadmes.length > 1 && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      {availableReadmes.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          className={`ds-btn ds-btn-sm ${activeReadme.id === r.id ? 'ds-btn-primary' : ''}`}
                          onClick={() => setReadmeTab(r.id)}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{ maxHeight: 380, overflowY: 'auto' }}>
                  <SimpleMarkdown content={activeReadme.content} />
                </div>
              </section>
            )}

            {/* Collapsible Bottom Sections: Capabilities, Config, Versions */}
            {detail.capabilities.length > 0 && (
              <details className="ds-fold">
                <summary className="ds-mono">
                  <span>{t('capabilitiesTitle')}</span>
                  <span>{detail.capabilities.length}</span>
                </summary>
                <div className="ds-fold-body">
                  <table className="ds-table">
                    <tbody>
                      {detail.capabilities.map((c) => (
                        <tr key={c.toolName}>
                          <td className="ds-mono" style={{ color: 'var(--ds-accent)' }}>{c.toolName}</td>
                          <td>{lang === 'zh' ? c.descZh : c.descEn}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}

            {detail.configSchema.length > 0 && (
              <details className="ds-fold">
                <summary className="ds-mono">
                  <span>{t('configSchemaTitle')}</span>
                  <span>{detail.configSchema.length}</span>
                </summary>
                <div className="ds-fold-body">
                  <table className="ds-table">
                    <thead>
                      <tr>
                        <th>Key</th>
                        <th>Required</th>
                        <th>Default</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.configSchema.map((c) => (
                        <tr key={c.key}>
                          <td className="ds-mono">{c.key}</td>
                          <td>{c.required ? 'Yes' : 'No'}</td>
                          <td className="ds-mono">{c.defaultValue ?? '—'}</td>
                          <td>{c.description || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}

            {detail.versions.length > 0 && (
              <details className="ds-fold">
                <summary className="ds-mono">
                  <span>{t('versionsTitle')}</span>
                  <span>{detail.versions.length}</span>
                </summary>
                <div className="ds-fold-body">
                  <table className="ds-table">
                    <thead>
                      <tr>
                        <th>Version</th>
                        <th>DSH Compat</th>
                        <th>Runtime</th>
                        <th>Published</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.versions.map((v) => (
                        <tr key={v.version}>
                          <td className="ds-mono">v{v.version}</td>
                          <td className="ds-mono">{v.harnessCompat ?? '—'}</td>
                          <td>{v.runtime}</td>
                          <td className="ds-mono">
                            {v.publishedAt ? new Date(v.publishedAt * 1000).toISOString().slice(0, 10) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
}
