import type { IncomingMessage } from 'node:http';

export interface OriginCheckResult {
  ok: boolean;
  reason?: string;
}

function normalizeHostHeader(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.includes('/') || trimmed.includes('\\') || /\s/.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(`http://${trimmed}`);
    const canonical = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
    return canonical === trimmed ? canonical : null;
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth CSRF & Same-Origin guard for mutating POST routes.
 * Runs AFTER DSH's own `connection.admit()` gate.
 *
 * Rules:
 * 1. Content-Type media type MUST be `application/json` (triggers CORS preflight on cross-origin browsers).
 * 2. If `Sec-Fetch-Site` is present, it MUST be `same-origin`.
 * 3. `Host` MUST be a valid host[:port] authority.
 * 4. If `Origin` is present, it MUST be `http:` or `https:` and its `host` MUST strictly equal `Host`.
 * 5. If `Origin` is absent, reject unless `Sec-Fetch-Site === 'same-origin'` (no fragile Referer fallback).
 */
export function verifySameOriginPost(request: IncomingMessage): OriginCheckResult {
  const ct = String(request.headers['content-type'] ?? '');
  const mediaType = ct.split(';')[0]?.trim().toLowerCase() ?? '';
  if (mediaType !== 'application/json') {
    return { ok: false, reason: 'Content-Type must be application/json' };
  }

  const host = normalizeHostHeader(
    typeof request.headers.host === 'string' ? request.headers.host : undefined,
  );
  if (!host) {
    return { ok: false, reason: 'Invalid or missing Host header' };
  }

  const secFetchSiteRaw = request.headers['sec-fetch-site'];
  const secFetchSite =
    typeof secFetchSiteRaw === 'string' ? secFetchSiteRaw.trim().toLowerCase() : null;
  if (secFetchSite !== null && secFetchSite !== 'same-origin') {
    return { ok: false, reason: `Cross-site request blocked (Sec-Fetch-Site: ${secFetchSite})` };
  }

  const originRaw = request.headers.origin;
  const origin = typeof originRaw === 'string' ? originRaw.trim() : '';
  if (origin) {
    if (origin.toLowerCase() === 'null') {
      return { ok: false, reason: 'Null Origin rejected' };
    }
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      return { ok: false, reason: 'Malformed Origin header' };
    }
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
      return { ok: false, reason: 'Unsupported Origin scheme' };
    }
    if (parsedOrigin.host.toLowerCase() !== host) {
      return { ok: false, reason: `Origin host (${parsedOrigin.host}) does not match Host (${host})` };
    }
    return { ok: true };
  }

  if (secFetchSite === 'same-origin') {
    return { ok: true };
  }

  return { ok: false, reason: 'Missing Origin header on mutating request' };
}
