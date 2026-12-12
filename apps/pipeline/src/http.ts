export type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export const USER_AGENT = 'dsh-plugin-store/2.0 (+https://plugins.deepseek-harness.dev)';
export const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

export class RateLimitError extends Error {
  readonly retryAfterSec: number;
  constructor(message: string, retryAfterSec = 300) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSec = Math.max(30, Math.min(retryAfterSec, 43_200));
  }
}

export class PermanentSourceError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'PermanentSourceError';
    this.statusCode = statusCode;
  }
}

export class TransientSourceError extends Error {
  readonly statusCode?: number;
  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'TransientSourceError';
    this.statusCode = statusCode;
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  options: { fetchFn?: FetchFn; timeoutMs?: number } = {},
): Promise<Response> {
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(init.headers);
  if (!headers.has('User-Agent')) {
    headers.set('User-Agent', USER_AGENT);
  }

  try {
    return await fetchFn(url, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new TransientSourceError(`HTTP timeout after ${timeoutMs}ms for ${url}`);
    }
    throw new TransientSourceError(
      `Network error fetching ${url}: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

export function checkGitHubRateLimit(res: Response): void {
  const remainingRaw = res.headers.get('x-ratelimit-remaining');
  const resetRaw = res.headers.get('x-ratelimit-reset');
  const retryAfterRaw = res.headers.get('retry-after');

  if (res.status === 429 || (res.status === 403 && remainingRaw === '0')) {
    const nowSec = Math.floor(Date.now() / 1000);
    const retryAfter = retryAfterRaw
      ? Number.parseInt(retryAfterRaw, 10)
      : resetRaw
        ? Math.max(60, Number.parseInt(resetRaw, 10) - nowSec)
        : 600;
    throw new RateLimitError('GitHub API rate limit hit', retryAfter);
  }

  if (remainingRaw !== null) {
    const remaining = Number.parseInt(remainingRaw, 10);
    if (!Number.isNaN(remaining) && remaining < 100) {
      const nowSec = Math.floor(Date.now() / 1000);
      const retryAfter = resetRaw
        ? Math.max(60, Number.parseInt(resetRaw, 10) - nowSec)
        : 300;
      throw new RateLimitError(
        `GitHub API rate limit circuit breaker tripped (remaining=${remaining})`,
        retryAfter,
      );
    }
  }
}
