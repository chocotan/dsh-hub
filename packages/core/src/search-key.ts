export interface SearchKeyInput {
  displayName: string;
  slug: string;
  owner?: string | null;
  repo?: string | null;
  externalIds?: readonly string[];
}

const MAX_SEARCH_KEY_LENGTH = 512;

/**
 * Deterministic search_key builder per SPEC.md §3.1:
 * collect candidates -> trim -> lowercase -> dedupe (preserve order) -> single-space join -> truncate <= 512 chars.
 */
export function buildSearchKey(input: SearchKeyInput): string {
  const candidates: string[] = [
    input.displayName,
    input.slug,
    input.owner && input.repo ? `${input.owner}/${input.repo}` : '',
    input.repo ?? '',
    ...(input.externalIds ?? []),
  ];

  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const raw of candidates) {
    const normalized = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    tokens.push(normalized);
  }

  const joined = tokens.join(' ');
  return joined.length > MAX_SEARCH_KEY_LENGTH
    ? joined.slice(0, MAX_SEARCH_KEY_LENGTH).trimEnd()
    : joined;
}

/**
 * Escapes SQL LIKE wildcards (%, _, \) for use with `ESCAPE '\'`.
 */
export function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function normalizeSearchQuery(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}
