import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { PluginAiAdvisor, type HostDefaultModelLike, type HostLlmLike } from './ai/recommender.js';
import { registerFindPluginIntegrations } from './commands/find-plugin.js';
import { TaskCoordinator } from './installer/coordinator.js';
import { DshCliInstallerStrategy } from './installer/dsh-cli.js';
import {
  NativePluginManagerStrategy,
  type HostEventBusLike,
  type NativePluginManagerLike,
} from './installer/plugin-manager.js';
import type { PluginManagerInventoryLike } from './profile/inventory.js';
import {
  resolveActiveProfile,
  type DesktopProfilesLike,
  type ProfileContextLike,
} from './profile/profile-resolver.js';
import { StoreStateManager } from './profile/state-store.js';
import { RegistryService } from './registry/service.js';
import { buildStoreRoutes, type WebServerLike } from './routes/router.js';
import { createHostAuthGate, type HostConnectionLike } from './security/auth-gate.js';

export const name = 'dsh-store';

export interface Config {
  profile?: string;
  registryUrl?: string;
  allowInsecurePrivateRegistry?: boolean;
  allowRestart?: boolean;
  findPluginCommand?: boolean;
}

const valueOf = <T>(field: T | undefined): T | undefined =>
  typeof (field as { get?: unknown } | undefined)?.get === 'function'
    ? (field as unknown as { get(): T }).get()
    : field;

export const Config = z
  .object({
    profile: z.string().loose(),
    registryUrl: z.string().loose(),
    allowInsecurePrivateRegistry: z.boolean().loose(),
    allowRestart: z.boolean().loose(),
    findPluginCommand: z.boolean().loose(),
  })
  .loose();

function readSelfVersion(): string {
  try {
    const dir = dirname(fileURLToPath(import.meta.url));
    const pkgPath = resolve(dir, '../../package.json');
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string };
    return pkg.version ?? '0.1.0';
  } catch {
    return '0.1.0';
  }
}

interface EffectContext {
  webServer?: WebServerLike;
  get(name: string): unknown;
  effect(callback: () => (() => void) | void, label?: string): void;
}

/**
 * DeepSeek Harness Cordis plugin entry for `dsh-store-plugin`.
 *
 * Key lifecycle guarantees (verified against @deepseek-ai/dsh@0.2.2-rc.5):
 * - Subscribes to `connection` via `ctx.inject(['connection'])` (fail-closed until mounted).
 * - Registers every HTTP route via `webCtx.effect(() => webCtx.webServer.register(...))`
 *   so HMR / webServer reprovisioning cleanly disposes routes with zero duplicates.
 * - Prefers native `ctx.pluginManager` (Strategy A) and falls back to `dsh plugin` CLI (Strategy B).
 */
