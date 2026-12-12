import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
const INSTALL_TIMEOUT_MS = 180_000;
const CHINA_NPM_REGISTRY = 'https://registry.npmmirror.com/';
function resolveDshLaunch() {
    const entry = process.argv[1];
    if (entry && !entry.includes('vitest') && /\.(m?[jt]s|cjs)$|bin\/dsh$/i.test(entry)) {
        const absEntry = resolve(entry);
        return {
            file: process.execPath,
            prefixArgs: [...process.execArgv, absEntry],
            cwd: dirname(absEntry),
        };
    }
    return {
        file: process.platform === 'win32' ? 'dsh.cmd' : 'dsh',
        prefixArgs: [],
        cwd: process.cwd(),
    };
}
function buildSpawnEnv(dshHome, region) {
    const env = {
        ...process.env,
        CI: 'true',
        DSH_HOME: dshHome,
    };
    // Write both npm_config_registry and PNPM_CONFIG_REGISTRY (pnpm v11 reads PNPM_CONFIG_*)
    if (region === 'china' && !env.npm_config_registry && !env.PNPM_CONFIG_REGISTRY) {
        env.npm_config_registry = CHINA_NPM_REGISTRY;
        env.PNPM_CONFIG_REGISTRY = CHINA_NPM_REGISTRY;
    }
    return env;
}
function killProcessGroup(child) {
    if (!child.pid)
        return;
    try {
        if (process.platform !== 'win32') {
            process.kill(-child.pid, 'SIGTERM');
            setTimeout(() => {
                try {
                    if (child.pid && !child.killed)
                        process.kill(-child.pid, 'SIGKILL');
                }
                catch {
                    // already exited
                }
            }, 3_000).unref();
        }
        else {
            child.kill('SIGTERM');
        }
    }
    catch {
        // already exited
    }
}
/**
 * Strategy B: Spawns `dsh plugin --profile <name> add|remove <target>` when
 * native `ctx.pluginManager` is unavailable (e.g. DSH 0.1.x hosts).
 */
export class DshCliInstallerStrategy {
    mode = 'cli';
    #getProfile;
    #activeChild = null;
    #cancelled = false;
    constructor(getProfile) {
        this.#getProfile = getProfile;
    }
    runCli(args, region, callbacks, applicationOnSuccess, restartReasonOnSuccess) {
        const profile = this.#getProfile();
        const launch = resolveDshLaunch();
        const fullArgs = [...launch.prefixArgs, 'plugin', '--profile', profile.name, ...args];
        this.#cancelled = false;
        callbacks.onPhase('running');
        callbacks.onLog(`$ dsh plugin --profile ${profile.name} ${args.join(' ')}`);
        return new Promise((resolvePromise) => {
            const child = spawn(launch.file, fullArgs, {
                cwd: launch.cwd,
                env: buildSpawnEnv(profile.dshHome, region),
                stdio: ['ignore', 'pipe', 'pipe'],
                detached: process.platform !== 'win32',
            });
            this.#activeChild = child;
            let timedOut = false;
            const timer = setTimeout(() => {
                timedOut = true;
                callbacks.onLog('Operation timed out after 180s; terminating process group.');
                killProcessGroup(child);
            }, INSTALL_TIMEOUT_MS);
            const handleChunk = (buf) => {
                const lines = buf.toString('utf8').split(/\r?\n/);
                for (const line of lines) {
                    const trimmed = line.trimEnd();
                    if (!trimmed)
                        continue;
                    callbacks.onLog(trimmed);
                    if (/resolving/i.test(trimmed))
                        callbacks.onPhase('resolving');
                    else if (/download|fetch/i.test(trimmed))
                        callbacks.onPhase('downloading');
                    else if (/link|install|add/i.test(trimmed))
                        callbacks.onPhase('linking');
                }
            };
            child.stdout?.on('data', handleChunk);
            child.stderr?.on('data', handleChunk);
            child.on('error', (err) => {
                clearTimeout(timer);
                this.#activeChild = null;
                resolvePromise({
                    ok: false,
                    exitCode: 1,
                    application: null,
                    restartReason: null,
                    error: err.message,
                });
            });
            child.on('close', (code) => {
                clearTimeout(timer);
                this.#activeChild = null;
                const exitCode = code ?? 1;
                if (this.#cancelled) {
                    resolvePromise({
                        ok: false,
                        exitCode,
                        cancelled: true,
                        application: null,
                        restartReason: null,
                        error: 'Cancelled by user',
                    });
                    return;
                }
                if (timedOut) {
                    resolvePromise({
                        ok: false,
                        exitCode: 124,
                        application: null,
                        restartReason: null,
                        error: 'Timed out after 180s',
                    });
                    return;
                }
                if (exitCode === 0) {
                    resolvePromise({
                        ok: true,
                        exitCode: 0,
                        application: applicationOnSuccess,
                        restartReason: restartReasonOnSuccess,
                    });
                    return;
                }
                resolvePromise({
                    ok: false,
                    exitCode,
                    application: null,
                    restartReason: null,
                    error: `dsh plugin exited with code ${exitCode}`,
                });
            });
        });
    }
    install(spec, opts, callbacks) {
        return this.runCli(['add', spec], opts.region, callbacks, 'applied', null);
    }
    upgrade(packageName, targetVersion, opts, callbacks) {
        return this.runCli(['add', `${packageName}@${targetVersion}`], opts.region, callbacks, 'restart-required', 'Restart DSH to reload upgraded plugin code.');
    }
    uninstall(packageName, _opts, callbacks) {
        return this.runCli(['remove', packageName], 'global', callbacks, 'applied', null);
    }
    async cancel() {
        this.#cancelled = true;
        if (this.#activeChild) {
            killProcessGroup(this.#activeChild);
        }
    }
}
//# sourceMappingURL=dsh-cli.js.map