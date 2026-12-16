import type {
  AiSearchResponse,
  BackupManifest,
  BackupValidationResult,
  CatalogResponse,
  CatalogSort,
  InstalledPlugin,
  PluginDetail,
  SelfUpdateStatus,
  StoreConfig,
  StoreHealth,
  TaskState,
  UserState,
} from '../shared/types.js';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const errMsg =
      body && typeof body === 'object' && 'error' in body && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return body as T;
}

export const storeApi = {
  getHealth(): Promise<StoreHealth> {
    return requestJson<StoreHealth>('/dsh-store/health');
  },

  getCatalog(params: {
    q?: string;
    category?: string;
    npmOnly?: boolean;
    favoritesOnly?: boolean;
    sort?: CatalogSort;
    page?: number;
    limit?: number;
    refresh?: boolean;
  }): Promise<CatalogResponse> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category) qs.set('category', params.category);
    if (params.npmOnly) qs.set('npm', '1');
    if (params.favoritesOnly) qs.set('favorites', '1');
    if (params.sort) qs.set('sort', params.sort);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.refresh) qs.set('refresh', '1');
    const query = qs.toString();
    return requestJson<CatalogResponse>(query ? `/dsh-store/catalog?${query}` : '/dsh-store/catalog');
  },

  getPluginDetail(slug: string): Promise<PluginDetail> {
    const encoded = slug
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    return requestJson<PluginDetail>(`/dsh-store/plugin/${encoded}`);
  },

  getInstalled(): Promise<{ profileName: string; items: InstalledPlugin[]; updatableCount: number }> {
    return requestJson('/dsh-store/installed');
  },

  getTask(): Promise<TaskState> {
    return requestJson<TaskState>('/dsh-store/task');
  },

  install(id: string): Promise<{ ok: boolean; task: TaskState }> {
    return requestJson('/dsh-store/install', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
  },

  upgrade(name: string): Promise<{ ok: boolean; task: TaskState }> {
    return requestJson('/dsh-store/upgrade', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  upgradeAll(): Promise<{ ok: boolean; count?: number; message?: string; task: TaskState }> {
    return requestJson('/dsh-store/upgrade-all', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  uninstall(name: string): Promise<{ ok: boolean; task: TaskState }> {
    return requestJson('/dsh-store/uninstall', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  cancelTask(): Promise<{ cancelled: boolean; task: TaskState }> {
    return requestJson('/dsh-store/task/cancel', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  toggleFavorite(key: string, enabled?: boolean): Promise<UserState> {
    return requestJson('/dsh-store/favorites', {
      method: 'POST',
      body: JSON.stringify({ key, ...(enabled !== undefined ? { enabled } : {}) }),
    });
  },

  getConfig(): Promise<StoreConfig> {
    return requestJson<StoreConfig>('/dsh-store/config');
  },

  saveConfig(patch: Partial<StoreConfig>): Promise<StoreConfig> {
    return requestJson<StoreConfig>('/dsh-store/config', {
      method: 'POST',
      body: JSON.stringify(patch),
    });
  },

  exportBackup(): Promise<BackupManifest> {
    return requestJson<BackupManifest>('/dsh-store/backup');
  },

  importFavoritesBackup(favorites: string[]): Promise<{ ok: boolean; favorites: string[] }> {
    return requestJson('/dsh-store/backup', {
      method: 'POST',
      body: JSON.stringify({ favorites }),
    });
  },

  validateBackup(raw: unknown): Promise<BackupValidationResult> {
    return requestJson<BackupValidationResult>('/dsh-store/backup/validate', {
      method: 'POST',
      body: JSON.stringify(raw),
    });
  },

  restoreBackup(
    backup: unknown,
    installMissing = false,
  ): Promise<{ ok: boolean; favorites: string[]; validation: BackupValidationResult; task: TaskState }> {
    return requestJson('/dsh-store/backup/restore', {
      method: 'POST',
      body: JSON.stringify({ backup, installMissing }),
    });
  },

  cloudSyncBackup(payload: {
    provider: 'webdav' | 'gist';
    action: 'push' | 'pull';
    url?: string;
    username?: string;
    password?: string;
    token?: string;
    gistId?: string;
  }): Promise<{ ok: boolean; gistId?: string; backup?: BackupManifest }> {
    return requestJson('/dsh-store/backup/cloud', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  aiSearch(query: string, lang: 'zh' | 'en', limit = 8): Promise<AiSearchResponse> {
    return requestJson<AiSearchResponse>('/dsh-store/ai/search', {
      method: 'POST',
      body: JSON.stringify({ query, lang, limit }),
    });
  },

  aiRecommend(lang: 'zh' | 'en', limit = 8): Promise<AiSearchResponse> {
    return requestJson<AiSearchResponse>('/dsh-store/ai/recommend', {
      method: 'POST',
      body: JSON.stringify({ lang, limit }),
    });
  },

  restartHost(): Promise<{ ok: boolean; restarting: boolean }> {
    return requestJson('/dsh-store/restart', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  checkSelfUpdate(refresh = false): Promise<SelfUpdateStatus> {
    return requestJson<SelfUpdateStatus>(
      refresh ? '/dsh-store/self-update?refresh=1' : '/dsh-store/self-update',
    );
  },

  applySelfUpdate(): Promise<{ ok: boolean; status: SelfUpdateStatus; task: TaskState }> {
    return requestJson('/dsh-store/self-update', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};
