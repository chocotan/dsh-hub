import type { IncomingMessage } from 'node:http';
export interface HostConnectionLike {
    admit?: (request: IncomingMessage) => {
        peer?: unknown;
        rejection?: number;
    } | undefined;
    requestRejection?: (request: IncomingMessage) => number | undefined;
}
export type HostAuthResult = {
    allowed: true;
} | {
    allowed: false;
    status: number;
    error: string;
};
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
export declare function createHostAuthGate(getConnection: () => HostConnectionLike | undefined): AuthGate;
//# sourceMappingURL=auth-gate.d.ts.map