import React from 'react';
import type { CatalogItem, UiLang } from '../../shared/types.js';
import { PluginCard } from './PluginCard.tsx';

export interface RegisteredThemeInfo {
  id: string;
  colorScheme: 'light' | 'dark';
}

export interface ThemesTabProps {
  lang: UiLang;
  t: (key: string) => string;
  busy: boolean;
  themePreference?: string;
  activeThemeId?: string;
  registeredThemes?: readonly RegisteredThemeInfo[];
  onSelectTheme?: (id: string) => void;
  communityThemes: CatalogItem[];
  loadingCommunity: boolean;
  onOpenDetail: (slug: string) => void;
  onInstall: (item: CatalogItem) => void;
  onUpgrade: (item: CatalogItem) => void;
  onToggleFavorite: (item: CatalogItem) => void;
}

export function ThemesTab({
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
  onToggleFavorite,
}: ThemesTabProps): React.ReactElement {
  const isZh = lang === 'zh';
  const liveOptions: Array<{ id: string; label: string; scheme: string }> = [
    { id: 'system', label: isZh ? '跟随系统 (System)' : 'System', scheme: 'auto' },
    ...registeredThemes.map((th) => ({
      id: th.id,
      label:
        th.id === 'light'
          ? isZh
            ? '浅色默认 (Light)'
            : 'Light'
          : th.id === 'dark'
            ? isZh
              ? '深色默认 (Dark)'
              : 'Dark'
            : th.id,
      scheme: th.colorScheme,
    })),
  ];

  return (
    <div>
      {/* 1. Live Instant Theme Switcher (Zero Restart) */}
      <section className="ds-section-box" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
          <div>
            <div className="ds-section-label" style={{ margin: 0 }}>
              {isZh ? '已载入主题 · 免重启一键切换' : 'Loaded Themes · Instant Live Switch'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ds-muted)', marginTop: 3 }}>
              {isZh
                ? '主题之间自动互斥，切换后立即生效并在重启后保留。'
                : 'Mutually exclusive live switching — applies immediately with no restart.'}
            </div>
          </div>
          {activeThemeId && (
            <span className="ds-badge ds-badge-accent ds-mono">
              {isZh ? `当前: ${themePreference ?? activeThemeId}` : `Active: ${themePreference ?? activeThemeId}`}
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
          {liveOptions.map((opt) => {
            const isActive = themePreference === opt.id || (themePreference !== 'system' && activeThemeId === opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                className={`ds-card`}
                style={{
                  textAlign: 'left',
                  cursor: onSelectTheme ? 'pointer' : 'default',
                  padding: '12px 14px',
                  borderColor: isActive ? 'var(--ds-accent)' : undefined,
                  background: isActive ? 'var(--ds-accent-soft)' : undefined,
                }}
                disabled={!onSelectTheme}
                onClick={() => onSelectTheme?.(opt.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: 13 }}>{opt.label}</strong>
                  {isActive && <span className="ds-badge ds-badge-ok">✓</span>}
                </div>
                <div className="ds-mono" style={{ fontSize: 11, color: 'var(--ds-muted)', marginTop: 4 }}>
                  {opt.scheme}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Community Themes from Catalog */}
      <div className="ds-section-label" style={{ marginBottom: 10 }}>
        {isZh ? `社区主题商店 (${communityThemes.length})` : `Community Theme Store (${communityThemes.length})`}
      </div>
      {loadingCommunity ? (
        <div style={{ padding: '24px 0', color: 'var(--ds-muted)' }}>{t('loading')}</div>
      ) : communityThemes.length === 0 ? (
        <div className="ds-alert">{isZh ? '暂无社区主题插件。' : 'No community theme plugins found.'}</div>
      ) : (
        <div className="ds-grid">
          {communityThemes.map((item) => (
            <PluginCard
              key={item.id}
              item={item}
              lang={lang}
              t={t}
              busy={busy}
              onOpenDetail={onOpenDetail}
              onInstall={onInstall}
              onUpgrade={onUpgrade}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
