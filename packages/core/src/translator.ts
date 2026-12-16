import type { OrigLang, ReadmeLang } from './types.js';

export interface ReadmeTranslatorConfig {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  maxSourceChars?: number;
  maxChunkChars?: number;
  maxTokens?: number;
}

const TARGET_LANG_LABELS: Record<ReadmeLang, string> = {
  'zh-CN': 'Simplified Chinese (简体中文)',
  en: 'English',
  ja: 'Japanese (日本語)',
};

/**
 * Strips fenced code blocks, HTML tags, image embeds, and URLs before sampling
 * prose so badge walls or code snippets do not skew language detection.
 */
function extractReadmeProseSample(markdown: string, maxChars = 3500): string {
  return String(markdown ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

/**
 * Detects the primary prose language of a Markdown README.
 *
 * Disambiguates Japanese from Chinese by requiring Japanese kana (hiragana/katakana)
 * to account for a meaningful share (>= 15%) of CJK+kana characters — real Japanese
 * prose routinely sits at 35-65% kana due to particles and verb inflections, whereas
 * Chinese READMEs quoting Japanese anime/song/brand names stay well below 5%.
 */
export function detectReadmeLanguage(markdown: string): OrigLang {
  const sample = extractReadmeProseSample(markdown, 3500);
  const cjk = (sample.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const kana = (sample.match(/[\u3040-\u30ff]/g) ?? []).length;
  const totalEastAsian = cjk + kana;

  if (kana >= 15 && kana / Math.max(1, totalEastAsian) >= 0.15) {
    return 'ja';
  }
  if (cjk >= 20 && cjk / Math.max(1, sample.length) > 0.08) {
    return 'zh-CN';
  }
  const latin = (sample.match(/[A-Za-z]/g) ?? []).length;
  if (latin >= 30) return 'en';
  return 'other';
}

/**
 * Same as `detectReadmeLanguage`, normalized to a `ReadmeLang` (`'en' | 'zh-CN' | 'ja'`).
 */
export function detectReadmeLang(markdown: string): ReadmeLang {
  const detected = detectReadmeLanguage(markdown);
  return detected === 'zh-CN' || detected === 'ja' ? detected : 'en';
}

/**
 * Splits long Markdown documents along H2 (`## `) headings to stay safely within
 * single-turn LLM output limits without breaking fenced code blocks.
 */
export function splitMarkdownForTranslation(markdown: string, maxChunkChars = 12_000): string[] {
  if (markdown.length <= maxChunkChars) return [markdown];

  const lines = markdown.split('\n');
  const sections: string[] = [];
  let current: string[] = [];
  let inFence = false;

  for (const line of lines) {
    if (/^(`{3,}|~{3,})/.test(line.trimStart())) {
      inFence = !inFence;
    }
    if (!inFence && /^##\s+/.test(line) && current.length > 0) {
      sections.push(current.join('\n'));
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    sections.push(current.join('\n'));
  }

  const chunks: string[] = [];
  let buf = '';
  for (const sec of sections) {
    const candidate = buf ? `${buf}\n${sec}` : sec;
    if (buf && candidate.length > maxChunkChars) {
      chunks.push(buf);
      buf = sec;
    } else {
      buf = candidate;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

/**
 * Returns missing README languages for automatic background translation.
 * Defaults to bilingual ZH + EN (`includeJa = false`) to avoid bulk storage bloat;
 * Japanese translations remain available on-demand.
 */
export function getMissingReadmeLangs(
  origLang: OrigLang | null | undefined,
  includeJa = false,
): ReadmeLang[] {
  const targets: ReadmeLang[] = includeJa ? ['en', 'zh-CN', 'ja'] : ['en', 'zh-CN'];
  if (!origLang || origLang === 'other') return targets;
  return targets.filter((l) => l !== origLang);
}

/**
 * Faithfully translates a Markdown README into `targetLang` using an OpenAI-compatible
 * DeepSeek endpoint while preserving fenced code blocks, CLI commands, JSON keys, and links.
 */
export async function translateMarkdownReadme(
  contentMd: string,
  targetLang: ReadmeLang,
  config: ReadmeTranslatorConfig,
): Promise<string> {
  const maxSourceChars = config.maxSourceChars ?? 24_000;
  const maxChunkChars = config.maxChunkChars ?? 9_000;
  const maxTokens = Math.min(8192, Math.max(1024, config.maxTokens ?? 4096));
  const bounded =
    contentMd.length > maxSourceChars
      ? `${contentMd.slice(0, maxSourceChars)}\n\n<!-- truncated for translation -->`
      : contentMd;

  const chunks = splitMarkdownForTranslation(bounded, maxChunkChars);
  const baseUrl = (config.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const model = config.model || 'deepseek-chat';
  const fetchFn = config.fetchFn ?? globalThis.fetch;
  const timeoutMs = config.timeoutMs ?? 90_000;
  const translateOneChunk = async (chunk: string): Promise<string> => {
    const res = await fetchFn(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: maxTokens,
        thinking: { type: 'disabled' },
        messages: [
          {
            role: 'system',
            content: [
              `You are a senior technical documentation translator. Translate the following Markdown README into ${TARGET_LANG_LABELS[targetLang]}.`,
              'STRICT RULES:',
              '1. Preserve ALL Markdown structure, headings, tables, badges, and formatting.',
              '2. Keep ALL fenced code blocks (```), inline code, CLI commands, JSON keys, environment variable names, package names, and URLs/relative links verbatim — NEVER translate code identifiers or paths.',
              '3. Output ONLY the translated Markdown without extra commentary or wrapping code fences.',
            ].join('\n'),
          },
          {
            role: 'user',
            content: chunk,
          },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`DeepSeek translation error (${res.status}) for ${targetLang}: ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const out = data.choices?.[0]?.message?.content?.trim();
    if (!out) {
      throw new Error(`Empty DeepSeek translation response for ${targetLang}`);
    }
    return out;
  };

  // Translate H2 chunks concurrently in batches of 3 so long READMEs finish well within Worker timeouts
  const translatedChunks: string[] = [];
  for (let i = 0; i < chunks.length; i += 3) {
    const batch = chunks.slice(i, i + 3);
    const done = await Promise.all(batch.map((c) => translateOneChunk(c)));
    translatedChunks.push(...done);
  }

  return translatedChunks.join('\n\n');
}
