import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
/**
 * Checks whether spawning a detached replacement process is safe.
 * Specifically guards against killing a systemd main unit process (`INVOCATION_ID` + parent PID 1),
 * matching dsh-market's safety contract.
 */
export function inspectRestartCapability(allowRestartConfig) {
    if (!allowRestartConfig) {
        return { available: false, blockedReason: 'Disabled by plugin configuration (allowRestart: false).' };
    }
    if (process.env.INVOCATION_ID) {
        // Only block when this process is the direct systemd service main PID (ppid === 1 or cgroup service main)
        if (process.ppid === 1) {
            return {
                available: false,
                blockedReason: 'Running as systemd unit main process — restart via `systemctl restart` instead.',
            };
        }
        try {
            const cgroup = readFileSync('/proc/self/cgroup', 'utf8');
            if (/\.service\b/.test(cgroup) && process.env.MAINPID === String(process.pid)) {
                return {
                    available: false,
                    blockedReason: 'Running as systemd service main process — restart via systemd.',
                };
            }
        }
        catch {
            // non-linux or unreadable procfs
        }
    }
    return { available: true, blockedReason: null };
}
/**
 * Triggers a clean detached restart of the current DSH Node process after a short delay
 * so the HTTP 202 response flushes cleanly to the browser.
 */
export function scheduleHostRestart(delayMs = 500) {
    const execPath = process.execPath;
    const argv = process.argv.slice(1);
    setTimeout(() => {
        try {
            const child = spawn(execPath, argv, {
                cwd: process.cwd(),
                env: process.env,
                detached: true,
                stdio: 'ignore',
            });
            child.unref();
        }
        catch {
            // If respawn fails, do not exit blindly
            return;
        }
        setTimeout(() => {
            process.exit(0);
        }, 250);
    }, delayMs);
}
//# sourceMappingURL=restart-helper.js.map