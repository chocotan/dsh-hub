import type { IncomingMessage } from 'node:http';
export interface OriginCheckResult {
    ok: boolean;
    reason?: string;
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
export declare function verifySameOriginPost(request: IncomingMessage): OriginCheckResult;
//# sourceMappingURL=origin-guard.d.ts.map