function formatNativeFailure(res, spec) {
    const code = res.error?.code;
    const diag = (res.error?.diagnostic ?? res.error?.message ?? '').trim();
    const pending = (res.pendingBuilds ?? [])
        .map((p) => (typeof p === 'string' ? p : p?.name ?? ''))
        .filter(Boolean);
    if (pending.length > 0) {
        return `Build scripts blocked by pnpm (${pending.join(', ')}). Approve them in pnpm-workspace.yaml allowBuilds or install via terminal: dsh plugin --profile web add ${spec}`;
    }
    switch (code) {
        case 'not-bundle':
            return `Package ${spec} does not declare a valid dsh.bundle manifest and cannot be installed as a DSH plugin.`;
        case 'already-installed':
            return `Plugin ${spec} is already installed in this profile.`;
        case 'incompatible-version': {
            const details = (res.error?.incompatible ?? [])
                .map((x) => `${x.name ?? spec}${x.required ? ` (requires DSH ${x.required})` : ''}`)
                .join(', ');
            return `Incompatible DSH version${details ? `: ${details}` : ''}.`;
        }
        case 'unsupported-platform':
            return `Plugin ${spec} does not support this OS platform (${process.platform}).`;
        case 'invalid-spec':
            return `Invalid install spec: ${spec}`;
        case 'not-removable':
            return `Plugin ${spec} is marked non-removable by DSH.`;
        case 'bundle-in-use':
            return `Plugin ${spec} is currently in use; disable it before removing.`;
        case 'stop-profile':
            return `Stop the active DSH profile before removing ${spec}.`;
        case 'management-required':
            return `Cannot disable or remove ${spec} because it provides plugin management.`;
        default:
            break;
    }
    if (diag) {
        // Keep concise error summary while full output goes into callbacks.onLog
        const lines = diag.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const tail = lines.slice(-3).join(' | ');
        return tail.length > 260 ? `${tail.slice(0, 257)}...` : tail;
    }
    if (res.packageResult?.timedOut) {
        return `Installation timed out for ${spec}${res.failedAt ? ` (${res.failedAt})` : ''}.`;
    }
    if (res.packageResult?.output) {
        const lines = res.packageResult.output.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const tail = lines.slice(-3).join(' | ');
        if (tail)
            return tail.length > 260 ? `${tail.slice(0, 257)}...` : tail;
    }
    return code ? `DSH PluginManager failed (${code}) for ${spec}` : `DSH PluginManager failed for ${spec}`;
}
function evaluateNativeResult(params) {
    const { res, spec, actionLabel, defaultApplication, defaultRestartReason, callbacks } = params;
    if (res && res.application === 'cancelled') {
        callbacks.onLog(`${actionLabel} cancelled for ${spec}.`);
        return {
            ok: false,
            exitCode: 1,
            cancelled: true,
            application: null,
            restartReason: null,
            error: 'Cancelled by user',
        };
    }
    if (res && (res.application === 'failed' || res.error)) {
        const rawOutput = res.packageResult?.output ?? res.error?.diagnostic ?? '';
        if (rawOutput) {
            for (const line of rawOutput.split(/\r?\n/).slice(-25)) {
                const trimmed = line.trimEnd();
                if (trimmed)
                    callbacks.onLog(trimmed);
            }
        }
        const errMsg = formatNativeFailure(res, spec);
        callbacks.onLog(`${actionLabel} failed: ${errMsg}`);
        return {
            ok: false,
            exitCode: typeof res.packageResult?.exitCode === 'number' && res.packageResult.exitCode !== 0
                ? res.packageResult.exitCode
                : 1,
            application: null,
            restartReason: null,
            error: errMsg,
        };
    }
    const application = res?.application === 'restart-required'
        ? 'restart-required'
        : res?.application === 'applied'
            ? 'applied'
            : defaultApplication;
    const restartReason = application === 'restart-required'
        ? (res?.restartReason ?? defaultRestartReason)
        : null;
    callbacks.onLog(`${actionLabel} completed for ${spec} (${application}).`);
    return {
        ok: true,
        exitCode: 0,
        application,
        restartReason,
    };
}
function mirrorRegistryUrl(region) {
    return region === 'china' ? 'https://registry.npmmirror.com' : undefined;
}
/**
 * Strategy A: Delegates plugin install/upgrade/uninstall directly to DeepSeek Harness's
 * native `ctx.pluginManager` service (DSH 0.2.2+).
 *
 * Advantages:
 * - Keeps DSH's in-memory bundle state & `plugin-manager/changed` events synchronized.
 * - Surfaces exact `application: 'applied' | 'restart-required'` + `restartReason`.
 * - Streams real `plugin-manager/install-log` events to the store UI.
 */
