import type { IncomingMessage } from 'node:http';

export interface HostAdmittedPeerLike {
  readonly id?: unknown;
  readonly principal?: { readonly kind?: string } | unknown;
  readonly signal?: { readonly aborted?: boolean };
}

export interface HostConnectionLike {
  admit?: (request: IncomingMessage) => { peer?: unknown; rejection?: number } | undefined;
  requestRejection?: (request: IncomingMessage) => number | undefined;
}

export type HostAuthResult =
  | { allowed: true }
  | { allowed: false; status: number; error: string };

export interface AuthGate {
  check(request: IncomingMessage, admittedPeer?: HostAdmittedPeerLike): HostAuthResult;
}

/**
 * Fail-closed adapter over DeepSeek Harness's host authentication across DSH 0.1.7–0.3.x:
 *
 * - On DSH 0.3.0+: `webServer.register({ auth: 'required', handler(req, res, peer) })`
 *   authorizes every request via `webserver/authorize` (Host/Origin fence + token/cookie
 *   verifiers) before invoking our handler and passes the live `peer` as the 3rd argument.
 *   Honoring a non-aborted `admittedPeer` avoids re-entering `connection.admit()` on a
 *   Cordis proxy that may lack `connection.authentication` on older hosts.
 * - On DSH 0.2.x (where `webServer` does not pass `peer`): delegates to `connection.admit(req)`.
 * - On DSH 0.1.x–0.2.1: falls back to `connection.requestRejection(req)`.
 * - Fails closed: 503 if `connection` is not yet mounted, 403 if the gate throws.
 */
export function createHostAuthGate(
  getConnection: () => HostConnectionLike | undefined,
): AuthGate {
  return {
    check(request: IncomingMessage, admittedPeer?: HostAdmittedPeerLike): HostAuthResult {
      if (admittedPeer && typeof admittedPeer === 'object') {
        if (admittedPeer.signal?.aborted) {
          return {
            allowed: false,
            status: 401,
            error: 'DSH session has been closed. Please refresh the page.',
          };
        }
        if (admittedPeer.principal !== undefined || admittedPeer.id !== undefined) {
          return { allowed: true };
        }
      }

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
