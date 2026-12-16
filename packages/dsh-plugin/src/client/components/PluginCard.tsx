import React from 'react';
import { categoryLabel } from '../../shared/categories.js';
import type { CatalogItem, UiLang } from '../../shared/types.js';

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export interface PluginCardProps {
  item: CatalogItem;
  lang: UiLang;
  t: (key: string) => string;
  busy: boolean;
  aiReason?: string;
  onOpenDetail: (slug: string) => void;
  onInstall: (item: CatalogItem) => void;
  onUpgrade: (item: CatalogItem) => void;
  onToggleFavorite: (item: CatalogItem) => void;
}

export function PluginCard({
  item,
  lang,
  t,
  busy,
  aiReason,
  onOpenDetail,
  onInstall,
  onUpgrade,
  onToggleFavorite,
}: PluginCardProps): React.ReactElement {
  const [copied, setCopied] = React.useState(false);

  const tldr =
    lang === 'zh'
      ? item.tldrZh ?? item.tldrEn ?? item.description ?? ''
      : lang === 'ja'
        ? item.tldrJa ?? item.tldrEn ?? item.description ?? ''
        : item.tldrEn ?? item.description ?? '';

  const handleCopy = () => {
    void navigator.clipboard?.writeText(item.cliCommand).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <article className="ds-card">
      <div className="ds-card-head">
        <div style={{ minWidth: 0 }}>
          <h3 className="ds-card-title" onClick={() => onOpenDetail(item.slug)}>
            {item.displayName}
          </h3>
          <div className="ds-card-slug ds-mono">{item.npmName ?? item.slug}</div>
        </div>
        <button
          type="button"
          className={`ds-fav-btn ${item.favorited ? 'on' : ''}`}
          title={t('favoritesOnly')}
          onClick={() => onToggleFavorite(item)}
        >
          {item.favorited ? '★' : '☆'}
        </button>
      </div>

      {aiReason && (
        <div
          style={{
            fontSize: 12,
            padding: '6px 9px',
            borderRadius: 6,
            background: 'var(--ds-accent-soft)',
            color: 'var(--ds-accent)',
            lineHeight: 1.5,
          }}
        >
          ✨ {aiReason}
        </div>
      )}

      {tldr && <p className="ds-card-tldr">{tldr}</p>}

      <div className="ds-card-meta">
        <span className="ds-badge">{categoryLabel(item.category, lang)}</span>
        {item.latestVersion && <span className="ds-badge ds-mono">v{item.latestVersion}</span>}
        {item.hasOverview && <span className="ds-badge ds-badge-accent">{t('aiOverviewBadge')}</span>}
        {item.stars > 0 && <span className="ds-mono">★ {fmtNum(item.stars)}</span>}
        {item.weeklyDownloads > 0 && <span className="ds-mono">{fmtNum(item.weeklyDownloads)}/wk</span>}
      </div>

      <div className="ds-card-actions">
        <button
          type="button"
          className="ds-btn ds-btn-sm"
          onClick={() => onOpenDetail(item.slug)}
        >
          {t('details')}
        </button>

        <div style={{ display: 'flex', gap: 6 }}>
          {item.updateAvailable && item.npmName ? (
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-sm"
              disabled={busy}
              onClick={() => onUpgrade(item)}
            >
              {t('update')}
            </button>
          ) : item.installedVersion ? (
            <span className="ds-badge ds-badge-ok">
              ✓ {t('installed')} v{item.installedVersion}
            </span>
          ) : item.npmName || (item.owner && item.repo) ? (
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-sm"
              disabled={busy}
              onClick={() => onInstall(item)}
            >
              {t('install')}
            </button>
          ) : (
            <button
              type="button"
              className="ds-btn ds-btn-sm"
              onClick={handleCopy}
            >
              {copied ? t('copied') : t('githubManualOnly')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
