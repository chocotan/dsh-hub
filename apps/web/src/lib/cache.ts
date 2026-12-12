export const CACHE_HEADERS = {
  LISTING: 'public, s-maxage=300, stale-while-revalidate=600',
  DETAIL: 'public, s-maxage=600, stale-while-revalidate=1800',
  BADGE: 'public, s-maxage=3600, stale-while-revalidate=7200',
  API_READ: 'public, s-maxage=60, stale-while-revalidate=300',
  SITEMAP: 'public, s-maxage=1800, stale-while-revalidate=3600',
  NO_STORE: 'no-store',
} as const;

export function applyCacheHeader(headers: Headers, policy: keyof typeof CACHE_HEADERS): void {
  headers.set('Cache-Control', CACHE_HEADERS[policy]);
}
