import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';

export const GENERATED_PREFIX = '#frontend-generated/';

/** Projections belong to an application, never to the shared package checkout. */
export function frontendGeneratedDirectory(root) {
    if (typeof root !== 'string' || !path.isAbsolute(root)) throw new Error('Frontend root must be absolute');
    return path.join(path.resolve(root), '.delba', 'frontend');
}

export function frontendTypeScriptPaths(root) {
    return { [`${GENERATED_PREFIX}*`]: [path.join(frontendGeneratedDirectory(root), '*').replaceAll('\\', '/')] };
}

/** Node tools have an explicit application root, just like Next and TypeScript.
 * One module graph must not switch consumer roots after importing Frontend.
 * Separate application processes/workers each own their hook and module cache.
 */
export function registerFrontendRuntime(root) {
    const directory = frontendGeneratedDirectory(root);
    const key = Symbol.for('@delba/frontend/generated-root');
    const previous = globalThis[key];
    if (previous && previous.directory !== directory)
        throw new Error('Frontend runtime already belongs to another root; use an isolated worker for another application');
    if (previous?.dispose) return previous.dispose;
    const hooks = registerHooks({
        resolve(specifier, context, nextResolve) {
            if (!specifier.startsWith(GENERATED_PREFIX)) return nextResolve(specifier, context);
            const name = specifier.slice(GENERATED_PREFIX.length);
            if (!name || name.includes('..') || name.includes('\\')) throw new Error('Invalid Frontend generated import');
            const extension = /\.(?:[cm]?[jt]sx?|css)$/.test(name) ? '' : name.endsWith('Registry.generated') ? '.d.ts' : '.ts';
            return nextResolve(pathToFileURL(path.join(directory, name + extension)).href, context);
        },
    });
    const dispose = () => {
        hooks.deregister();
        // The module cache still belongs to this root after removing the hook.
        if (globalThis[key]?.directory === directory) globalThis[key] = { directory };
    };
    globalThis[key] = { directory, dispose };
    return dispose;
}

export function frontendGeneratedAliases(root) {
    const directory = frontendGeneratedDirectory(root);
    return Object.fromEntries([
        'theme.css', 'theme.generated', 'scale', 'motion-config', 'image-config', 'messages-config',
        'inline-icons', 'scrollbar-config', 'Navigation/Registry.generated',
        'Preset/Preset.generated', 'Preset/ComponentStyles.generated', 'Preset/du.g.module.css',
        'Preset/du.g.css', 'Preset/dpu.g.css',
    ].map(name => [`${GENERATED_PREFIX}${name}`, path.join(directory, name + (path.extname(name) === '.css' ? '' : name.endsWith('Registry.generated') ? '.d.ts' : '.ts'))]));
}
