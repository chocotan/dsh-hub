import type { AiMatchResult, AiSearchResponse, CatalogItem, InstalledPlugin } from '../../shared/types.js';

export interface HostLlmStreamChunk {
  type?: string;
  delta?: string;
  text?: string;
  content?: string;
}

export interface HostLlmLike {
  stream?(options: Record<string, unknown>): AsyncIterable<HostLlmStreamChunk>;
  listProviders?(): Array<{ id: string }>;
  listModels?(provider: string): Promise<Array<{ provider: string; id?: string; model?: string }>>;
}

export interface HostDefaultModelLike {
  currentSelection?(): { provider?: string; model?: string } | undefined;
  get?(): { provider?: string; model?: string } | undefined;
  getSelection?(): { provider?: string; model?: string } | undefined;
  current?: { provider?: string; model?: string };
}

function tokenizeQuery(input: string): string[] {
  const lower = input.toLowerCase().trim();
  const tokens = new Set<string>();
  for (const part of lower.split(/[\s,，。！？、;；:：/\\|()\[\]{}"'`]+/)) {
    if (!part) continue;
    if (/[\u4e00-\u9fff]/.test(part)) {
      if (part.length <= 4) tokens.add(part);
      for (let i = 0; i < part.length - 1; i++) {
        tokens.add(part.slice(i, i + 2));
      }
    } else if (part.length >= 2) {
      tokens.add(part);
    }
  }
  return Array.from(tokens);
}

/**
 * Fast local candidate pre-ranker over 15,000+ plugins so host LLM prompts stay concise (<4KB).
 */
export function preRankCandidates(
  catalog: readonly CatalogItem[],
  query: string,
  limit = 40,
  excludeKeys?: ReadonlySet<string>,
): CatalogItem[] {
  const tokens = tokenizeQuery(query);
  const scored: Array<{ item: CatalogItem; score: number }> = [];

  for (const item of catalog) {
    if (excludeKeys) {
      const k1 = (item.npmName ?? '').toLowerCase();
      const k2 = item.slug.toLowerCase();
      if ((k1 && excludeKeys.has(k1)) || excludeKeys.has(k2)) continue;
    }
    const hay = [
      item.displayName,
      item.slug,
      item.npmName ?? '',
      item.category,
      item.tldrZh ?? '',
      item.tldrEn ?? '',
      item.description ?? '',
      item.tags.join(' '),
    ]
      .join(' ')
      .toLowerCase();

    let matchScore = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) {
        matchScore += item.displayName.toLowerCase().includes(tok) ? 5 : 2.5;
      }
    }
    if (tokens.length > 0 && matchScore === 0) continue;

    const popularityBoost =
      Math.log10(Math.max(10, item.stars + 1)) * 1.4 +
      Math.log10(Math.max(10, item.weeklyDownloads + 1)) * 0.8 +
      (item.npmName ? 1.2 : 0);
    scored.push({ item, score: matchScore * 3 + popularityBoost });
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length >= 6) return scored.slice(0, limit).map((s) => s.item);

  // If narrow query yielded few literal matches, pad with popular diverse plugins for LLM semantic picking
  const picked = scored.map((s) => s.item);
  const pickedSet = new Set(picked.map((p) => p.slug));
  for (const item of catalog) {
    if (picked.length >= limit) break;
    if (pickedSet.has(item.slug)) continue;
    if (excludeKeys) {
      const k1 = (item.npmName ?? '').toLowerCase();
      if ((k1 && excludeKeys.has(k1)) || excludeKeys.has(item.slug.toLowerCase())) continue;
    }
    pickedSet.add(item.slug);
    picked.push(item);
  }
  return picked;
}

export function resolveHostModelRoute(
  llm: HostLlmLike | undefined,
  defaultModel: HostDefaultModelLike | undefined,
): { provider: string; model: string } | null {
  if (!llm || typeof llm.stream !== 'function') return null;
  try {
    const sel =
      defaultModel?.currentSelection?.() ??
      defaultModel?.getSelection?.() ??
      defaultModel?.get?.() ??
      defaultModel?.current;
    if (
      sel &&
      typeof sel.provider === 'string' &&
      sel.provider.trim().length > 0 &&
      typeof sel.model === 'string' &&
      sel.model.trim().length > 0
    ) {
      return { provider: sel.provider.trim(), model: sel.model.trim() };
    }
  } catch {
    // ignore
  }
  return null;
}

function parseAiPickJson(raw: string): Array<{ slug: string; reason: string }> {
  const trimmed = raw.trim();
  let jsonText = trimmed;
  if (trimmed.startsWith('```')) {
    jsonText = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  }
  const start = jsonText.indexOf('{');
  const end = jsonText.lastIndexOf('}');
  if (start !== -1 && end > start) jsonText = jsonText.slice(start, end + 1);
  const parsed = JSON.parse(jsonText) as { picks?: unknown };
  if (!Array.isArray(parsed.picks)) return [];
  const out: Array<{ slug: string; reason: string }> = [];
  for (const row of parsed.picks) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const slug = typeof r.slug === 'string' ? r.slug.trim() : '';
    const reason = typeof r.reason === 'string' ? r.reason.trim() : '';
    if (slug) out.push({ slug, reason });
  }
  return out;
}

