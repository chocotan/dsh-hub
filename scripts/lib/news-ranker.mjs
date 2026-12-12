/**
 * Pure deterministic AI news filtering, URL normalization, cross-source event clustering,
 * heat scoring, and SEO slug generation.
 */

export const AI_NEWS_CATEGORIES = ['llm', 'av-multimodal', 'ai-company', 'industry'];

const AI_RELEVANCE_RE =
  /\b(ai|artificial intelligence|llm|large language model|gpt|chatgpt|openai|anthropic|claude|deepseek|gemini|deepmind|qwen|llama|mistral|xai|grok|perplexity|hugging\s*face|diffusion|sora|veo|kling|runway|pika|elevenlabs|suno|udio|multimodal|text-to-video|text-to-image|text-to-speech|tts|asr|whisper|vlm|world model|agentic|ai agent|mcp|nvidia|cuda|blackwell|tpu|inference|fine-tun|rlhf|rag|transformer|open[- ]weights|neural|benchmark|copilot|cursor|windsurf|codex|vibe coding)\b|大模型|人工智能|多模态|视频生成|语音合成|智能体|算力|开源模型|深度求索|通义|豆包|可灵|文生视频|文生图/i;

const AV_MULTIMODAL_RE =
  /\b(video|audio|voice|speech|music|image|vision|diffusion|sora|veo|kling|runway|pika|midjourney|flux|elevenlabs|suno|udio|whisper|tts|asr|3d|world model|multimodal|image generation|video generation|avatar|lip[- ]sync|captioning|ocr)\b|视频|音频|语音|图像|视觉|多模态|生图|生视频|可灵|音乐生成/i;

const COMPANY_RELEVANCE_RE =
  /\b(raises|funding|valuation|series [a-f]|acquires|acquisition|ipo|billion|million|ceo|founder|lawsuit|antitrust|regulation|policy|partnership|revenue|invest|layoff|hiring|copyright|deal)\b|融资|估值|收购|并购|上市|监管|版权|财报|营收|合作/i;

const LLM_RELEVANCE_RE =
  /\b(llm|gpt|claude|deepseek|gemini|qwen|llama|mistral|grok|reasoning|benchmark|context window|open[- ]weight|parameter|token|fine-tun|distill|rlhf|coding model|small language model|slm|transformer|paper|arxiv)\b|大模型|推理模型|开源权重|上下文|基准测试|代码模型/i;

const HEAVY_EVENT_BOOST_RE =
  /\b(release|releases|released|launch|launches|launched|introduc|announc|open[- ]source|open[- ]weight|weights|benchmark|raises|funding|acquires|breakthrough|v\d+\.\d+|gpt-\d|claude \d|gemini \d|deepseek|sora|veo|kling)\b|发布|开源|上线|融资|突破/i;

const FLUFF_PENALTY_RE =
  /\b(webinar|podcast|sponsored|newsletter|promo|black friday|cyber monday|deals? of the day|hiring|job opening|weekly roundup|how to use|best laptops)\b|直播预告|赞助|招聘|促销/i;

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'to', 'of', 'in', 'on', 'for', 'with', 'and', 'or', 'is', 'are', 'was',
  'were', 'be', 'by', 'at', 'from', 'as', 'that', 'this', 'its', 'it', 'new', 'how', 'why',
  'what', 'into', 'over', 'after', 'about', 'more', 'now', 'all', 'out', 'your', 'our', 'can',
  'will', 'has', 'have', 'ai', 'model', 'models', 'using', 'via', 'says', 'said', 'report',
]);

export function normalizeNewsUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl).trim());
    u.hash = '';
    const dropPrefixes = ['utm_', 'fbclid', 'gclid', 'ref', 'source', 'mc_cid', 'mc_eid', 'ocid'];
    for (const key of [...u.searchParams.keys()]) {
      const lower = key.toLowerCase();
      if (dropPrefixes.some((p) => lower === p || lower.startsWith(p))) {
        u.searchParams.delete(key);
      }
    }
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '');
    u.pathname = u.pathname.replace(/\/+$/, '') || '/';
    return u.toString();
  } catch {
    return String(rawUrl ?? '').trim();
  }
}

export function isAiRelevant(candidate) {
  if (candidate.aiOnly) return true;
  const text = `${candidate.title ?? ''} ${(candidate.summary ?? '').slice(0, 300)}`;
  return AI_RELEVANCE_RE.test(text);
}

export function inferNewsCategory(candidate) {
  const text = `${candidate.title ?? ''} ${(candidate.summary ?? '').slice(0, 350)}`;
  if (AV_MULTIMODAL_RE.test(text)) return 'av-multimodal';
  if (COMPANY_RELEVANCE_RE.test(text)) return 'ai-company';
  if (LLM_RELEVANCE_RE.test(text)) return 'llm';
  return AI_NEWS_CATEGORIES.includes(candidate.defaultCategory) ? candidate.defaultCategory : 'industry';
}

