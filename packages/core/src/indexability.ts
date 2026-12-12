export interface IndexabilityInput {
  stars: number;
  weeklyDownloads: number;
  hasEditorialOverview: boolean;
}

export const INDEXABLE_MIN_STARS = 15;
export const INDEXABLE_MIN_WEEKLY_DOWNLOADS = 5000;

/**
 * SEO crawl-budget gate (inspired by awesome-dsh-plugin's empirical tuning):
 * Only high-signal plugins (~1,264+ entries -> ~2,528 bilingual URLs) are emitted
 * into `sitemap.xml` with `index, follow`. Remaining 0-star long-tail plugins stay
 * live and browsable on GitHub Pages with `noindex, follow`.
 */
export function isIndexablePlugin(input: IndexabilityInput): boolean {
  return (
    input.stars >= INDEXABLE_MIN_STARS ||
    input.weeklyDownloads >= INDEXABLE_MIN_WEEKLY_DOWNLOADS ||
    input.hasEditorialOverview
  );
}
