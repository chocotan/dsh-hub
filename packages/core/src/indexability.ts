export interface IndexabilityInput {
  stars: number;
  weeklyDownloads: number;
  hasEditorialOverview: boolean;
  /**
   * Whether a substantive README (>300 chars) is pre-baked into the static HTML.
   * Prevents thin JS-fallback stub pages from entering sitemap.xml and diluting crawl budget.
   */
  hasBakedReadme?: boolean;
}

export const INDEXABLE_MIN_STARS = 15;
export const INDEXABLE_MIN_WEEKLY_DOWNLOADS = 5000;
export const INDEXABLE_MIN_README_CHARS = 300;

/**
 * SEO crawl-budget & thin-content gate:
 * A plugin is emitted into `sitemap.xml` with `index, follow` ONLY when:
 *   1. It has a `v3-editorial` AI overview, OR
 *   2. It meets popularity thresholds (`stars >= 15` or `weeklyDownloads >= 5,000`)
 *      AND already has a substantive pre-baked README (> 300 chars) in static HTML.
 *
 * Thin/un-probed plugins and 0-star long-tail plugins stay live & browsable on GitHub Pages
 * with `noindex, follow`, and automatically graduate into `sitemap.xml` once content is baked.
 */
export function isIndexablePlugin(input: IndexabilityInput): boolean {
  if (input.hasEditorialOverview) return true;
  if (input.hasBakedReadme === false) return false;
  return (
    input.stars >= INDEXABLE_MIN_STARS ||
    input.weeklyDownloads >= INDEXABLE_MIN_WEEKLY_DOWNLOADS
  );
}
