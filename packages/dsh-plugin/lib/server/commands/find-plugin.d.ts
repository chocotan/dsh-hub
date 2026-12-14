import type { Context } from '@deepseek-ai/cordis';
import type { PluginAiAdvisor } from '../ai/recommender.js';
import type { RegistryService } from '../registry/service.js';
/**
 * Registers `/find-plugin` slash command (for human chat) and `dsh_store_find_plugin`
 * read-only tool (for agent-driven plugin discovery) cleanly inside DSH.
 */
export declare function registerFindPluginIntegrations(params: {
    ctx: Context;
    registry: RegistryService;
    advisor: PluginAiAdvisor;
    enabled: boolean;
}): void;
//# sourceMappingURL=find-plugin.d.ts.map