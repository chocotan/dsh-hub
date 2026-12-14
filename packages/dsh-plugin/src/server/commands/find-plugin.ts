import type { Context } from '@deepseek-ai/cordis';
import type { PluginAiAdvisor } from '../ai/recommender.js';
import type { RegistryService } from '../registry/service.js';

interface CommandsServiceLike {
  register(def: {
    name: string;
    description: string;
    handler: (invocation: {
      rawInput: string;
      signal?: AbortSignal;
    }) => Promise<{ kind: 'success' | 'error'; text: string }>;
  }): () => void;
}

interface ToolsServiceLike {
  register(def: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    execute: (args: Record<string, unknown>) => Promise<string>;
  }): () => void;
}

interface EffectHostLike {
  get(name: string): unknown;
  effect(callback: () => (() => void) | void, label?: string): void;
}

/**
 * Registers `/find-plugin` slash command (for human chat) and `dsh_store_find_plugin`
 * read-only tool (for agent-driven plugin discovery) cleanly inside DSH.
 */
export function registerFindPluginIntegrations(params: {
  ctx: Context;
  registry: RegistryService;
  advisor: PluginAiAdvisor;
  enabled: boolean;
}): void {
  const { ctx, registry, advisor, enabled } = params;
  if (!enabled) return;

  // 1. Register `/find-plugin <query>` slash command in chat
  ctx.inject(['commands'], (rawCmdCtx) => {
    const cmdCtx = rawCmdCtx as unknown as EffectHostLike;
    const commands = cmdCtx.get('commands') as CommandsServiceLike | undefined;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => {
      return commands.register({
        name: 'find-plugin',
        description: 'Search 15,000+ DeepSeek Harness plugins from DeepSeek Guide Store',
        handler: async (invocation) => {
          const query = String(invocation.rawInput ?? '').trim();
          if (!query) {
            return {
              kind: 'error',
              text: '用法 / Usage: `/find-plugin <你想要的功能描述或关键词>`，例如 `/find-plugin 架构图` 或 `/find-plugin memory`',
            };
          }
          const loaded = await registry.loadAllItems(false);
          if (loaded.items.length === 0) {
            return {
              kind: 'error',
              text: `无法加载插件目录（${loaded.warning ?? 'network error'}），请稍后重试。`,
            };
          }
          const lang = /[\u4e00-\u9fff]/.test(query) ? 'zh' : 'en';
          const result = await advisor.aiSearch({
            query,
            catalog: loaded.items,
            lang,
            limit: 5,
            signal: invocation.signal,
          });
          if (result.items.length === 0) {
            return {
              kind: 'success',
              text: lang === 'zh' ? `未找到与「${query}」相关的插件。` : `No plugins matched "${query}".`,
            };
          }
          const lines: string[] = [
            lang === 'zh'
              ? `### 🔍 DeepSeek Guide 插件推荐（${query}）`
              : `### 🔍 DeepSeek Guide Plugin Picks (${query})`,
            '',
          ];
          result.items.forEach(({ item, reason }, idx) => {
            const pageUrl = `https://deepseek.guide/plugins/${item.slug.split('/').map(encodeURIComponent).join('/')}/`;
            lines.push(
              `${idx + 1}. **${item.displayName}** (\`${item.npmName ?? item.slug}\` · ★${item.stars.toLocaleString()})`,
            );
            if (reason) lines.push(`   - ${reason}`);
            lines.push(`   - 安装命令：\`${item.cliCommand}\` · [详情页](${pageUrl})`);
          });
          if (result.notice) {
            lines.push('', `> ${result.notice}`);
          }
          return { kind: 'success', text: lines.join('\n') };
        },
      });
    }, 'dsh-store: /find-plugin command');
  });

  // 2. Register read-only agent tool `dsh_store_find_plugin`
  ctx.inject(['tools'], (rawToolCtx) => {
    const toolCtx = rawToolCtx as unknown as EffectHostLike;
    const tools = toolCtx.get('tools') as ToolsServiceLike | undefined;
    if (!tools || typeof tools.register !== 'function') return;

    toolCtx.effect(() => {
      try {
        return tools.register({
          name: 'dsh_store_find_plugin',
          description:
            'Search 15,000+ DeepSeek Harness (DSH) community plugins from deepseek.guide by natural-language query or category.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'What kind of DSH plugin the user needs' },
              limit: { type: 'number', description: 'Max number of plugins to return (1-10)' },
            },
            required: ['query'],
          },
          execute: async (args) => {
            const query = String(args.query ?? '').trim();
            const limit = Math.min(10, Math.max(1, Number(args.limit) || 5));
            const loaded = await registry.loadAllItems(false);
            const lang = /[\u4e00-\u9fff]/.test(query) ? 'zh' : 'en';
            const res = await advisor.aiSearch({
              query,
              catalog: loaded.items,
              lang,
              limit,
            });
            return JSON.stringify(
              {
                mode: res.mode,
                results: res.items.map(({ item, reason }) => ({
                  name: item.displayName,
                  slug: item.slug,
                  npm: item.npmName,
                  stars: item.stars,
                  category: item.category,
                  reason,
                  installCommand: item.cliCommand,
                  url: `https://deepseek.guide/plugins/${item.slug}/`,
                })),
              },
              null,
              2,
            );
          },
        });
      } catch {
        // Ignore if host tool registry uses a stricter schema wrapper
        return () => {};
      }
    }, 'dsh-store: find_plugin tool');
  });
}
