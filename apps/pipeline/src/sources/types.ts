import type { SourcePluginSnapshot, SourceType } from '@dsh/core';
import type { FetchFn } from '../http.js';

export interface DiscoveredCandidate {
  sourceType: SourceType;
  externalId: string;
  subpath?: string;
  starsHint?: number;
}

export interface SourceFetchContext {
  fetchFn?: FetchFn;
  githubToken?: string;
  etag?: string | null;
  existingPushedAt?: number | null;
  existingCommitSha?: string | null;
  subpath?: string;
  /** Enforce official package.json `dsh.bundle` manifest gatekeeper */
  requireDshBundle?: boolean;
  verifyPackage?: (registry: 'npm' | 'pypi', name: string) => Promise<boolean>;
}

export interface SourceFetchResult {
  notModified?: boolean;
  shortCircuited?: boolean;
  snapshot?: SourcePluginSnapshot;
  /** Detected companion packages (e.g. package.json / pyproject.toml names) for cross-source merge */
  linkedPackages?: Array<{ sourceType: 'npm' | 'pypi'; externalId: string }>;
  /** Raw README text if fetched during sync */
  readmeMd?: string | null;
}

export interface SourceAdapter {
  readonly sourceType: SourceType;
  fetchSnapshot(externalId: string, ctx: SourceFetchContext): Promise<SourceFetchResult>;
}

export class SourceAdapterRegistry {
  readonly #adapters = new Map<SourceType, SourceAdapter>();

  register(adapter: SourceAdapter): this {
    this.#adapters.set(adapter.sourceType, adapter);
    return this;
  }

  get(type: SourceType): SourceAdapter | undefined {
    return this.#adapters.get(type);
  }
}
