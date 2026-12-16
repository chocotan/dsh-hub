import React from 'react';
import { StoreErrorBoundary } from './components/ErrorBoundary.tsx';
import { StoreApp } from './components/StoreApp.tsx';
import { en, ja, normalizeLang, zh } from './locales.js';
import { mountStoreStyles } from './styles.js';

const NS = 'dsh-store';
const DEEP_LINK_EVENT = 'dsh-store:deep-link-install';

const MAIN_SCROLLPORT_STYLE: React.CSSProperties = {
  flex: '1 1 0%',
  height: '100%',
  maxHeight: '100%',
  width: '100%',
  minHeight: 0,
  minWidth: 0,
  overflowY: 'auto',
  overflowX: 'hidden',
  overscrollBehavior: 'contain',
  boxSizing: 'border-box',
};

interface LayoutServiceLike {
  selectPanel?(id: string): void;
}

function parseDeepLinkInstallHash(hash: string): string | null {
  const m = /dsh-plugin-install=([^&]+)/i.exec(hash || '');
  if (!m || !m[1]) return null;
  try {
    const decoded = decodeURIComponent(m[1]).trim();
    return decoded.length > 0 && decoded.length <= 200 ? decoded : null;
  } catch {
    return null;
  }
}

interface ThemeEntry {
  id: string;
  colorScheme: 'light' | 'dark';
  tokens?: Record<string, string>;
}

interface ThemeSnapshot {
  preference?: string;
  active?: ThemeEntry;
  themes?: readonly ThemeEntry[];
}

interface ThemeServiceLike {
  getTheme(): ThemeSnapshot | null;
  setTheme?(id: string): void;
}

interface LocaleServiceLike {
  register(
    namespace: string,
    dicts: { zh: Record<string, string>; en: Record<string, string>; ja?: Record<string, string> },
  ): (() => void) | void;
  bind(namespace: string): (key: string) => string;
  subscribe(callback: () => void): () => void;
  getSnapshot(): { active?: string };
}

interface SlotsServiceLike {
  inject(slot: string, register: () => unknown): void;
  register(meta: Record<string, unknown>, render: (props?: Record<string, unknown>) => unknown): unknown;
}

interface PluginNavLike {
  openBundle?(pkgName: string): void;
}

interface StoreClientContext {
  effect(callback: () => (() => void) | void, label?: string): void;
  on(event: string, callback: () => void): () => void;
  get?(name: string): unknown;
  locale: LocaleServiceLike;
  slots: SlotsServiceLike;
  theme: ThemeServiceLike;
}

function StoreIcon({ size = 16 }: { size?: number }): React.ReactElement {
  return React.createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
    React.createElement('path', { d: 'M12 2 2 7l10 5 10-5-10-5Z' }),
    React.createElement('path', { d: 'm2 17 10 5 10-5' }),
    React.createElement('path', { d: 'm2 12 10 5 10-5' }),
  );
}

function ReactiveStoreRoot({
  ctx,
  openPackage,
}: {
  ctx: StoreClientContext;
  openPackage?: (pkgName: string) => void;
}): React.ReactElement {
  const readLang = () => normalizeLang(ctx.locale.getSnapshot()?.active);
  const readThemeState = () => {
    const snap = ctx.theme.getTheme();
    return {
      scheme: (snap?.active?.colorScheme === 'light' ? 'light' : 'dark') as 'dark' | 'light',
      preference: snap?.preference ?? snap?.active?.id ?? 'system',
      activeId: snap?.active?.id ?? 'light',
      themes: Array.isArray(snap?.themes) ? snap!.themes.map((t) => ({ id: t.id, colorScheme: t.colorScheme })) : [],
    };
  };

  const [lang, setLang] = React.useState(readLang);
  const [themeState, setThemeState] = React.useState(readThemeState);

  React.useEffect(() => {
    const offLocale = ctx.locale.subscribe(() => setLang(readLang()));
    const offTheme = ctx.on('theme/change', () => setThemeState(readThemeState()));
    return () => {
      if (typeof offLocale === 'function') offLocale();
      if (typeof offTheme === 'function') offTheme();
    };
  }, [ctx]);

  const handleOpenPackage = React.useMemo(() => {
    if (openPackage) return openPackage;
    const nav = ctx.get?.('pluginNavigation') as PluginNavLike | undefined;
    return typeof nav?.openBundle === 'function' ? (pkg: string) => nav.openBundle!(pkg) : undefined;
  }, [ctx, openPackage]);

  const handleSelectTheme = React.useCallback(
    (id: string) => {
      try {
        ctx.theme.setTheme?.(id);
        setThemeState(readThemeState());
      } catch {
        // ignore unregistered theme id
      }
    },
    [ctx],
  );

  return React.createElement(
    StoreErrorBoundary,
    null,
    React.createElement(StoreApp, {
      lang,
      colorScheme: themeState.scheme,
      openPackage: handleOpenPackage,
      themePreference: themeState.preference,
      activeThemeId: themeState.activeId,
      registeredThemes: themeState.themes,
      onSelectTheme: typeof ctx.theme.setTheme === 'function' ? handleSelectTheme : undefined,
    }),
  );
}

