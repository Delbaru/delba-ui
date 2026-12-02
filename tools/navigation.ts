import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    defineNavigation,
    navigationFieldFor,
    navigationKeys,
    type NavigationDefinition,
    type NavigationRegistration,
    type NavigationValue,
} from '../src/core/Navigation/Definition';

type ScalarState = Record<string, NavigationValue>;

/** Validate the same declarations consumed by workspace instances, including duplicate ids. */
export function validateNavigationRegistrations(value: unknown): asserts value is readonly NavigationRegistration[] {
    if (!Array.isArray(value)) throw new Error('delbaFrontend.navigation must be an array');
    const names = new Set<string>();
    for (const item of value) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
            throw new Error('delbaFrontend.navigation entries must be definitions');
        }
        const declaration = defineNavigation(item as NavigationDefinition<ScalarState>);
        if (names.has(declaration.id)) throw new Error(`Duplicate navigation id: ${declaration.id}`);
        names.add(declaration.id);
    }
}

/** Derive the browser-safe registry type from codec metadata, rather than copying project types. */
export function renderNavigationRegistry(registrations: readonly NavigationRegistration[] = []): string {
    validateNavigationRegistrations(registrations);
    const lines = [
        '// AUTO-GENERATED from FrontendConfig.navigation. Do not edit.',
        "import type {} from './Definition';",
        "declare module './Definition' {",
        '    interface NavigationRegistry {',
    ];
    for (const registration of registrations) {
        const definition = registration as NavigationDefinition<ScalarState>;
        lines.push(`        ${JSON.stringify(definition.id)}: {`);
        for (const key of navigationKeys(definition)) {
            const field = navigationFieldFor(definition, key);
            const primitive = field.kind === 'enum'
                ? (field.values ?? []).map(value => JSON.stringify(value)).join(' | ')
                : field.kind;
            const type = `${primitive}${field.nullable ? ' | null' : ''}`;
            lines.push(`            ${JSON.stringify(key)}: ${type};`);
        }
        lines.push('        };');
    }
    lines.push('    }', '}', 'export {};', '');
    return lines.join('\n');
}

/** Part of normal source preparation; generation never imports the host's complete config. */
export function generateNavigationRegistry(registrations: readonly NavigationRegistration[] = [], output = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.delba/frontend/Navigation/Registry.generated.d.ts')): boolean {
    const source = renderNavigationRegistry(registrations).replaceAll("'./Definition'", "'@delba/frontend/navigation/definition'");
    if (fs.existsSync(output) && fs.readFileSync(output, 'utf8') === source) return false;
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, source, 'utf8');
    return true;
}
