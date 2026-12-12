import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DownloadRegion, ExtraCatalogConfig, StoreConfig, UserState } from '../../shared/types.js';

export const DEFAULT_REGISTRY_URL = 'https://plugins.deepseek-harness.dev';
export const MAX_FAVORITES = 200;
export const MAX_EXTRA_CATALOGS = 10;

export interface StateStoreOptions {
  dshHome: string;
  cordisRegistryUrl?: string;
  envRegistryUrl?: string;
  defaultRegistryUrl?: string;
}

interface PersistedConfigFile {
  registryUrl?: string;
  region?: DownloadRegion;
  extraCatalogs?: ExtraCatalogConfig[];
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!existsSync(filePath)) return null;
    const raw = readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = filePath.slice(0, filePath.lastIndexOf('/'));
  if (dir) mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, filePath);
}

/**
 * Persists plugin settings & user favorites under `<DSH_HOME>/dsh-store/`.
 *
 * Registry URL precedence:
 * 1. User-saved `<DSH_HOME>/dsh-store/config.json` (when explicitly configured via UI)
 * 2. Cordis `config.registryUrl`
 * 3. `process.env.DSH_STORE_REGISTRY_URL`
 * 4. Default production store URL
 */
export class StoreStateManager {
  readonly #dir: string;
  readonly #configPath: string;
  readonly #statePath: string;
  readonly #cordisRegistryUrl?: string;
  readonly #envRegistryUrl?: string;
  readonly #defaultRegistryUrl: string;

  constructor(options: StateStoreOptions) {
    this.#dir = join(options.dshHome, 'dsh-store');
    this.#configPath = join(this.#dir, 'config.json');
    this.#statePath = join(this.#dir, 'state.json');
    this.#cordisRegistryUrl = options.cordisRegistryUrl?.trim() || undefined;
    this.#envRegistryUrl = (options.envRegistryUrl ?? process.env.DSH_STORE_REGISTRY_URL)?.trim() || undefined;
    this.#defaultRegistryUrl = options.defaultRegistryUrl ?? DEFAULT_REGISTRY_URL;
  }

  getConfig(): StoreConfig {
    const saved = readJsonFile<PersistedConfigFile>(this.#configPath);
    const registryUrl =
      saved?.registryUrl?.trim() ||
      this.#cordisRegistryUrl ||
      this.#envRegistryUrl ||
      this.#defaultRegistryUrl;

    const region: DownloadRegion = saved?.region === 'china' ? 'china' : 'global';
    const extraCatalogs = Array.isArray(saved?.extraCatalogs)
      ? saved.extraCatalogs
          .filter(
            (c): c is ExtraCatalogConfig =>
              Boolean(c && typeof c.id === 'string' && typeof c.url === 'string' && typeof c.label === 'string'),
          )
          .slice(0, MAX_EXTRA_CATALOGS)
          .map((c) => ({
            id: c.id.trim().slice(0, 64),
            label: c.label.trim().slice(0, 80),
            url: c.url.trim().replace(/\/+$/, ''),
            enabled: c.enabled !== false,
          }))
      : [];

    return {
      registryUrl: registryUrl.replace(/\/+$/, ''),
      region,
      extraCatalogs,
    };
  }

  saveConfig(patch: Partial<StoreConfig>): StoreConfig {
    const current = this.getConfig();
    const next: StoreConfig = {
      registryUrl: (patch.registryUrl ?? current.registryUrl).trim().replace(/\/+$/, ''),
      region: patch.region === 'china' ? 'china' : patch.region === 'global' ? 'global' : current.region,
      extraCatalogs: patch.extraCatalogs
        ? patch.extraCatalogs.slice(0, MAX_EXTRA_CATALOGS)
        : current.extraCatalogs,
    };
    writeJsonAtomic(this.#configPath, next);
    return next;
  }

  getUserState(): UserState {
    const saved = readJsonFile<{ favorites?: unknown }>(this.#statePath);
    const favorites = Array.isArray(saved?.favorites)
      ? Array.from(
          new Set(
            saved.favorites
              .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
              .map((f) => f.trim().slice(0, 200)),
          ),
        ).slice(0, MAX_FAVORITES)
      : [];
    return { favorites };
  }

  toggleFavorite(key: string, enabled?: boolean): UserState {
    const clean = key.trim().slice(0, 200);
    if (!clean) return this.getUserState();
    const current = this.getUserState();
    const set = new Set(current.favorites);
    const shouldAdd = enabled ?? !set.has(clean);
    if (shouldAdd) {
      set.add(clean);
    } else {
      set.delete(clean);
    }
    const next: UserState = { favorites: Array.from(set).slice(0, MAX_FAVORITES) };
    writeJsonAtomic(this.#statePath, next);
    return next;
  }

  setFavorites(keys: readonly string[]): UserState {
    const next: UserState = {
      favorites: Array.from(
        new Set(keys.map((k) => k.trim().slice(0, 200)).filter(Boolean)),
      ).slice(0, MAX_FAVORITES),
    };
    writeJsonAtomic(this.#statePath, next);
    return next;
  }
}
