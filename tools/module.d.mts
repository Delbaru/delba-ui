import type { FrontendConfig } from './config';
export interface FrontendActionContext {
    root: string;
    settings: FrontendConfig;
    env?: Record<string, string | undefined>;
    args?: readonly string[];
}
export declare function frontendGeneratedDirectory(root: string): string;
export declare function frontendGeneratedAliases(root: string): Record<string, string>;
export declare function frontendTypeScriptPaths(root: string): Record<string, string[]>;
/** Register after the TS loader and before runtime Frontend imports. A process belongs to one root. */
export declare function registerFrontendRuntime(root: string): () => void;
export declare function vendorEmojiAssets(options: {
    root: string; emojis: readonly string[]; directory: string; manifest: string;
}): Promise<number>;
export declare function resolveFrontendConfiguration(settings: FrontendConfig, rawEnv?: Record<string, string | undefined>,
    context?: { operation: string; environment: string }): Promise<{
        settings: FrontendConfig; environment: Record<string, never>; public: Record<string, never>;
    }>;
export declare function prepareFrontendSources(context: FrontendActionContext): Promise<true>;
export declare function prepareFrontend(context: FrontendActionContext): Promise<true>;
export declare function watchFrontend(context: FrontendActionContext): Promise<{ close(): void }>;
export declare function checkFrontend(context: FrontendActionContext): Promise<boolean>;
export declare function testFrontend(context: FrontendActionContext): Promise<boolean>;
export declare function formatFrontend(context: FrontendActionContext): Promise<true>;
export declare function runFrontendNext(context: FrontendActionContext, command: 'dev' | 'build' | 'start'): Promise<true>;
declare const declaration: {
    id: 'delbaFrontend'; command: 'frontend'; requires: readonly [];
    configuration: { resolve: typeof resolveFrontendConfiguration; public: readonly [] };
    actions: {
        prepare: typeof prepareFrontendSources;
        build: typeof prepareFrontend; watch: typeof watchFrontend;
        check: typeof checkFrontend; test: typeof testFrontend;
        format: typeof formatFrontend;
        dev(context: FrontendActionContext): Promise<true>;
        start(context: FrontendActionContext): Promise<true>;
    };
};
export default declaration;