export function tokenizeTitle(title) {
  const clean = String(title ?? '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .trim();
  const tokens = new Set();
  for (const part of clean.split(/\s+/)) {
    if (!part) continue;
    if (/[\u4e00-\u9fff]/.test(part)) {
      // CJK bigrams for cross-title matching
      for (let i = 0; i < part.length - 1; i++) {
        tokens.add(part.slice(i, i + 2));
      }
      if (part.length === 1) tokens.add(part);
    } else if (part.length >= 2 && !STOP_WORDS.has(part)) {
      tokens.add(part);
    }
  }
  return tokens;
}

export function titleSimilarity(tokensA, tokensB) {
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let inter = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) inter++;
  }
  const union = tokensA.size + tokensB.size - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Deduplicates, clusters cross-source coverage of the same event, and ranks candidates
 * using a transparent heat score formula.
 */
export function clusterAndScoreCandidates(rawCandidates, seenNormalizedUrls = new Set(), options = {}) {
  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  const topN = options.topN ?? 36;

  // 1. Filter AI relevance & normalize URLs & drop already-published URLs
  const byNormUrl = new Map();
  for (const cand of rawCandidates) {
    if (!cand?.title || !cand?.url) continue;
    if (!isAiRelevant(cand)) continue;
    const normUrl = normalizeNewsUrl(cand.url);
    if (seenNormalizedUrls.has(normUrl)) continue;

    const existing = byNormUrl.get(normUrl);
    if (!existing || cand.authority > existing.authority || (cand.summary?.length ?? 0) > (existing.summary?.length ?? 0)) {
      byNormUrl.set(normUrl, {
        ...cand,
        normUrl,
        tokens: tokenizeTitle(cand.title),
      });
    }
  }

  // 2. Cluster near-duplicate stories across independent sources (greedy by authority DESC)
  const unique = [...byNormUrl.values()].sort(
    (a, b) => (b.authority - a.authority) || (b.communityScore - a.communityScore) || (b.publishedAt - a.publishedAt),
  );

  const clusters = [];
  for (const item of unique) {
    let matched = null;
    for (const cluster of clusters) {
      const sim = titleSimilarity(item.tokens, cluster.primary.tokens);
      if (sim >= 0.42) {
        matched = cluster;
        break;
      }
    }
    if (matched) {
      matched.members.push(item);
      matched.sourceIds.add(item.sourceId);
      matched.maxCommunity = Math.max(matched.maxCommunity, item.communityScore ?? 0);
      if (item.publishedAt > matched.latestPublishedAt) matched.latestPublishedAt = item.publishedAt;
    } else {
      clusters.push({
        primary: item,
        members: [item],
        sourceIds: new Set([item.sourceId]),
        maxCommunity: item.communityScore ?? 0,
        latestPublishedAt: item.publishedAt,
      });
    }
  }

  // 3. Score each cluster transparently
  const scored = clusters.map((c) => {
    const p = c.primary;
    const crossSources = Math.max(0, c.sourceIds.size - 1);
    const crossBoost = Math.min(66, crossSources * 22);
    const eventBoost = HEAVY_EVENT_BOOST_RE.test(p.title) ? 10 : 0;
    const fluffPenalty = FLUFF_PENALTY_RE.test(p.title) ? -25 : 0;
    const ageHours = Math.max(0, (nowSec - c.latestPublishedAt) / 3600);
    const recencyFactor = ageHours <= 24 ? 1.0 : ageHours <= 48 ? 0.88 : 0.72;

    const rawScore = (p.authority + crossBoost + c.maxCommunity + eventBoost + fluffPenalty) * recencyFactor;
    const heatScore = Math.max(10, Math.min(100, Math.round(rawScore)));

    const relatedSources = c.members
      .filter((m) => m.normUrl !== p.normUrl)
      .slice(0, 4)
      .map((m) => ({ name: m.sourceName, url: m.url }));

    // Combine summaries across clustered coverage for richer rewriting context
    const combinedSummary = c.members
      .map((m) => `[${m.sourceName}] ${m.title}. ${m.summary || ''}`.trim())
      .join('\n')
      .slice(0, 4000);

    const feedImageUrl = c.members.find((m) => m.feedImageUrl)?.feedImageUrl ?? null;
    const hnItemId = c.members.find((m) => m.hnItemId)?.hnItemId ?? null;

    return {
      title: p.title,
      url: p.url,
      normUrl: p.normUrl,
      sourceName: p.sourceName,
      sourceId: p.sourceId,
      hnItemId,
      feedImageUrl,
      relatedSources,
      crossSourceCount: c.sourceIds.size,
      communityScore: c.maxCommunity,
      heatScore,
      inferredCategory: inferNewsCategory(p),
      summary: combinedSummary,
      publishedAt: c.latestPublishedAt,
    };
  });

  scored.sort((a, b) => (b.heatScore - a.heatScore) || (b.crossSourceCount - a.crossSourceCount) || (b.publishedAt - a.publishedAt));
  return scored.slice(0, topN);
}

export function slugifyNewsTitle(raw, fallbackIndex = 1) {
  const clean = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '');
  return clean.length >= 4 ? clean : `ai-news-${String(fallbackIndex).padStart(2, '0')}`;
}
