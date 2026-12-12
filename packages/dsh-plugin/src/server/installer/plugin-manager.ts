import type { DownloadRegion } from '../../shared/types.js';
import type { InstallerCallbacks, InstallerOutcome, InstallerStrategy } from './strategy.js';

export interface NativeInstallResult {
  application?: 'applied' | 'restart-required';
  restartReason?: string | null;
}

export interface NativePluginManagerLike {
  installBundle?: (
    spec: string,
    options?: { requestId?: string; registry?: string },
  ) => Promise<NativeInstallResult | void>;
  updateBundle?: (
    name: string,
    version?: string,
    options?: { requestId?: string; registry?: string },
  ) => Promise<NativeInstallResult | void>;
  removeBundle?: (name: string) => Promise<NativeInstallResult | void>;
  cancelInstall?: (requestId: string) => Promise<void> | void;
}

export interface HostEventBusLike {
  on?: (event: string, listener: (...args: unknown[]) => void) => () => void;
}

function mirrorRegistryUrl(region: DownloadRegion): string | undefined {
  return region === 'china' ? 'https://registry.npmmirror.com' : undefined;
}

/**
 * Strategy A: Delegates plugin install/upgrade/uninstall directly to DeepSeek Harness's
 * native `ctx.pluginManager` service (DSH 0.2.2+).
 *
 * Advantages:
 * - Keeps DSH's in-memory bundle state & `plugin-manager/changed` events synchronized.
 * - Surfaces exact `application: 'applied' | 'restart-required'` + `restartReason`.
 * - Streams real `plugin-manager/install-log` events to the store UI.
 */
export class NativePluginManagerStrategy implements InstallerStrategy {
  readonly mode = 'native-plugin-manager' as const;
  readonly #getManager: () => NativePluginManagerLike | undefined;
  readonly #events?: HostEventBusLike;

  constructor(
    getManager: () => NativePluginManagerLike | undefined,
    events?: HostEventBusLike,
  ) {
    this.#getManager = getManager;
    this.#events = events;
  }