export const name = 'dsh-store';
export const inject = ['slots', 'locale', 'theme'];

export function apply(ctx: StoreClientContext): void {
  try {
    // P0-6: Every registration & style mount is owned by ctx.effect so HMR reloads cleanly
    ctx.effect(() => mountStoreStyles(), 'dsh-store: styles');
    ctx.effect(() => ctx.locale.register(NS, { zh, en, ja }), 'dsh-store: locale');

    // Web -> Local DSH one-click install deep link (`#dsh-plugin-install=<slug-or-pkg>`)
    ctx.effect(() => {
      if (typeof window === 'undefined') return () => {};
      const dispatchDeepLink = () => {
        const target = parseDeepLinkInstallHash(window.location.hash);
        if (!target) return;
        try {
          (window as unknown as Record<string, unknown>).__DSH_STORE_PENDING_INSTALL__ = target;
          const layout = ctx.get?.('layout') as LayoutServiceLike | undefined;
          layout?.selectPanel?.(NS);
          window.dispatchEvent(new CustomEvent(DEEP_LINK_EVENT, { detail: { target } }));
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch {
          // ignore
        }
      };
      dispatchDeepLink();
      window.addEventListener('hashchange', dispatchDeepLink);
      return () => window.removeEventListener('hashchange', dispatchDeepLink);
    }, 'dsh-store: deep-link-install');

    const t = ctx.locale.bind(NS);

    // 1. Primary left-sidebar panel entry + main view (one-click direct access from anywhere in DSH)
    // DSH's `main` slot viewport is `height: 100%; overflow: hidden;`, so we own a full-viewport scroller here.
    ctx.slots.inject('main', () =>
      ctx.slots.register(
        {
          name: 'main',
          key: NS,
          locale: NS,
        },
        () =>
          React.createElement(
            'div',
            {
              className: 'ds-main-scrollport',
              'data-dsh-store-scrollport': '1',
              style: MAIN_SCROLLPORT_STYLE,
            },
            React.createElement(ReactiveStoreRoot, { ctx }),
          ),
      ),
    );

    ctx.slots.inject('sidebar.panellist', () =>
      ctx.slots.register(
        {
          name: 'sidebar.panellist',
          id: NS,
          order: 5,
          label: () => t('nav'),
          locale: NS,
        },
        (ownerProps: Record<string, unknown> = {}) =>
          React.createElement(StoreIcon, {
            size: typeof ownerProps.size === 'number' ? ownerProps.size : 16,
          }),
      ),
    );

    // 2. Seat on DSH 0.2.1+ Plugins page beside "Installed" & "Discover"
    ctx.slots.inject('plugins.tab', () =>
      ctx.slots.register(
        {
          name: 'plugins.tab',
          id: NS,
          order: 10,
          label: () => t('nav'),
          locale: NS,
        },
        (ownerProps: Record<string, unknown> = {}) =>
          React.createElement(ReactiveStoreRoot, {
            ctx,
            openPackage:
              typeof ownerProps.openPackage === 'function'
                ? (ownerProps.openPackage as (pkg: string) => void)
                : undefined,
          }),
      ),
    );

    // 3. Settings dialog section + matching icon (DSH 0.1.7+ & 0.2.2+)
    ctx.slots.inject('settings.section.icon', () =>
      ctx.slots.register(
        {
          name: 'settings.section.icon',
          id: NS,
        },
        (ownerProps: Record<string, unknown> = {}) =>
          React.createElement(StoreIcon, {
            size: typeof ownerProps.size === 'number' ? ownerProps.size : 16,
          }),
      ),
    );

    ctx.slots.inject('settings.section', () =>
      ctx.slots.register(
        {
          name: 'settings.section',
          id: NS,
          order: 45,
          label: () => t('nav'),
          locale: NS,
        },
        () => React.createElement(ReactiveStoreRoot, { ctx }),
      ),
    );
  } catch (err) {
    console.error('[dsh-store] client mount failed (host shell unaffected):', err);
  }
}