async function callHostLlm(
  llm: HostLlmLike,
  route: { provider: string; model: string },
  systemPrompt: string,
  userPrompt: string,
  signal?: AbortSignal,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  if (signal) {
    signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const stream = llm.stream!({
      provider: route.provider,
      model: route.model,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: userPrompt }],
        },
      ],
      maxTokens: 1200,
      signal: controller.signal,
    });
    let text = '';
    for await (const chunk of stream) {
      if (!chunk || typeof chunk !== 'object') continue;
      if (typeof chunk.delta === 'string') text += chunk.delta;
      else if (typeof chunk.text === 'string') text += chunk.text;
      else if (typeof chunk.content === 'string') text += chunk.content;
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export class PluginAiAdvisor {
  readonly #getLlm: () => HostLlmLike | undefined;
  readonly #getDefaultModel: () => HostDefaultModelLike | undefined;

  constructor(deps: {
    getLlm: () => HostLlmLike | undefined;
    getDefaultModel: () => HostDefaultModelLike | undefined;
  }) {
    this.#getLlm = deps.getLlm;
    this.#getDefaultModel = deps.getDefaultModel;
  }

  getStatus(): { available: boolean; modelLabel: string | null } {
    const route = resolveHostModelRoute(this.#getLlm(), this.#getDefaultModel());
    return {
      available: Boolean(route),
      modelLabel: route ? `${route.provider}/${route.model}` : null,
    };
  }

  async aiSearch(params: {
    query: string;
    catalog: readonly CatalogItem[];
    lang: 'zh' | 'en';
    limit?: number;
    signal?: AbortSignal;
  }): Promise<AiSearchResponse> {
    const { query, catalog, lang, limit = 8, signal } = params;
    const candidates = preRankCandidates(catalog, query, 36);
    const bySlug = new Map(candidates.map((c) => [c.slug.toLowerCase(), c]));
    const byNpm = new Map(
      candidates.filter((c) => c.npmName).map((c) => [c.npmName!.toLowerCase(), c]),
    );

    const route = resolveHostModelRoute(this.#getLlm(), this.#getDefaultModel());
    if (route) {
      const listStr = candidates
        .map(
          (c) =>
            `- slug="${c.slug}" name="${c.displayName}" cat="${c.category}" stars=${c.stars} npm="${c.npmName ?? ''}" desc="${(c.tldrZh ?? c.tldrEn ?? c.description ?? '').slice(0, 120)}"`,
        )
        .join('\n');
      const systemPrompt =
        lang === 'zh'
          ? `你是 DeepSeek Harness 插件商店顾问。根据用户的自然语言需求，从候选插件列表中挑出最匹配的 1-${limit} 个插件，并用一句简明中文说明推荐理由。只能从给定 slug 中选择，严禁编造。只输出 JSON：{"picks":[{"slug":"...","reason":"..."}]}`
          : `You are the DeepSeek Harness plugin store advisor. Pick the best 1-${limit} plugins matching the user's request from the candidate list with a crisp 1-sentence reason. Only pick exact slugs from the list. Output strict JSON: {"picks":[{"slug":"...","reason":"..."}]}`;

      try {
        const raw = await callHostLlm(
          this.#getLlm()!,
          route,
          systemPrompt,
          `User request: ${query}\n\nCandidates:\n${listStr}`,
          signal,
        );
        const picks = parseAiPickJson(raw);
        const items: AiMatchResult[] = [];
        const seen = new Set<string>();
        for (const p of picks) {
          const hit = bySlug.get(p.slug.toLowerCase()) ?? byNpm.get(p.slug.toLowerCase());
          if (!hit || seen.has(hit.slug)) continue;
          seen.add(hit.slug);
          items.push({
            item: hit,
            reason: p.reason || (hit.tldrZh ?? hit.tldrEn ?? hit.description ?? ''),
          });
          if (items.length >= limit) break;
        }
        if (items.length > 0) {
          return {
            mode: 'host-llm',
            modelUsed: `${route.provider}/${route.model}`,
            items,
          };
        }
      } catch (err) {
        return {
          mode: 'local-fallback',
          modelUsed: null,
          notice:
            lang === 'zh'
              ? `当前宿主模型调用失败（${err instanceof Error ? err.message : 'error'}），已自动切回本地语义匹配。`
              : `Host model call failed (${err instanceof Error ? err.message : 'error'}); showing local matches.`,
          items: candidates.slice(0, limit).map((item) => ({
            item,
            reason: item.tldrZh ?? item.tldrEn ?? item.description ?? '',
          })),
        };
      }
    }

    return {
      mode: 'local-fallback',
      modelUsed: null,
      notice:
        lang === 'zh'
          ? '当前未检测到已配置的 DSH 默认模型，已使用本地关键词语义匹配返回高相关插件。'
          : 'No active DSH default model detected; showing local semantic matches.',
      items: candidates.slice(0, limit).map((item) => ({
        item,
        reason: item.tldrZh ?? item.tldrEn ?? item.description ?? '',
      })),
    };
  }

  async recommendForUser(params: {
    catalog: readonly CatalogItem[];
    installed: readonly InstalledPlugin[];
    favorites: readonly string[];
    lang: 'zh' | 'en';
    limit?: number;
    signal?: AbortSignal;
  }): Promise<AiSearchResponse> {
    const { catalog, installed, favorites, lang, limit = 8, signal } = params;
    const excludeKeys = new Set<string>();
    const tasteTerms: string[] = [];

    for (const inst of installed) {
      excludeKeys.add(inst.name.toLowerCase());
      if (inst.catalogSlug) excludeKeys.add(inst.catalogSlug.toLowerCase());
      tasteTerms.push(inst.displayName, inst.tldrZh ?? inst.tldrEn ?? '');
    }
    for (const fav of favorites) {
      excludeKeys.add(fav.toLowerCase());
      const found = catalog.find(
        (c) => c.slug.toLowerCase() === fav.toLowerCase() || c.npmName?.toLowerCase() === fav.toLowerCase(),
      );
      if (found) tasteTerms.push(found.category, ...found.tags, found.displayName);
    }

    const tasteQuery = tasteTerms.filter(Boolean).join(' ').slice(0, 400) || 'agent memory mcp devtools productivity';
    const candidates = preRankCandidates(catalog, tasteQuery, 36, excludeKeys);
    const bySlug = new Map(candidates.map((c) => [c.slug.toLowerCase(), c]));
    const byNpm = new Map(
      candidates.filter((c) => c.npmName).map((c) => [c.npmName!.toLowerCase(), c]),
    );

    const route = resolveHostModelRoute(this.#getLlm(), this.#getDefaultModel());
    if (route) {
      const listStr = candidates
        .map(
          (c) =>
            `- slug="${c.slug}" name="${c.displayName}" cat="${c.category}" stars=${c.stars} desc="${(c.tldrZh ?? c.tldrEn ?? c.description ?? '').slice(0, 120)}"`,
        )
        .join('\n');
      const userProfile = [
        `Installed (${installed.length}): ${installed.map((i) => i.displayName).join(', ') || 'None'}`,
        `Favorites (${favorites.length}): ${favorites.slice(0, 15).join(', ') || 'None'}`,
      ].join('\n');
      const systemPrompt =
        lang === 'zh'
          ? `你是 DeepSeek Harness 插件商店的「猜你喜欢」推荐专家。根据用户已安装和已收藏的插件画像，从候选列表中挑出最互补、最值得装的 ${limit} 个新插件，并用一句简明中文写出个性化推荐理由。只输出 JSON：{"picks":[{"slug":"...","reason":"..."}]}`
          : `You are the DeepSeek Harness plugin recommender. Based on the user's installed and favorited plugins, pick ${limit} complementary new plugins from the candidate list with a 1-sentence personalized reason. Output strict JSON: {"picks":[{"slug":"...","reason":"..."}]}`;

      try {
        const raw = await callHostLlm(
          this.#getLlm()!,
          route,
          systemPrompt,
          `${userProfile}\n\nCandidates:\n${listStr}`,
          signal,
        );
        const picks = parseAiPickJson(raw);
        const items: AiMatchResult[] = [];
        const seen = new Set<string>();
        for (const p of picks) {
          const hit = bySlug.get(p.slug.toLowerCase()) ?? byNpm.get(p.slug.toLowerCase());
          if (!hit || seen.has(hit.slug)) continue;
          seen.add(hit.slug);
          items.push({ item: hit, reason: p.reason || (hit.tldrZh ?? hit.tldrEn ?? '') });
          if (items.length >= limit) break;
        }
        if (items.length > 0) {
          return {
            mode: 'host-llm',
            modelUsed: `${route.provider}/${route.model}`,
            items,
          };
        }
      } catch {
        // fall through to local personalized fallback
      }
    }

    return {
      mode: 'local-fallback',
      modelUsed: null,
      notice:
        lang === 'zh'
          ? '基于你已安装/收藏的分类偏好与社区热度，为你精选以下互补插件（配置 DSH 默认模型后将启用大模型深度推理推荐）。'
          : 'Personalized picks based on your installed/favorited categories and community popularity.',
      items: candidates.slice(0, limit).map((item) => ({
        item,
        reason: item.tldrZh ?? item.tldrEn ?? item.description ?? '',
      })),
    };
  }
}
