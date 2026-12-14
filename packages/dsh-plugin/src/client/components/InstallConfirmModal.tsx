import React from 'react';
import type { CatalogItem, PermissionAudit, UiLang } from '../../shared/types.js';
import { storeApi } from '../api.js';

export interface InstallConfirmModalProps {
  item: CatalogItem;
  lang: UiLang;
  t: (key: string) => string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}

export function InstallConfirmModal({
  item,
  lang,
  t,
  busy,
  onCancel,
  onConfirm,
}: InstallConfirmModalProps): React.ReactElement {
  const isZh = lang === 'zh';
  const [audit, setAudit] = React.useState<PermissionAudit | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    void storeApi
      .getPluginDetail(item.slug)
      .then((detail) => {
        if (alive) setAudit(detail.permissions ?? null);
      })
      .catch(() => {
        // fallback gracefully
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [item.slug]);

  const riskLabel = (level: PermissionAudit['riskLevel']) => {
    if (level === 'high') return isZh ? '高风险 · 含构建脚本/命令执行' : 'High · Build scripts / Commands';
    if (level === 'medium') return isZh ? '中等 · 读写与网络交互' : 'Medium · Files & Network';
    return isZh ? '低风险 · 常规扩展' : 'Low · Standard plugin';
  };

  return (
    <div className="ds-modal-backdrop" onClick={onCancel}>
      <div className="ds-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
            {isZh ? `确认安装 ${item.displayName}` : `Confirm Install: ${item.displayName}`}
          </h2>
          <button type="button" className="ds-btn ds-btn-sm" onClick={onCancel}>
            {t('close')}
          </button>
        </div>

        <div className="ds-mono" style={{ fontSize: 12, color: 'var(--ds-muted)', marginTop: 6 }}>
          {item.npmName ? `npm: ${item.npmName}` : `github: ${item.slug}`}
          {item.latestVersion ? ` · v${item.latestVersion}` : ''}
        </div>

        <div className="ds-section-box" style={{ marginTop: 14 }}>
          <div className="ds-section-label">
            {isZh ? '装前安全与权限静态扫描' : 'Pre-Install Permission & Safety Scan'}
          </div>
          {loading ? (
            <div style={{ fontSize: 12.5, color: 'var(--ds-muted)' }}>
              {isZh ? '正在扫描包清单与权限声明...' : 'Scanning package metadata & permissions...'}
            </div>
          ) : audit ? (
            <>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                <span
                  className={`ds-badge ${
                    audit.riskLevel === 'low'
                      ? 'ds-badge-ok'
                      : audit.riskLevel === 'high'
                        ? 'ds-badge-danger'
                        : 'ds-badge-accent'
                  }`}
                >
                  {riskLabel(audit.riskLevel)}
                </span>
                <span className="ds-badge">
                  {isZh ? '读写文件' : 'Files'}: {audit.readsFiles ? '✓' : '—'}
                </span>
                <span className="ds-badge">
                  {isZh ? '联网访问' : 'Network'}: {audit.networkAccess ? '✓' : '—'}
                </span>
                <span className="ds-badge">
                  {isZh ? '执行命令' : 'Commands'}: {audit.runsCommands ? '✓' : '—'}
                </span>
                <span className="ds-badge">
                  {isZh ? '构建脚本' : 'Build scripts'}: {audit.hasBuildScripts ? '⚠' : isZh ? '无' : 'None'}
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--ds-fg-2)', lineHeight: 1.6 }}>
                {audit.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </>
          ) : (
            <div style={{ fontSize: 12.5, color: 'var(--ds-fg-2)' }}>
              {isZh
                ? '默认禁用未经授权的 pnpm 构建脚本（allowBuilds），安装过程可随时取消。'
                : 'Untrusted pnpm build scripts remain blocked by default.'}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" className="ds-btn" onClick={onCancel}>
            {t('cancel')}
          </button>
          <button
            type="button"
            className="ds-btn ds-btn-primary"
            disabled={busy}
            onClick={() => onConfirm(item.npmName ?? item.slug)}
          >
            {isZh ? '确认安装' : 'Install Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
