import { randomUUID } from 'node:crypto';
const MAX_LOG_LINES = 200;
export class TaskCoordinator {
    #getStrategy;
    #state = {
        id: null,
        kind: null,
        target: null,
        status: 'idle',
        phase: 'idle',
        startedAt: null,
        finishedAt: null,
        exitCode: null,
        application: null,
        restartReason: null,
        error: null,
        logs: [],
    };
    #activeStrategy = null;
    #cancelBatch = false;
    constructor(getStrategy) {
        this.#getStrategy = getStrategy;
    }
    getMode() {
        return this.#getStrategy().mode;
    }
    isBusy() {
        return this.#state.status === 'running';
    }
    getSnapshot() {
        return {
            ...this.#state,
            logs: [...this.#state.logs],
        };
    }
    pushLog(line) {
        this.#state.logs.push(line.slice(0, 1000));
        if (this.#state.logs.length > MAX_LOG_LINES) {
            this.#state.logs.splice(0, this.#state.logs.length - MAX_LOG_LINES);
        }
    }
    beginTask(kind, target) {
        const id = randomUUID();
        this.#cancelBatch = false;
        this.#state = {
            id,
            kind,
            target,
            status: 'running',
            phase: 'starting',
            startedAt: Date.now(),
            finishedAt: null,
            exitCode: null,
            application: null,
            restartReason: null,
            error: null,
            logs: [],
        };
        return id;
    }
    startInstall(spec, region) {
        if (this.isBusy())
            return null;
        const strategy = this.#getStrategy();
        const id = this.beginTask('install', spec);
        this.#activeStrategy = strategy;
        void strategy
            .install(spec, { requestId: id, region }, {
            onPhase: (phase) => {
                if (this.#state.id === id)
                    this.#state.phase = phase;
            },
            onLog: (line) => {
                if (this.#state.id === id)
                    this.pushLog(line);
            },
        })
            .then((outcome) => {
            if (this.#state.id !== id)
                return;
            this.#state.finishedAt = Date.now();
            this.#state.exitCode = outcome.exitCode;
            this.#state.application = outcome.application;
            this.#state.restartReason = outcome.restartReason;
            this.#state.error = outcome.error ?? null;
            this.#state.status = outcome.cancelled ? 'cancelled' : outcome.ok ? 'succeeded' : 'failed';
            this.#state.phase = this.#state.status;
        })
            .finally(() => {
            if (this.#activeStrategy === strategy)
                this.#activeStrategy = null;
        });
        return this.getSnapshot();
    }
    startUpgrade(packageName, targetVersion, region) {
        if (this.isBusy())
            return null;
        const strategy = this.#getStrategy();
        const id = this.beginTask('upgrade', `${packageName}@${targetVersion}`);
        this.#activeStrategy = strategy;
        void strategy
            .upgrade(packageName, targetVersion, { requestId: id, region }, {
            onPhase: (phase) => {
                if (this.#state.id === id)
                    this.#state.phase = phase;
            },
            onLog: (line) => {
                if (this.#state.id === id)
                    this.pushLog(line);
            },
        })
            .then((outcome) => {
            if (this.#state.id !== id)
                return;
            this.#state.finishedAt = Date.now();
            this.#state.exitCode = outcome.exitCode;
            this.#state.application = outcome.application;
            this.#state.restartReason = outcome.restartReason;
            this.#state.error = outcome.error ?? null;
            this.#state.status = outcome.cancelled ? 'cancelled' : outcome.ok ? 'succeeded' : 'failed';
            this.#state.phase = this.#state.status;
        })
            .finally(() => {
            if (this.#activeStrategy === strategy)
                this.#activeStrategy = null;
        });
        return this.getSnapshot();
    }
    startUpgradeAll(targets, region) {
        if (this.isBusy())
            return null;
        const strategy = this.#getStrategy();
        const label = `${targets.length} plugins`;
        const id = this.beginTask('upgrade-all', label);
        this.#activeStrategy = strategy;
        void (async () => {
            let needsRestart = false;
            let restartReason = null;
            const failures = [];
            for (let i = 0; i < targets.length; i++) {
                if (this.#cancelBatch)
                    break;
                const item = targets[i];
                this.#state.phase = `upgrading ${i + 1}/${targets.length}: ${item.packageName}`;
                this.pushLog(`[${i + 1}/${targets.length}] Upgrading ${item.packageName}@${item.targetVersion}...`);
                const res = await strategy.upgrade(item.packageName, item.targetVersion, { requestId: id, region }, {
                    onPhase: () => { },
                    onLog: (line) => this.pushLog(line),
                });
                if (res.cancelled) {
                    this.#cancelBatch = true;
                    break;
                }
                if (!res.ok) {
                    failures.push(`${item.packageName}: ${res.error ?? 'failed'}`);
                }
                else if (res.application === 'restart-required') {
                    needsRestart = true;
                    restartReason = res.restartReason ?? 'Restart DSH to reload upgraded plugins.';
                }
            }
            if (this.#state.id !== id)
                return;
            this.#state.finishedAt = Date.now();
            if (this.#cancelBatch) {
                this.#state.status = 'cancelled';
                this.#state.phase = 'cancelled';
                this.#state.exitCode = 1;
                this.#state.error = 'Cancelled by user';
            }
            else if (failures.length > 0) {
                this.#state.status = 'failed';
                this.#state.phase = 'failed';
                this.#state.exitCode = 1;
                this.#state.error = failures.join('; ');
                this.#state.application = needsRestart ? 'restart-required' : null;
                this.#state.restartReason = restartReason;
            }
            else {
                this.#state.status = 'succeeded';
                this.#state.phase = 'succeeded';
                this.#state.exitCode = 0;
                this.#state.application = needsRestart ? 'restart-required' : 'applied';
                this.#state.restartReason = restartReason;
            }
        })().finally(() => {
            if (this.#activeStrategy === strategy)
                this.#activeStrategy = null;
        });
        return this.getSnapshot();
    }
    startUninstall(packageName) {
        if (this.isBusy())
            return null;
        const strategy = this.#getStrategy();
        const id = this.beginTask('uninstall', packageName);
        this.#activeStrategy = strategy;
        void strategy
            .uninstall(packageName, { requestId: id }, {
            onPhase: (phase) => {
                if (this.#state.id === id)
                    this.#state.phase = phase;
            },
            onLog: (line) => {
                if (this.#state.id === id)
                    this.pushLog(line);
            },
        })
            .then((outcome) => {
            if (this.#state.id !== id)
                return;
            this.#state.finishedAt = Date.now();
            this.#state.exitCode = outcome.exitCode;
            this.#state.application = outcome.application;
            this.#state.restartReason = outcome.restartReason;
            this.#state.error = outcome.error ?? null;
            this.#state.status = outcome.cancelled ? 'cancelled' : outcome.ok ? 'succeeded' : 'failed';
            this.#state.phase = this.#state.status;
        })
            .finally(() => {
            if (this.#activeStrategy === strategy)
                this.#activeStrategy = null;
        });
        return this.getSnapshot();
    }
    async cancelActive() {
        if (!this.isBusy() || !this.#state.id)
            return false;
        this.#cancelBatch = true;
        if (this.#activeStrategy) {
            await this.#activeStrategy.cancel(this.#state.id);
        }
        return true;
    }
}
//# sourceMappingURL=coordinator.js.map