import type {
  BackupManifest,
  BackupValidationResult,
  CatalogItem,
  InstalledPlugin,
} from '../../shared/types.js';
import { validateRegistryUrl, type UrlPolicyOptions } from '../security/url-policy.js';

/**
 * Validates a backup manifest before restore, comparing against currently installed plugins
 * and the loaded catalog so users get an exact preview before applying changes.
 */
export function validateBackupManifest(params: {
  raw: unknown;
  installed: readonly InstalledPlugin[];
  catalog: readonly CatalogItem[];
}): BackupValidationResult {
  const { raw, installed, catalog } = params;
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      errors: ['Backup payload must be a JSON object.'],
      favoritesCount: 0,
      pluginsTotal: 0,
      alreadyInstalled: [],
      missingInstallable: [],
      missingUnavailable: [],
    };
  }

  const obj = raw as Record<string, unknown>;
  const favorites = Array.isArray(obj.favorites)
    ? obj.favorites.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const rawPlugins = Array.isArray(obj.plugins) ? obj.plugins : [];

  if (!Array.isArray(obj.favorites) && !Array.isArray(obj.plugins)) {
    errors.push('Backup JSON must contain a "favorites" array and/or a "plugins" array.');
  }

  const installedNames = new Set(installed.map((i) => i.name.toLowerCase()));
  const byNpm = new Map(catalog.filter((c) => c.npmName).map((c) => [c.npmName!.toLowerCase(), c]));
  const bySlug = new Map(catalog.map((c) => [c.slug.toLowerCase(), c]));

  const alreadyInstalled: string[] = [];
  const missingInstallable: Array<{ name: string; installId: string; displayName: string }> = [];
  const missingUnavailable: string[] = [];

  for (const row of rawPlugins) {
    if (!row || typeof row !== 'object') continue;
    const name = typeof (row as Record<string, unknown>).name === 'string'
      ? ((row as Record<string, unknown>).name as string).trim()
      : '';
    if (!name) continue;
    const lower = name.toLowerCase();
    if (installedNames.has(lower)) {
      alreadyInstalled.push(name);
      continue;
    }
    const match = byNpm.get(lower) ?? bySlug.get(lower);
    if (match?.npmName) {
      missingInstallable.push({
        name,
        installId: match.npmName,
        displayName: match.displayName,
      });
    } else {
      missingUnavailable.push(name);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    favoritesCount: favorites.length,
    pluginsTotal: rawPlugins.length,
    alreadyInstalled,
    missingInstallable,
    missingUnavailable,
  };
}

export async function syncBackupWebDav(params: {
  action: 'push' | 'pull';
  url: string;
  username?: string;
  password?: string;
  backup?: BackupManifest;
  policy: UrlPolicyOptions;
}): Promise<{ ok: true; backup?: BackupManifest } | { ok: false; status: number; error: string }> {
  const check = validateRegistryUrl(params.url, params.policy);
  if (!check.ok) return { ok: false, status: 400, error: check.error };

  const headers: Record<string, string> = { 'User-Agent': 'dsh-plugin-store/1.0.0' };
  if (params.username) {
    const token = Buffer.from(`${params.username}:${params.password ?? ''}`, 'utf8').toString('base64');
    headers.Authorization = `Basic ${token}`;
  }

  try {
    if (params.action === 'push') {
      headers['Content-Type'] = 'application/json';
      const res = await fetch(check.url, {
        method: 'PUT',
        headers,
        body: JSON.stringify(params.backup, null, 2),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return { ok: false, status: res.status, error: `WebDAV PUT failed (HTTP ${res.status})` };
      return { ok: true };
    }
    const res = await fetch(check.url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return { ok: false, status: res.status, error: `WebDAV GET failed (HTTP ${res.status})` };
    const data = (await res.json()) as BackupManifest;
    return { ok: true, backup: data };
  } catch (err) {
    return { ok: false, status: 502, error: err instanceof Error ? err.message : 'WebDAV request failed' };
  }
}

export async function syncBackupGist(params: {
  action: 'push' | 'pull';
  token: string;
  gistId?: string;
  backup?: BackupManifest;
}): Promise<{ ok: true; gistId?: string; backup?: BackupManifest } | { ok: false; status: number; error: string }> {
  const token = params.token.trim();
  if (!token) return { ok: false, status: 400, error: 'GitHub Personal Access Token (gist scope) is required.' };
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'dsh-plugin-store/1.0.0',
  };

  try {
    if (params.action === 'push') {
      const cleanId = params.gistId?.trim();
      const url = cleanId
        ? `https://api.github.com/gists/${encodeURIComponent(cleanId)}`
        : 'https://api.github.com/gists';
      const res = await fetch(url, {
        method: cleanId ? 'PATCH' : 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'DeepSeek Guide Plugin Store Backup',
          public: false,
          files: {
            'dsh-plugins-backup.json': {
              content: JSON.stringify(params.backup, null, 2),
            },
          },
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return { ok: false, status: res.status, error: `GitHub Gist push failed (HTTP ${res.status})` };
      const data = (await res.json()) as { id?: string };
      return { ok: true, gistId: data.id ?? cleanId };
    }

    const cleanId = params.gistId?.trim();
    if (!cleanId) return { ok: false, status: 400, error: 'Gist ID is required to pull backup.' };
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cleanId)}`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return { ok: false, status: res.status, error: `GitHub Gist pull failed (HTTP ${res.status})` };
    const data = (await res.json()) as {
      files?: Record<string, { content?: string }>;
    };
    const file = data.files?.['dsh-plugins-backup.json'] ?? Object.values(data.files ?? {})[0];
    if (!file?.content) return { ok: false, status: 404, error: 'Gist contains no backup JSON file.' };
    return { ok: true, gistId: cleanId, backup: JSON.parse(file.content) as BackupManifest };
  } catch (err) {
    return { ok: false, status: 502, error: err instanceof Error ? err.message : 'GitHub Gist request failed' };
  }
}
