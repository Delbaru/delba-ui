import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFrontendSources } from './registration.mjs';
import { frontendGeneratedDirectory } from './generated.mjs';

export async function resolveFrontendConfiguration(settings, _rawEnv, _context) {
    await registerFrontendSources();
    const { resolveFrontendSettings } = await import('./visual/validate.ts');
    return { settings: resolveFrontendSettings(settings), environment: {}, public: {} };
}

export function frontendUtilityOptions(root, settings) {
    root = path.resolve(root);
    const library = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    return {
        scan: ['src', path.relative(root, library)],
        authoredRoot: root,
        implementationRoot: library,
        responsive: settings.responsive,
        presetDelivery: settings.presetDelivery ?? 'canonical',
        seeds: {
            p: Object.values(settings.geometry.padding),
            r: Object.values(settings.geometry.radii),
            gap: Object.values(settings.geometry.spaces ?? {}),
        },
        typography: Object.keys(settings.typography),
        outputDirectory: frontendGeneratedDirectory(root),
    };
}
