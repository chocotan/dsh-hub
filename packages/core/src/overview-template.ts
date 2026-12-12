export const OVERVIEW_PROMPT_VERSION = 'v3-editorial';

export const DEFAULT_DEEPSEEK_MAX_TOKENS = 4096;
export const MIN_OVERVIEW_ZH_CHARS = 420;
export const MIN_OVERVIEW_EN_WORDS = 180;
export const MIN_OVERVIEW_SECTIONS = 4;

export interface OverviewQualityReport {
  ok: boolean;
  reasons: string[];
  sectionCount: number;
  lengthMetric: number;
}

/**
 * Validates that an AI-generated plugin overview meets our editorial depth bar
 * instead of being a lazy 20–30 character blurb or raw HTML badge dump.
 */
export function validateOverviewQuality(
  markdown: string | null | undefined,
  lang: 'zh' | 'en',
): OverviewQualityReport {
  const text = (markdown ?? '').trim();
  const reasons: string[] = [];

  if (!text) {
    return { ok: false, reasons: ['Empty overview'], sectionCount: 0, lengthMetric: 0 };
  }

  const headings = text.match(/^###\s+\S+/gm) ?? [];
  const sectionCount = headings.length;
  if (sectionCount < MIN_OVERVIEW_SECTIONS) {
    reasons.push(`Expected at least ${MIN_OVERVIEW_SECTIONS} ### sections, got ${sectionCount}`);
  }

  if (/<img\b|shields\.io/i.test(text)) {
    reasons.push('Contains raw badge/image HTML copied from README');
  }

  let lengthMetric: number;
  if (lang === 'zh') {
    // Count meaningful non-whitespace characters
    lengthMetric = text.replace(/\s+/g, '').length;
    if (lengthMetric < MIN_OVERVIEW_ZH_CHARS) {
      reasons.push(`Chinese overview too short (${lengthMetric} chars, minimum ${MIN_OVERVIEW_ZH_CHARS})`);
    }
  } else {
    lengthMetric = text.split(/\s+/).filter(Boolean).length;
    if (lengthMetric < MIN_OVERVIEW_EN_WORDS) {
      reasons.push(`English overview too short (${lengthMetric} words, minimum ${MIN_OVERVIEW_EN_WORDS})`);
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
    sectionCount,
    lengthMetric,
  };
}

/**
 * Canonical 5-section editorial plugin introduction prompt shared by both
 * Cloudflare PluginEnricherDO and local/CI batch enrichment scripts.
 */
export function buildEditorialOverviewInstructions(categories: readonly string[]): string {
  return [
    'You are a senior technical editor writing authoritative plugin guides for the DeepSeek Harness (DSH) Plugin Registry.',
    `Assign ONE primary category strictly from these ${categories.length} canonical DSH categories: ${categories.join(', ')}.`,
    '',
    'Write an ORIGINAL, deeply informative editorial introduction (NOT a 2-sentence blurb and NOT a copy-paste of raw README) following this EXACT 5-section Markdown template:',
    '',
    'For `overview_zh` (600–950 Chinese characters, crisp natural Chinese, concrete technical value; do NOT exceed 1,000 chars):',
    '### 解决什么痛点',
    '（100–150字：直击在没有该插件前 DeepSeek Harness 用户面临的具体麻烦，以及装上后立刻带来的改变。）',
    '### 装上它有什么好处',
    '（3–4条加粗小标题列表 `- **核心收益**：具体机制与实打实的效果`，严禁“功能强大、体验极佳”等空话。）',
    '### 在 DeepSeek Harness 中怎么工作',
    '（120–200字：结合真实 manifest/README 说明挂载入口——如侧边栏/插件页 Tab/设置页/斜杠命令/Agent 工具，数据存本地还是远端，是否依赖外部服务或命令行工具。）',
    '### 适合谁用',
    '（2–3类明确用户画像或典型使用情境，帮读者 5 秒判断自己需不需要装。）',
    '### 上手配置与注意事项',
    '（80–150字：说明装完后的关键配置步骤、兼容版本或使用边界，如 API Key、重启生效、GitHub allowBuilds 等。）',
    '',
    'For `overview_en` (350–550 English words; do NOT exceed 600 words) using the matching 5 `###` headings:',
    '### What Problem It Solves',
    '### Key Benefits',
    '### How It Works in DeepSeek Harness',
    '### Who Should Use It',
    '### Setup & Caveats',
    '',
    'Strict truthfulness rules:',
    '- Ground every claim in the supplied metadata, package.json, and README. Never invent fake commands, routes, or config keys.',
    '- Do NOT include HTML tags, img tags, or shields.io badges inside `overview_zh` or `overview_en`.',
  ].join('\n');
}

export function buildEditorialUserContext(params: {
  name: string;
  slug: string;
  npmName?: string | null;
  repoUrl?: string | null;
  description?: string | null;
  harnessCompat?: string | null;
  installCmd?: string | null;
  ruleCategoryHint?: string | null;
  readme?: string | null;
  packageJsonSnippet?: string | null;
}): string {
  const parts = [
    `Plugin Name: ${params.name}`,
    `Slug: ${params.slug}`,
    params.npmName ? `npm Package: ${params.npmName}` : null,
    params.repoUrl ? `Repository: ${params.repoUrl}` : null,
    params.harnessCompat ? `engines.dsh: ${params.harnessCompat}` : null,
    params.installCmd ? `Install Command: ${params.installCmd}` : null,
    params.description ? `Short Description: ${params.description}` : null,
    params.ruleCategoryHint ? `Rule Pre-classification Hint: ${params.ruleCategoryHint}` : null,
  ].filter(Boolean);

  if (params.packageJsonSnippet) {
    parts.push(`\n--- package.json (excerpt) ---\n${params.packageJsonSnippet.slice(0, 2500)}`);
  }
  if (params.readme) {
    parts.push(`\n--- README (excerpt) ---\n${params.readme.slice(0, 10_000)}`);
  }

  return parts.join('\n');
}
