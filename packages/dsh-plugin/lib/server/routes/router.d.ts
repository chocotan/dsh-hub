import type { IncomingMessage, ServerResponse } from 'node:http';
import type { PluginAiAdvisor } from '../ai/recommender.js';
import type { TaskCoordinator } from '../installer/coordinator.js';
import { type PluginManagerInventoryLike } from '../profile/inventory.js';
import type { ResolvedProfile } from '../profile/profile-resolver.js';
import { type StoreStateManager } from '../profile/state-store.js';
import type { RegistryService } from '../registry/service.js';
import type { AuthGate } from '../security/auth-gate.js';
import { type UrlPolicyOptions } from '../security/url-policy.js';
export interface RouteDefinition {
    kind: 'exact' | 'prefix';
    path: string;
    handler: (request: IncomingMessage, response: ServerResponse) => void | Promise<void>;
}
export interface WebServerLike {
    register(route: RouteDefinition): () => void;
    getOrigin?: () => string;
    host?: string;
}
export interface RouterDeps {
    pluginVersion: string;
    getProfile: () => ResolvedProfile;
    getPluginManager: () => PluginManagerInventoryLike | undefined;
    stateStore: StoreStateManager;
    registry: RegistryService;
    coordinator: TaskCoordinator;
    authGate: AuthGate;
    getUrlPolicy: () => UrlPolicyOptions;
    advisor?: PluginAiAdvisor;
    allowRestart?: boolean;
}
export declare function buildStoreRoutes(deps: RouterDeps): RouteDefinition[];
//# sourceMappingURL=router.d.ts.map