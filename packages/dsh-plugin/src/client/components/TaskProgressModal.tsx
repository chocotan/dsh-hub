import React from 'react';
import type { TaskKind, TaskState, UiLang } from '../../shared/types.js';

export interface TaskProgressModalProps {
  task: TaskState;
  lang: UiLang;
  t: (key: string) => string;
  restartAvailable: boolean;
  restarting: boolean;
  onCancel: () => void;
  onRestartHost: () => void;
  onClose: () => void;
}

function getTaskTitle(kind: TaskKind | null, status: TaskState['status'], lang: UiLang): string {
  const isZh = lang === 'zh';
  const isJa = lang === 'ja';
  const actionMap: Record<TaskKind, { running: [string, string, string]; done: [string, string, string]; fail: [string, string, string] }> = {
    install: {
      running: ['正在安装插件', 'Installing Plugin', 'プラグインをインストール中'],
      done: ['插件安装完成', 'Plugin Installed', 'インストール完了'],
      fail: ['插件安装失败', 'Installation Failed', 'インストール失敗'],
    },
    upgrade: {
      running: ['正在更新插件', 'Updating Plugin', 'プラグインを更新中'],
      done: ['插件更新完成', 'Plugin Updated', 'アップデート完了'],
      fail: ['插件更新失败', 'Update Failed', 'アップデート失敗'],
    },
    'upgrade-all': {
      running: ['正在批量更新插件', 'Updating Plugins', 'プラグインを一括更新中'],
      done: ['批量更新完成', 'All Plugins Updated', '一括アップデート完了'],
      fail: ['批量更新失败', 'Batch Update Failed', '一括アップデート失敗'],
    },
    uninstall: {
      running: ['正在卸载插件', 'Uninstalling Plugin', 'プラグインを削除中'],
      done: ['插件已卸载', 'Plugin Removed', '削除完了'],
      fail: ['插件卸载失败', 'Uninstall Failed', '削除失敗'],
    },
  };

  const idx = isZh ? 0 : isJa ? 2 : 1;
  if (status === 'cancelled') {
    return isZh ? '任务已取消' : isJa ? 'キャンセルされました' : 'Task Cancelled';
  }
  const entry = kind ? actionMap[kind] : actionMap.install;
  if (status === 'running') return entry.running[idx]!;
  if (status === 'succeeded') return entry.done[idx]!;
  return entry.fail[idx]!;
}

export function TaskProgressModal({
  task,
  lang,
  t,
  restartAvailable,
  restarting,
  onCancel,
  onRestartHost,
  onClose,
}: TaskProgressModalProps): React.ReactElement {
  const isZh = lang === 'zh';
  const isRunning = task.status === 'running';
  const isSucceeded = task.status === 'succeeded';
  const isFailed = task.status === 'failed';
  const isCancelled = task.status === 'cancelled';

  const [confirmRestart, setConfirmRestart] = React.useState(false);
  const logBoxRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = logBoxRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [task.logs.length]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRunning) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isRunning, onClose]);

  const title = getTaskTitle(task.kind, task.status, lang);

  return (
    <div
      className="ds-modal-backdrop"
      onClick={() => {
        if (!isRunning) onClose();
      }}
    >
      <div
        className="ds-modal"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {isRunning && <span className="ds-spinner" aria-hidden="true" />}
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{title}</h2>
            <span
              className={`ds-badge ${
                isSucceeded
                  ? 'ds-badge-ok'
                  : isRunning
                    ? 'ds-badge-accent'
                    : isFailed
                      ? 'ds-badge-danger'
                      : ''
              }`}
            >
              {isRunning
                ? task.phase
                : isSucceeded
                  ? t('taskDone')
                  : isCancelled
                    ? t('taskCancelled')
                    : t('taskFailed')}
            </span>
          </div>
          {!isRunning && (
            <button type="button" className="ds-btn ds-btn-sm" onClick={onClose}>
              {t('close')}
            </button>
          )}
        </div>

        {task.target && (
          <div className="ds-mono" style={{ fontSize: 12, color: 'var(--ds-muted)', marginTop: 6, wordBreak: 'break-all' }}>
            {task.target}
          </div>
        )}

        {isRunning && (
          <div className="ds-progress-track" aria-hidden="true">
            <div className="ds-progress-bar" />
          </div>
        )}

        {isSucceeded && task.application !== 'restart-required' && (
          <div
            className="ds-alert"
            style={{
              marginTop: 14,
              marginBottom: 0,
              borderColor: 'rgba(16, 185, 129, 0.4)',
              color: 'var(--ds-ok)',
            }}
          >
            ✓ {isZh ? '操作已成功应用，插件状态已刷新。' : 'Completed and applied successfully.'}
          </div>
        )}

        {task.application === 'restart-required' && (
          <div className="ds-alert ds-alert-warn" style={{ marginTop: 14, marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>{task.restartReason ?? t('restartRequired')}</span>
              {restartAvailable && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {confirmRestart ? (
                    <>
                      <button
                        type="button"
                        className="ds-btn ds-btn-primary ds-btn-sm"
                        disabled={restarting}
                        onClick={() => {
                          setConfirmRestart(false);
                          onRestartHost();
                        }}
                      >
                        {t('confirmRestart')}
                      </button>
                      <button
                        type="button"
                        className="ds-btn ds-btn-sm"
                        onClick={() => setConfirmRestart(false)}
                      >
                        {t('cancel')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="ds-btn ds-btn-primary ds-btn-sm"
                      disabled={restarting}
                      onClick={() => setConfirmRestart(true)}
                    >
                      {t('restartNow')}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {task.error && (
          <div className="ds-alert ds-alert-err" style={{ marginTop: 14, marginBottom: 0, wordBreak: 'break-word' }}>
            {task.error}
          </div>
        )}

        <div style={{ marginTop: 14 }}>
          <div className="ds-section-label" style={{ marginBottom: 6 }}>
            {isZh ? '执行日志' : 'Output Log'}
          </div>
          <div ref={logBoxRef} className="ds-task-logs" style={{ marginTop: 0, maxHeight: 220, minHeight: 72 }}>
            {task.logs.length > 0
              ? task.logs.join('\n')
              : isRunning
                ? isZh
                  ? '正在准备执行...'
                  : 'Preparing...'
                : isZh
                  ? '暂无日志输出。'
                  : 'No log output.'}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          {isRunning ? (
            <>
              <button type="button" className="ds-btn ds-btn-sm" onClick={onClose}>
                {isZh ? '后台运行' : 'Run in Background'}
              </button>
              <button type="button" className="ds-btn ds-btn-danger ds-btn-sm" onClick={onCancel}>
                {t('cancel')}
              </button>
            </>
          ) : (
            <button type="button" className="ds-btn ds-btn-primary" onClick={onClose}>
              {isZh ? '完成' : 'Done'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
