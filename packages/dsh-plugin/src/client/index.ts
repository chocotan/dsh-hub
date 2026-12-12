import React from 'react';
import { StoreErrorBoundary } from './components/ErrorBoundary.tsx';
import { StoreApp } from './components/StoreApp.tsx';
import { en, ja, normalizeLang, zh } from './locales.js';
import { mountStoreStyles } from './styles.js';

const NS = 'dsh-store';

interface ThemeSnapshot {
  active?: { colorScheme?: string };
}

interface ThemeServiceLike {
  getTheme(): ThemeSnapshot | null;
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

interface StoreClientContext {
  effect(callback: () => (() => void) | void, label?: string): void;
  on(event: string, callback: () => void): () => void;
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
  const readScheme = (): 'dark' | 'light' =>
    ctx.theme.getTheme()?.active?.colorScheme === 'light' ? 'light' : 'dark';

  const [lang, setLang] = React.useState(readLang);
  const [scheme, setScheme] = React.useState<'dark' | 'light'>(readScheme);

  React.useEffect(() => {
    const offLocale = ctx.locale.subscribe(() => setLang(readLang()));
    const offTheme = ctx.on('theme/change', () => setScheme(readScheme()));
    return () => {
      if (typeof offLocale === 'function') offLocale();
      if (typeof offTheme === 'function') offTheme();
    };
  }, [ctx]);

  return React.createElement(
    StoreErrorBoundary,
    null,
    React.createElement(StoreApp, {
      lang,
      colorScheme: scheme,
      openPackage,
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

    const t = ctx.locale.bind(NS);

    // 1. Primary seat on DSH 0.2.1+ Plugins page beside "Installed" & "Discover"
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

    // 2. Settings dialog section + matching icon (DSH 0.1.7+ & 0.2.2+)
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
