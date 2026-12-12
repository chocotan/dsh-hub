import type { Category } from './types.js';

/**
 * Canonical 23 DSH-native plugin categories aligned with the DeepSeek Harness
 * community ecosystem (awesome-dsh-plugin / dsh-market).
 */
export const DSH_PRIMARY_CATEGORIES = [
  'agi',
  'ui',
  'usage',
  'theme',
  'model',
  'identity',
  'session',
  'memory',
  'tools',
  'wsl',
  'browser',
  'vision',
  'voice',
  'docs',
  'skill',
  'workflow',
  'git',
  'notify',
  'dev',
  'security',
  'remote',
  'market',
  'fun',
] as const;

export type DshPrimaryCategory = (typeof DSH_PRIMARY_CATEGORIES)[number];

export interface ClassificationInput {
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  keywords?: readonly string[] | null;
  clientInject?: readonly string[] | null;
  readmeSnippet?: string | null;
}

export interface ClassificationResult {
  category: DshPrimaryCategory;
  confidence: 'high' | 'medium' | 'fallback';
  score: number;
  matchedRule: string | null;
}

interface CategoryRule {
  category: DshPrimaryCategory;
  /** High-precision domain patterns (match weight applied per field) */
  patterns: readonly RegExp[];
  /** Optional bonus weight when matched in package name/slug */
  nameBoost?: number;
}

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    category: 'market',
    patterns: [
      /\b(market|marketplace|plugin[-_\s]?store|plugin[-_\s]?market|plugin[-_\s]?catalog|community[-_\s]?plugins|plugin[-_\s]?manager)\b/i,
      /插件市场|插件商店|插件目录|插件索引/,
    ],
    nameBoost: 1.5,
  },
  {
    category: 'theme',
    patterns: [
      /\b(theme|themes|color[-_\s]?scheme|dark[-_\s]?mode|palette|appearance|tailwind|stylesheet|catppuccin|dracula|nord|tokyonight)\b/i,
      /主题|配色|外观|样式表/,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'usage',
    patterns: [
      /\b(cost|billing|usage|token[-_\s]?(meter|count|budget|stat|track)|quota|balance|credit|price|pricing|context[-_\s]?insight)\b/i,
      /用量|计费|费用|账单|余额|配额|token\s*统计/,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'notify',
    patterns: [
      /\b(notify|notification|alert|webhook|botqq|qqbot|qq[-_\s]?bot|wechat|wecom|feishu|lark|dingtalk|telegram|slack|discord|email|im[-_\s]?channel)\b/i,
      /通知|提醒|飞书|钉钉|企业微信|微信|机器人|QQ\s*Bot/i,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'remote',
    patterns: [
      /\b(remote|mobile|phone|ios|android|ssh|tailscale|p2p|relay|tunnel|across[-_\s]?devices|cross[-_\s]?device|remote[-_\s]?device|dispatch)\b/i,
      /远程|移动端|手机|跨设备|内网穿透/,
    ],
    nameBoost: 1.3,
  },
  {
    category: 'wsl',
    patterns: [
      /\b(wsl|wsl2|windows[-_\s]?(mcp|interop|desktop|parallel|window|automation)|win32|powershell)\b/i,
      /WSL|Windows\s*互操作|Windows\s*桌面/i,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'voice',
    patterns: [
      /\b(voice|audio|speech|tts|stt|asr|whisper|sensevoice|microphone|podcast|sound)\b/i,
      /语音|音频|朗读|语音输入|语音合成/,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'vision',
    patterns: [
      /\b(vision|multimodal|ocr|image[-_\s]?(gen|edit|understand|viewer)|screenshot|video[-_\s]?recap|canvas|diagram|kline|orbital|visuali[sz]ation)\b/i,
      /视觉|多模态|图像|识图|K\s*线|可视化/,
    ],
    nameBoost: 1.2,
  },
  {
    category: 'browser',
    patterns: [
      /\b(browser|playwright|puppeteer|selenium|chrome|chromium|cdp|web[-_\s]?search|free[-_\s]?search|scrape|crawler|fetch[-_\s]?web)\b/i,
      /浏览器|网页搜索|爬虫|抓包/,
    ],
    nameBoost: 1.3,
  },
  {
    category: 'security',
    patterns: [
      /\b(security|safety[-_\s]?gate|guard|audit|permission|sandbox|secret[-_\s]?scan|auth|firewall|redaction|policy|reverse[-_\s]?engineer|ida|ghidra)\b/i,
      /安全|权限|审计|危险操作|拦截|风控|逆向/,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'model',
    patterns: [
      /\b(model|provider|llm[-_\s]?proxy|gateway|openai|anthropic|claude|gemini|chatgpt|subscription|ollama|vllm|lmstudio|workbuddy|free[-_\s]?model|router|api[-_\s]?key)\b/i,
      /模型|账号接入|代理|网关|订阅|免费模型|多模型/,
    ],
    nameBoost: 1.3,
  },
  {
    category: 'memory',
    patterns: [
      /\b(memory|hindsight|rag|vector|embedding|knowledge[-_\s]?graph|knowledge[-_\s]?base|recall|long[-_\s]?term|second[-_\s]?brain|obsidian|notes?[-_\s]?kb|openviking)\b/i,
      /记忆|知识库|向量|长期记忆|笔记库/,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'session',
    patterns: [
      /\b(session|chat[-_\s]?manager|conversation|history|transcript|branch|archive[-_\s]?chat|session[-_\s]?log|log[-_\s]?extract|export[-_\s]?chat)\b/i,
      /会话|对话管理|聊天记录|归档会话|会话摘要|日志提取/,
    ],
    nameBoost: 1.3,
  },
  {
    category: 'git',
    patterns: [
      /\b(git|github|gitlab|pull[-_\s]?request|code[-_\s]?review|diff|worktree|commit|pr[-_\s]?review)\b/i,
      /代码评审|工作树|提交记录/,
    ],
    nameBoost: 1.2,
  },
  {
    category: 'agi',
    patterns: [
      /\b(agi|multi[-_\s]?agent|subagent|hive[-_\s]?runner|swarm|advisor|autonomous|self[-_\s]?reflect|orchestrat|agent[-_\s]?compare|chief[-_\s]?of[-_\s]?staff|agentic[-_\s]?canvas)\b/i,
      /多智能体|子代理|副驾|顾问|自主规划|多模型对比|群体智能/,
    ],
    nameBoost: 1.3,
  },
  {
    category: 'workflow',
    patterns: [
      /\b(workflow|automation|auto[-_\s]?task|cron|schedul|pipeline|task[-_\s]?board|kanban|trigger|director|batch)\b/i,
      /工作流|自动化|定时任务|任务看板|流水线/,
    ],
    nameBoost: 1.2,
  },
  {
    category: 'skill',
    patterns: [
      /\b(skill|skills|skill[-_\s]?pack|prompt[-_\s]?pack|playbook|slash[-_\s]?command)\b/i,
      /技能包|提示词包/,
    ],
    nameBoost: 1.1,
  },
  {
    category: 'docs',
    patterns: [
      /\b(docs?|markdown|pdf|docx|xlsx|pptx|mermaid|latex|render|preview|ebook|fiction|short[-_\s]?drama)\b/i,
      /文档|渲染|表格|简历|PDF|小说|短剧/,
    ],
    nameBoost: 1.1,
  },
  {
    category: 'identity',
    patterns: [
      /\b(identity|persona|roleplay|avatar|profile[-_\s]?switch|character|branding|about[-_\s]?section)\b/i,
      /人格|身份|角色|品牌定制/,
    ],
    nameBoost: 1.1,
  },
  {
    category: 'fun',
    patterns: [
      /\b(pet|game|tamagotchi|cat|fish|pixel|easter[-_\s]?egg|music|pomodoro|fun|toy|celebrat|confetti)\b/i,
      /宠物|小游戏|摸鱼|娱乐|彩蛋|桌面宠物/,
    ],
    nameBoost: 1.4,
  },
  {
    category: 'dev',
    patterns: [
      /\b(scaffold|sdk|debug|inspector|hmr|hot[-_\s]?reload|cli[-_\s]?panel|terminal|devtools?|i18n|auto[-_\s]?i18n|translate|translator|dictionary[-_\s]?pack|locale|runtime|contract|aggregate[-_\s]?bundle)\b/i,
      /脚手架|调试|终端面板|翻译|国际化|语言包|开发工具|运行时/,
    ],
    nameBoost: 1.1,
  },
  {
    category: 'ui',
    patterns: [
      /\b(hud|capsule|sidebar|panel|footer|header|statusbar|toolbar|layout|split[-_\s]?pane|widget|overlay|command[-_\s]?palette|shortcut|hotkey|ui[-_\s]?enhanc)\b/i,
      /侧边栏|浮窗|胶囊|状态栏|底栏|界面增强|面板|快捷键/,
    ],
    nameBoost: 1.1,
  },
  {
    category: 'tools',
    patterns: [
      /\b(mcp|tool|tools|utility|utilities|stock[-_\s]?analysis|finance|calculator|search|file|ops|hardware|enterprise)\b/i,
      /工具|股票|金融|实用|MCP/,
    ],
  },
];

function scoreField(text: string | null | undefined, patterns: readonly RegExp[], weight: number): { score: number; matched: string | null } {
  if (!text) return { score: 0, matched: null };
  let score = 0;
  let matched: string | null = null;
  for (const re of patterns) {
    const m = re.exec(text);
    if (m) {
      score += weight;
      if (!matched) matched = m[0];
    }
  }
  return { score, matched };
}

/**
 * Tier-1 zero-latency deterministic classifier mapping any newly discovered
 * DeepSeek Harness plugin into one of the 23 canonical DSH categories.
 *
 * Used immediately upon ingestion so plugins land in the right category right away
 * before Tier-2 DeepSeek AI Agent runs deep source/README enrichment.
 */
export function classifyDshCategory(input: ClassificationInput): ClassificationResult {
  const nameText = [input.name, input.slug].filter(Boolean).join(' ');
  const kwText = (input.keywords ?? []).filter(Boolean).join(' ');
  const descText = input.description ?? '';
  const readmeText = (input.readmeSnippet ?? '').slice(0, 1200);
  const injects = (input.clientInject ?? []).join(' ').toLowerCase();

  let bestCat: DshPrimaryCategory = 'tools';
  let bestScore = 0;
  let bestMatch: string | null = null;

  for (const rule of CATEGORY_RULES) {
    const boost = rule.nameBoost ?? 1;
    const sName = scoreField(nameText, rule.patterns, 3.0 * boost);
    const sKw = scoreField(kwText, rule.patterns, 2.0);
    const sDesc = scoreField(descText, rule.patterns, 1.8);
    const sReadme = scoreField(readmeText, rule.patterns, 0.7);

    let total = sName.score + sKw.score + sDesc.score + sReadme.score;

    // Subtle structural signal from `dsh.client.inject` when text score is tied/weak
    if (rule.category === 'ui' && injects.includes('dsh-client-ui-') && total === 0) {
      total += 0.4;
    }

    if (total > bestScore) {
      bestScore = total;
      bestCat = rule.category;
      bestMatch = sName.matched ?? sKw.matched ?? sDesc.matched ?? sReadme.matched;
    }
  }

  if (bestScore >= 3.0) {
    return { category: bestCat, confidence: 'high', score: Number(bestScore.toFixed(2)), matchedRule: bestMatch };
  }
  if (bestScore > 0) {
    return { category: bestCat, confidence: 'medium', score: Number(bestScore.toFixed(2)), matchedRule: bestMatch };
  }
  return { category: 'tools', confidence: 'fallback', score: 0, matchedRule: null };
}

export function isDshPrimaryCategory(cat: string): cat is DshPrimaryCategory {
  return (DSH_PRIMARY_CATEGORIES as readonly string[]).includes(cat);
}

export function coerceToPrimaryCategory(cat: Category | string | null | undefined): DshPrimaryCategory {
  if (cat && isDshPrimaryCategory(cat)) return cat;
  switch (cat) {
    case 'coding':
      return 'git';
    case 'devops':
      return 'dev';
    case 'search':
      return 'browser';
    case 'database':
    case 'filesystem':
    case 'productivity':
    default:
      return 'tools';
  }
}
