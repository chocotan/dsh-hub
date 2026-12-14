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
 * Canonical 4-section readable plugin introduction prompt shared by both
 * Cloudflare PluginEnricherDO and local/CI batch enrichment scripts.
 */
export function buildEditorialOverviewInstructions(categories: readonly string[]): string {
  return [
    'You are a senior technical editor writing clear, human-readable plugin introductions (介绍, NOT step-by-step manuals) for the DeepSeek Harness (DSH) Plugin Registry.',
    `Assign ONE primary category strictly from these ${categories.length} canonical DSH categories: ${categories.join(', ')}.`,
    '',
    'Write an ORIGINAL, plain-spoken, easy-to-read plugin introduction — NOT a jargon dump, NOT a copy-paste of raw README, and NEVER starting with robotic templates like "没有 xxx 插件时……".',
    '',
    'For `tldr_zh` (25–65 Chinese characters):',
    '- Write ONE smooth, plain-spoken Chinese sentence introducing what the plugin is and what it does for the user.',
    '- Do NOT list raw internal function names, CLI flags, or 10 comma-separated buzzwords. A developer should understand it in 2 seconds.',
    '',
    'For `overview_zh` (500–850 Chinese characters, clear natural Chinese, concrete & scannable; do NOT exceed 950 chars) using these 4 Markdown sections:',
    '### 这是什么插件',
    '（100–160字：用自然平实的中文直接介绍插件定位、核心能力和主要用途，像资深工程师向同事口头推荐工具一样好读；严禁“没有它时……”的模板开头。）',
    '### 核心功能亮点',
    '（3–4条加粗小标题列表 `- **核心能力**：用人话讲清能做什么、带来什么具体效果`，少堆内部函数名和晦涩缩写，严禁“功能强大、体验极佳”等空话。）',
    '### 适用场景与工作方式',
    '（120–180字：说明在 DeepSeek Harness 中大致怎样交互（如侧边栏面板、斜杠命令、自动触发技能或工具），数据存在本地还是云端，以及最适合哪类用户。）',
    '### 安装前了解',
    '（60–120字：简明说明前置条件、兼容范围或局限，例如是否需要外部 CLI/API Key、支持哪些系统，不写冗长安装教程。）',
    '',
    'For `overview_en` (280–480 English words; do NOT exceed 550 words) using the matching 4 `###` headings:',
    '### What It Is',
    '### Key Capabilities',
    '### How It Works & Best For',
    '### Good to Know Before Installing',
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