  private subscribeLogs(requestId: string, callbacks: InstallerCallbacks): () => void {
    const disposers: Array<() => void> = [];
    if (typeof this.#events?.on === 'function') {
      try {
        const offLog = this.#events.on('plugin-manager/install-log', (payload: unknown) => {
          if (!payload || typeof payload !== 'object') return;
          const p = payload as { requestId?: string; line?: string; chunk?: string; text?: string };
          if (p.requestId && p.requestId !== requestId) return;
          const text = p.line ?? p.chunk ?? p.text;
          if (typeof text === 'string' && text.trim()) {
            callbacks.onLog(text.trimEnd());
          }
        });
        if (typeof offLog === 'function') disposers.push(offLog);
      } catch {
        // optional event
      }
      try {
        const offState = this.#events.on('plugin-manager/install-state', (payload: unknown) => {
          if (!payload || typeof payload !== 'object') return;
          const p = payload as { requestId?: string; phase?: string; state?: string };
          if (p.requestId && p.requestId !== requestId) return;
          const phase = p.phase ?? p.state;
          if (typeof phase === 'string' && phase) callbacks.onPhase(phase);
        });
        if (typeof offState === 'function') disposers.push(offState);
      } catch {
        // optional event
      }
    }
    return () => {
      for (const off of disposers) {
        try {
          off();
        } catch {
          // ignore
        }
      }
    };
  }

  async install(
    spec: string,
    opts: { requestId: string; region: DownloadRegion },
    callbacks: InstallerCallbacks,
  ): Promise<InstallerOutcome> {
    const pm = this.#getManager();
    if (typeof pm?.installBundle !== 'function') {
      return {
        ok: false,
        exitCode: 1,
        application: null,
        restartReason: null,
        error: 'Native pluginManager.installBundle is unavailable',
      };
    }

    const unsubscribe = this.subscribeLogs(opts.requestId, callbacks);
    callbacks.onPhase('installing');
    callbacks.onLog(`Installing ${spec} via DSH PluginManager...`);
    try {
      const registry = mirrorRegistryUrl(opts.region);
      const res = await pm.installBundle(spec, {
        requestId: opts.requestId,
        ...(registry ? { registry } : {}),
      });
      callbacks.onLog(`Installed ${spec} successfully.`);
      return {
        ok: true,
        exitCode: 0,
        application: res?.application ?? 'applied',
        restartReason: res?.restartReason ?? null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const cancelled = /cancel|abort/i.test(msg);
      callbacks.onLog(`Install failed: ${msg}`);
      return {
        ok: false,
        exitCode: 1,
        cancelled,
        application: null,
        restartReason: null,
        error: msg,
      };
    } finally {
      unsubscribe();
    }
  }

  async upgrade(
    packageName: string,
    targetVersion: string,
    opts: { requestId: string; region: DownloadRegion },
    callbacks: InstallerCallbacks,
  ): Promise<InstallerOutcome> {
    const pm = this.#getManager();
    const spec = `${packageName}@${targetVersion}`;
    const unsubscribe = this.subscribeLogs(opts.requestId, callbacks);
    callbacks.onPhase('upgrading');
    callbacks.onLog(`Upgrading ${packageName} to ${targetVersion} via DSH PluginManager...`);

    try {
      const registry = mirrorRegistryUrl(opts.region);
      let res: NativeInstallResult | void;
      if (typeof pm?.updateBundle === 'function') {
        res = await pm.updateBundle(packageName, targetVersion, {
          requestId: opts.requestId,
          ...(registry ? { registry } : {}),
        });
      } else if (typeof pm?.installBundle === 'function') {
        res = await pm.installBundle(spec, {
          requestId: opts.requestId,
          ...(registry ? { registry } : {}),
        });
      } else {
        return {
          ok: false,
          exitCode: 1,
          application: null,
          restartReason: null,
          error: 'Native pluginManager upgrade method is unavailable',
        };
      }
      callbacks.onLog(`Upgraded ${spec} successfully.`);
      return {
        ok: true,
        exitCode: 0,
        application: res?.application ?? 'restart-required',
        restartReason: res?.restartReason ?? 'Restart DSH to load upgraded plugin code.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const cancelled = /cancel|abort/i.test(msg);
      callbacks.onLog(`Upgrade failed: ${msg}`);
      return {
        ok: false,
        exitCode: 1,
        cancelled,
        application: null,
        restartReason: null,
        error: msg,
      };
    } finally {
      unsubscribe();
    }
  }

  async uninstall(
    packageName: string,
    opts: { requestId: string },
    callbacks: InstallerCallbacks,
  ): Promise<InstallerOutcome> {
    const pm = this.#getManager();
    if (typeof pm?.removeBundle !== 'function') {
      return {
        ok: false,
        exitCode: 1,
        application: null,
        restartReason: null,
        error: 'Native pluginManager.removeBundle is unavailable',
      };
    }

    const unsubscribe = this.subscribeLogs(opts.requestId, callbacks);
    callbacks.onPhase('removing');
    callbacks.onLog(`Removing ${packageName} via DSH PluginManager...`);
    try {
      const res = await pm.removeBundle(packageName);
      callbacks.onLog(`Removed ${packageName} successfully.`);
      return {
        ok: true,
        exitCode: 0,
        application: res?.application ?? 'applied',
        restartReason: res?.restartReason ?? null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      callbacks.onLog(`Remove failed: ${msg}`);
      return {
        ok: false,
        exitCode: 1,
        application: null,
        restartReason: null,
        error: msg,
      };
    } finally {
      unsubscribe();
    }
  }

  async cancel(requestId: string): Promise<void> {
    const pm = this.#getManager();
    if (typeof pm?.cancelInstall === 'function') {
      try {
        await pm.cancelInstall(requestId);
      } catch {
        // ignore cancel race
      }
    }
  }
}