export function apply(ctx: Context, config: Config = {}): void {
  const pluginVersion = readSelfVersion();
  const configProfile = valueOf(config.profile);
  const configRegistryUrl = valueOf(config.registryUrl);
  const allowInsecurePrivateRegistry = valueOf(config.allowInsecurePrivateRegistry) === true;
  const allowRestart = valueOf(config.allowRestart) !== false;
  const findPluginCommand = valueOf(config.findPluginCommand) !== false;

  const getProfile = () =>
    resolveActiveProfile({
      profileContext: ctx.get('profileContext') as ProfileContextLike | undefined,
      desktopProfiles: ctx.get('desktopProfiles') as DesktopProfilesLike | undefined,
      configProfile,
    });

  const getPluginManager = () =>
    ctx.get('pluginManager') as (NativePluginManagerLike & PluginManagerInventoryLike) | undefined;

  // Subscribe to 'connection' (DSH 0.1.x–0.2.x) AND optionally ['connection', 'connection.authentication']
  // (DSH 0.3.0+, where HostConnectionService.admit reads `this.authentication` through the caller's Cordis proxy).
  let activeConnection: HostConnectionLike | undefined;
  let activeAuthConnection: HostConnectionLike | undefined;
  ctx.inject(['connection'], (connCtx) => {
    const conn = connCtx.get('connection') as HostConnectionLike | undefined;
    activeConnection = conn;
    (connCtx as unknown as EffectContext).effect(() => {
      return () => {
        if (activeConnection === conn) activeConnection = undefined;
      };
    }, 'dsh-store: connection gate');
  });
  ctx.inject(['connection', 'connection.authentication'], (authConnCtx) => {
    const conn = authConnCtx.get('connection') as HostConnectionLike | undefined;
    activeAuthConnection = conn;
    (authConnCtx as unknown as EffectContext).effect(() => {
      return () => {
        if (activeAuthConnection === conn) activeAuthConnection = undefined;
      };
    }, 'dsh-store: connection.authentication gate');
  });

  const authGate = createHostAuthGate(
    () => activeAuthConnection ?? activeConnection ?? (ctx.get('connection') as HostConnectionLike | undefined),
  );

  const stateStore = new StoreStateManager({
    dshHome: getProfile().dshHome,
    cordisRegistryUrl: configRegistryUrl,
  });

  let activeWebOrigin: string | null = null;
  const getUrlPolicy = () => ({
    selfOrigin: activeWebOrigin,
    allowInsecurePrivateRegistry,
  });

  const registry = new RegistryService({
    getConfig: () => stateStore.getConfig(),
    getUrlPolicy,
  });

  const advisor = new PluginAiAdvisor({
    getLlm: () => ctx.get('llm') as HostLlmLike | undefined,
    getDefaultModel: () => ctx.get('agentDefaultModel') as HostDefaultModelLike | undefined,
  });

  // Register `/find-plugin` slash command + `dsh_store_find_plugin` read-only tool
  registerFindPluginIntegrations({
    ctx,
    registry,
    advisor,
    enabled: findPluginCommand,
  });

  const cliStrategy = new DshCliInstallerStrategy(getProfile);
  const nativeStrategy = new NativePluginManagerStrategy(
    getPluginManager,
    ctx as unknown as HostEventBusLike,
  );

  const coordinator = new TaskCoordinator(() => {
    const pm = getPluginManager();
    if (pm && typeof pm.installBundle === 'function' && typeof pm.removeBundle === 'function') {
      return nativeStrategy;
    }
    return cliStrategy;
  });

  // Cancel any active child process cleanly on plugin unload
  (ctx as unknown as EffectContext).effect(() => {
    return () => {
      void coordinator.cancelActive();
    };
  }, 'dsh-store: task cleanup');

  // P0-6: Register every route via webCtx.effect so Cordis owns route disposal on reload
  ctx.inject(['webServer'], (rawWebCtx) => {
    const webCtx = rawWebCtx as unknown as EffectContext;
    const webServer = webCtx.webServer ?? (webCtx.get('webServer') as WebServerLike | undefined);
    if (!webServer || typeof webServer.register !== 'function') return;

    try {
      activeWebOrigin = typeof webServer.getOrigin === 'function' ? webServer.getOrigin() : null;
    } catch {
      activeWebOrigin = null;
    }

    const routes = buildStoreRoutes({
      pluginVersion,
      getProfile,
      getPluginManager,
      stateStore,
      registry,
      coordinator,
      authGate,
      getUrlPolicy,
      advisor,
      allowRestart,
    });

    for (const route of routes) {
      webCtx.effect(
        () => webServer.register(route),
        `dsh-store: route ${route.path}`,
      );
    }
  });
}

export { buildStoreRoutes } from './routes/router.js';
export { createHostAuthGate } from './security/auth-gate.js';
export { verifySameOriginPost } from './security/origin-guard.js';
export { validateRegistryUrl } from './security/url-policy.js';
export {
  isProtectedBundle,
  isValidNpmPackageName,
  resolveInstallTarget,
  resolveUpgradeTarget,
  validatePluginSlugPath,
  validateUninstallTarget,
} from './security/target-policy.js';
export { StoreStateManager } from './profile/state-store.js';
export { readInstalledPlugins } from './profile/inventory.js';
export { RegistryService } from './registry/service.js';
export { TaskCoordinator } from './installer/coordinator.js';
