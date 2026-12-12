export interface UrlPolicyOptions {
  /** DSH webServer's own listening origin (blocked to prevent self-loop DoS). */
  selfOrigin?: string | null;
  /** Opt-in escape hatch from cordis.yml for private HTTP enterprise registries. */
  allowInsecurePrivateRegistry?: boolean;
}

export type UrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '::1' || h === '[::1]') return true;
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  return false;
}

function isAlwaysBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === '0.0.0.0' || h === '::' || h.startsWith('0.')) return true;
  // IPv4 link-local & cloud metadata (169.254.0.0/16)
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  // IPv6 link-local (fe80::/10)
  if (/^fe[89ab][0-9a-f]:/i.test(h)) return true;
  // Common cloud metadata DNS aliases
  if (h === 'metadata.google.internal' || h === 'metadata.goog') return true;
  return false;
}

function isPrivateNetworkHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  // IPv6 ULA fc00::/7
  if (/^f[cd][0-9a-f]{2}:/i.test(h)) return true;
  return false;
}

/**
 * Validates a registry or external catalog URL against SSRF rules while
 * supporting local development (`http://127.0.0.1:8787`, `http://localhost:8787`)
 * and public HTTPS registries.
 */
export function validateRegistryUrl(
  raw: string,
  options: UrlPolicyOptions = {},
): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) {
    return { ok: false, error: 'URL must be between 1 and 512 characters' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Embedded URL credentials are not allowed' };
  }

  const host = parsed.hostname;
  if (!host || isAlwaysBlockedHost(host)) {
    return { ok: false, error: 'Target host is blocked by security policy' };
  }

  if (options.selfOrigin) {
    try {
      const self = new URL(options.selfOrigin);
      if (self.origin.toLowerCase() === parsed.origin.toLowerCase()) {
        return { ok: false, error: 'Registry URL cannot point to this DSH host itself' };
      }
    } catch {
      // ignore invalid selfOrigin
    }
  }

  const loopback = isLoopbackHost(host);
  const privateNet = isPrivateNetworkHost(host);

  if (privateNet && !options.allowInsecurePrivateRegistry) {
    return {
      ok: false,
      error: 'Private RFC1918/ULA network URLs require allowInsecurePrivateRegistry: true in cordis.yml',
    };
  }

  if (parsed.protocol === 'http:' && !loopback && !options.allowInsecurePrivateRegistry) {
    return {
      ok: false,
      error: 'Plain http:// is only allowed for loopback hosts (localhost / 127.0.0.1 / [::1]); use https:// for remote registries',
    };
  }

  const normalized = parsed.href.replace(/\/+$/, '');
  return { ok: true, url: normalized };
}
