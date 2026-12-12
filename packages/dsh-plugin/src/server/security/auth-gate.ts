import type { IncomingMessage } from 'node:http';

export interface HostConnectionLike {
  admit?: (request: IncomingMessage) => { peer?: unknown; rejection?: number } | undefined;
  requestRejection?: (request: IncomingMessage) => number | undefined;
}

export type HostAuthResult =
  | { allowed: true }
  | { allowed: false; status: number; error: string };

export interface AuthGate {
  check(request: IncomingMessage): HostAuthResult;
}

/**
 * Fail-closed adapter over DeepSeek Harness's host `connection` service.
 *
 * Verified against @deepseek-ai/dsh@0.2.2-rc.5:
 * - HostConnectionService provides only 'connection' (NOT 'connection.authentication').
 * - `admit(req)` accepts the raw IncomingMessage and runs DSH's Host fence,
 *   Sec-Fetch-Site check, trustedHosts Origin check, and signed browser cookie auth.
 * - Falls back to `requestRejection(req)` on older DSH 0.1.x–0.2.1 hosts.
 * - Fails closed: 503 if `connection` is not yet mounted, 403 if the gate throws.
 */
export function createHostAuthGate(
  getConnection: () => HostConnectionLike | undefined,
): AuthGate {
  return {
    check(request: IncomingMessage): HostAuthResult {
      const connection = getConnection();
      if (!connection) {
        return {
          allowed: false,
          status: 503,
          error: 'DSH host connection auth service is not ready yet. Please retry shortly.',
        };
      }

      try {
        if (typeof connection.admit === 'function') {
          const verdict = connection.admit(request);
          if (!verdict) {
            return { allowed: false, status: 403, error: 'Request rejected by DSH host gate.' };
          }
          if (typeof verdict.rejection === 'number') {
            return {
              allowed: false,
              status: verdict.rejection,
              error:
                verdict.rejection === 401
                  ? 'DSH authentication required. Open the URL printed by `dsh web`.'
                  : 'Request rejected by DSH host security policy.',
            };
          }
          return { allowed: true };
        }

        if (typeof connection.requestRejection === 'function') {
          const status = connection.requestRejection(request);
          if (typeof status === 'number') {
            return {
              allowed: false,
              status,
              error:
                status === 401
                  ? 'DSH authentication required. Open the URL printed by `dsh web`.'
                  : 'Request rejected by DSH host security policy.',
            };
          }
          return { allowed: true };
        }

        // Mounted connection service with neither admit nor requestRejection: legacy host without browser login
        return { allowed: true };
      } catch {
        return {
          allowed: false,
          status: 403,
          error: 'DSH host authentication check failed.',
        };
      }
    },
  };
}
