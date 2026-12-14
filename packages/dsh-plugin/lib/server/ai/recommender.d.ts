import type { AiSearchResponse, CatalogItem, InstalledPlugin } from '../../shared/types.js';
export interface HostLlmStreamChunk {
    type?: string;
    delta?: string;
    text?: string;
    content?: string;
}
export interface HostLlmLike {
    stream?(options: Record<string, unknown>): AsyncIterable<HostLlmStreamChunk>;
    listProviders?(): Array<{
        id: string;
    }>;
    listModels?(provider: string): Promise<Array<{
        provider: string;
        id?: string;
        model?: string;
    }>>;
}
export interface HostDefaultModelLike {
    currentSelection?(): {
        provider?: string;
        model?: string;
    } | undefined;
    get?(): {
        provider?: string;
        model?: string;
    } | undefined;
    getSelection?(): {
        provider?: string;
        model?: string;
    } | undefined;
    current?: {
        provider?: string;
        model?: string;
    };
}
/**
 * Fast local candidate pre-ranker over 15,000+ plugins so host LLM prompts stay concise (<4KB).
 */
export declare function preRankCandidates(catalog: readonly CatalogItem[], query: string, limit?: number, excludeKeys?: ReadonlySet<string>): CatalogItem[];
export declare function resolveHostModelRoute(llm: HostLlmLike | undefined, defaultModel: HostDefaultModelLike | undefined): {
    provider: string;
    model: string;
} | null;
export declare class PluginAiAdvisor {
    #private;
    constructor(deps: {
        getLlm: () => HostLlmLike | undefined;
        getDefaultModel: () => HostDefaultModelLike | undefined;
    });
    getStatus(): {
        available: boolean;
        modelLabel: string | null;
    };
    aiSearch(params: {
        query: string;
        catalog: readonly CatalogItem[];
        lang: 'zh' | 'en';
        limit?: number;
        signal?: AbortSignal;
    }): Promise<AiSearchResponse>;
    recommendForUser(params: {
        catalog: readonly CatalogItem[];
        installed: readonly InstalledPlugin[];
        favorites: readonly string[];
        lang: 'zh' | 'en';
        limit?: number;
        signal?: AbortSignal;
    }): Promise<AiSearchResponse>;
}
//# sourceMappingURL=recommender.d.ts.map