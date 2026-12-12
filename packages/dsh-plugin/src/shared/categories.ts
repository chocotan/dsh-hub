import type { UiLang } from './types.js';

export const DSH_CATEGORY_LABELS: Record<string, Record<UiLang, string>> = {
  agi: { en: 'AGI Architecture', zh: 'AGI 架构探索', ja: 'AGI アーキテクチャ' },
  ui: { en: 'UI Enhancements', zh: 'UI 增强', ja: 'UI 拡張' },
  usage: { en: 'Usage & Billing', zh: '用量与计费', ja: '利用量・課金' },
  theme: { en: 'Themes', zh: '主题与外观', ja: 'テーマ' },
  model: { en: 'Models & Providers', zh: '模型与账号接入', ja: 'モデル連携' },
  identity: { en: 'Identity & Comm', zh: '身份与通信', ja: 'アイデンティティ' },
  session: { en: 'Sessions', zh: '会话与消息', ja: 'セッション' },
  memory: { en: 'Memory', zh: '记忆', ja: 'メモリ' },
  tools: { en: 'Tools & Capabilities', zh: '工具与能力', ja: 'ツール・機能' },
  wsl: { en: 'WSL & Windows', zh: 'WSL 与 Windows', ja: 'WSL・Windows' },
  browser: { en: 'Browser & Web', zh: '浏览器与网页', ja: 'ブラウザ' },
  vision: { en: 'Vision', zh: '视觉与多模态', ja: 'ビジョン' },
  voice: { en: 'Voice & Audio', zh: '语音与音频', ja: '音声' },
  docs: { en: 'Docs & Rendering', zh: '文档与渲染', ja: 'ドキュメント' },
  skill: { en: 'Skills', zh: '技能包', ja: 'スキルパック' },
  workflow: { en: 'Workflow', zh: '工作流与自动化', ja: 'ワークフロー' },
  git: { en: 'Git & Review', zh: 'Git 与代码评审', ja: 'Git・レビュー' },
  notify: { en: 'Notifications', zh: '通知与集成', ja: '通知・連携' },
  dev: { en: 'Dev & Runtime', zh: '开发与运行时', ja: '開発・ランタイム' },
  security: { en: 'Security', zh: '安全与权限', ja: 'セキュリティ' },
  remote: { en: 'Remote & Mobile', zh: '远程与移动端', ja: 'リモート' },
  market: { en: 'Markets & Managers', zh: '插件市场与管理', ja: '市場・管理' },
  fun: { en: 'Just for Fun', zh: '娱乐', ja: 'エンタメ' },
  coding: { en: 'Coding & Git', zh: '代码与 Git', ja: 'コーディング' },
  devops: { en: 'DevOps', zh: '运维部署', ja: 'DevOps' },
  database: { en: 'Database', zh: '数据库', ja: 'データベース' },
  search: { en: 'Search', zh: '检索', ja: '検索' },
  filesystem: { en: 'Filesystem', zh: '文件系统', ja: 'ファイル' },
  productivity: { en: 'Productivity', zh: '效率协作', ja: '生産性' },
  other: { en: 'Other', zh: '其他', ja: 'その他' },
};

export function categoryLabel(category: string, lang: UiLang): string {
  return DSH_CATEGORY_LABELS[category]?.[lang] ?? DSH_CATEGORY_LABELS[category]?.en ?? category;
}