export class NativePluginManagerStrategy {
    mode = 'native-plugin-manager';
    #getManager;
    #events;
    constructor(getManager, events) {
        this.#getManager = getManager;
        this.#events = events;
    }
    subscribeLogs(requestId, callbacks) {
        const disposers = [];
        if (typeof this.#events?.on === 'function') {
            try {
                const offLog = this.#events.on('plugin-manager/install-log', (payload) => {
                    if (!payload || typeof payload !== 'object')
                        return;
                    const p = payload;
                    if (p.requestId && p.requestId !== requestId)
                        return;
                    const text = p.line ?? p.chunk ?? p.text;
                    if (typeof text === 'string' && text.trim()) {
                        callbacks.onLog(text.trimEnd());
                    }
                });
                if (typeof offLog === 'function')
                    disposers.push(offLog);
            }
            catch {
                // optional event
            }
            try {
                const offState = this.#events.on('plugin-manager/install-state', (payload) => {
                    if (!payload || typeof payload !== 'object')
                        return;
                    const p = payload;
                    if (p.requestId && p.requestId !== requestId)
                        return;
                    const phase = p.phase ?? p.state;
                    if (typeof phase === 'string' && phase)
                        callbacks.onPhase(phase);
                });
                if (typeof offState === 'function')
                    disposers.push(offState);
            }
            catch {
                // optional event
            }
        }
        return () => {
            for (const off of disposers) {
                try {
                    off();
                }
                catch {
                    // ignore
                }
            }
        };
    }
    async install(spec, opts, callbacks) {
        const pm = this.#getManager();
        if (typeof pm?.installBundle !== 'function') {
            return {
                ok: false,
                exitCode: 1,
                application: null,
                restartReason: null,
                error: 'Native pluginManager.installBundle is unavailable',
            };
        }
        const unsubscribe = this.subscribeLogs(opts.requestId, callbacks);
        callbacks.onPhase('installing');
        callbacks.onLog(`Installing ${spec} via DSH PluginManager...`);
        try {
            const registry = mirrorRegistryUrl(opts.region);
            const res = await pm.installBundle(spec, {
                requestId: opts.requestId,
                ...(registry ? { registry } : {}),
            });
            return evaluateNativeResult({
                res,
                spec,
                actionLabel: 'Install',
                defaultApplication: 'applied',
                defaultRestartReason: null,
                callbacks,
            });
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const cancelled = /cancel|abort/i.test(msg);
            callbacks.onLog(`Install failed: ${msg}`);
            return {
                ok: false,
                exitCode: 1,
                cancelled,
                application: null,
                restartReason: null,
                error: msg,
            };
        }
        finally {
            unsubscribe();
        }
    }
    async upgrade(packageName, targetVersion, opts, callbacks) {
        const pm = this.#getManager();
        const spec = `${packageName}@${targetVersion}`;
        const unsubscribe = this.subscribeLogs(opts.requestId, callbacks);
        callbacks.onPhase('upgrading');
        callbacks.onLog(`Upgrading ${packageName} to ${targetVersion} via DSH PluginManager...`);
        try {
            const registry = mirrorRegistryUrl(opts.region);
            let res;
            if (typeof pm?.updateBundle === 'function') {
                res = await pm.updateBundle(packageName, targetVersion, {
                    requestId: opts.requestId,
                    ...(registry ? { registry } : {}),
                });
            }
            else if (typeof pm?.installBundle === 'function') {
                res = await pm.installBundle(spec, {
                    requestId: opts.requestId,
                    ...(registry ? { registry } : {}),
                });
            }
            else {
                return {
                    ok: false,
                    exitCode: 1,
                    application: null,
                    restartReason: null,
                    error: 'Native pluginManager upgrade method is unavailable',
                };
            }
            return evaluateNativeResult({
                res,
                spec,
                actionLabel: 'Upgrade',
                defaultApplication: 'restart-required',
                defaultRestartReason: 'Restart DSH to load upgraded plugin code.',
                callbacks,
            });
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const cancelled = /cancel|abort/i.test(msg);
            callbacks.onLog(`Upgrade failed: ${msg}`);
            return {
                ok: false,
                exitCode: 1,
                cancelled,
                application: null,
                restartReason: null,
                error: msg,
            };
        }
        finally {
            unsubscribe();
        }
    }
    async uninstall(packageName, opts, callbacks) {
        const pm = this.#getManager();
        if (typeof pm?.removeBundle !== 'function') {
            return {
                ok: false,
                exitCode: 1,
                application: null,
                restartReason: null,
                error: 'Native pluginManager.removeBundle is unavailable',
            };
        }
        const unsubscribe = this.subscribeLogs(opts.requestId, callbacks);
        callbacks.onPhase('removing');
        callbacks.onLog(`Removing ${packageName} via DSH PluginManager...`);
        try {
            const res = await pm.removeBundle(packageName);
            return evaluateNativeResult({
                res,
                spec: packageName,
                actionLabel: 'Remove',
                defaultApplication: 'applied',
                defaultRestartReason: null,
                callbacks,
            });
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            callbacks.onLog(`Remove failed: ${msg}`);
            return {
                ok: false,
                exitCode: 1,
                application: null,
                restartReason: null,
                error: msg,
            };
        }
        finally {
            unsubscribe();
        }
    }
    async cancel(requestId) {
        const pm = this.#getManager();
        if (typeof pm?.cancelInstall === 'function') {
            try {
                await pm.cancelInstall(requestId);
            }
            catch {
                // ignore cancel race
            }
        }
    }
}
//# sourceMappingURL=plugin-manager.js.map