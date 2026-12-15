import type { UiLocale } from '@dsh/core';
import { pickLocalizedTldr } from '../render/table.js';
import type { CompactCatalogItem, SsgPluginRecord } from '../types.js';

export function toCompactCatalogItem(p: SsgPluginRecord, locale: UiLocale): CompactCatalogItem {
  const item: CompactCatalogItem = {
    s: p.slug,
    n: p.displayName,
    d: pickLocalizedTldr(p, locale).slice(0, 140),
    c: p.category,
    st: p.stars,
    dl: p.weeklyDownloads,
  };
  if (p.npmPackageName) item.npm = p.npmPackageName;
  if (p.owner && p.repo) item.gh = `${p.owner}/${p.repo}`;
  if (p.forks > 0) item.fk = p.forks;
  if (p.subpath) item.sub = p.subpath;
  if (p.latestVersion) item.v = p.latestVersion;
  if (p.defaultBranch && p.defaultBranch !== 'main') item.br = p.defaultBranch;
  if (p.latestPublishedAt) item.p = p.latestPublishedAt;
  if (p.insights?.tags && p.insights.tags.length > 0) item.t = p.insights.tags.slice(0, 5);
  if (p.hasEditorialOverview) item.ov = 1;
  return item;
}

export function serializeCompactCatalog(plugins: readonly SsgPluginRecord[], locale: UiLocale): string {
  return JSON.stringify(plugins.map((p) => toCompactCatalogItem(p, locale)));
}
