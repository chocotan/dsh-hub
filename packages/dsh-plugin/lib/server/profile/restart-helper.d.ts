export interface RestartCapability {
    available: boolean;
    blockedReason: string | null;
}
/**
 * Checks whether spawning a detached replacement process is safe.
 * Specifically guards against killing a systemd main unit process (`INVOCATION_ID` + parent PID 1),
 * matching dsh-market's safety contract.
 */
export declare function inspectRestartCapability(allowRestartConfig: boolean): RestartCapability;
/**
 * Triggers a clean detached restart of the current DSH Node process after a short delay
 * so the HTTP 202 response flushes cleanly to the browser.
 */
export declare function scheduleHostRestart(delayMs?: number): void;
//# sourceMappingURL=restart-helper.d.ts.map