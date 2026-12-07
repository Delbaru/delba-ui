import fs from 'node:fs';
import path from 'node:path';
import { compileString, Logger } from 'sass';
import ts from 'typescript';
import { pathToFileURL } from 'node:url';
import { retainsPresetFieldTypography } from '../../src/core/Preset/PresetCss';
import type { Source } from './extract';

export type PresetDelivery = 'canonical' | 'surface';
export type PresetDeliveryCertificate = Readonly<{
    requested: PresetDelivery; mode: PresetDelivery; reasons: readonly string[];
}>;
export type PresetStylesheetInventory = Readonly<{
    styles: readonly Source[]; scripts: readonly Source[]; unresolved: readonly string[];
}>;

const inside = (root: string, file: string) => {
    const base = path.resolve(root), candidate = path.resolve(file);
    return candidate === base || candidate.startsWith(base + path.sep);
};
const comments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*$/gm, '');
const skip = /(^|[\\/])(?:node_modules|\.git|\.next[^\\/]*|dist|public|tests|\.agents|\.claude|\.verification|\.delba)([\\/]|$)/;
const generatedStyle = /(?:^|[\\/])(?:du\.g\.(?:module\.)?css|dp[cu]\.g\.(?:module\.)?css|Preset\.generated\.module\.css|_preset-generated\.scss|_utilities\.scss|_field-sizes\.scss)$/;

/** A favicon is a link element, but not a stylesheet. Reject aliases, unknown rel values and escaping bindings. */
function staticIconLink(node: ts.CallExpression): boolean {
    const binding = node.parent;
    if (!ts.isVariableDeclaration(binding) || !ts.isIdentifier(binding.name)) return false;
    const name = binding.name.text;
    let scope: ts.Node = binding;
    while (scope.parent && !ts.isFunctionLike(scope)) scope = scope.parent;
    let rel = 0, safe = true;
    const visit = (child: ts.Node) => {
        if (ts.isIdentifier(child) && child.text === name && child !== binding.name) {
            const parent = child.parent;
            if (ts.isPropertyAccessExpression(parent) && parent.expression === child) {
                if (parent.name.text === 'rel') {
                    const assignment = parent.parent;
                    if (ts.isBinaryExpression(assignment) && assignment.left === parent && assignment.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
                        ts.isStringLiteral(assignment.right) && assignment.right.text === 'icon') rel++;
                    else safe = false;
                } else if (!['href', 'type', 'sizes', 'dataset', 'remove'].includes(parent.name.text)) safe = false;
            } else if (ts.isCallExpression(parent) && parent.arguments.includes(child as ts.Expression) &&
                /^document\.head\.(?:append|appendChild|insertBefore)$/.test(parent.expression.getText())) {
                // Inserting the proven icon in its native destination does not transfer mutation ownership.
            } else safe = false;
        }
        ts.forEachChild(child, visit);
    };
    visit(scope);
    return safe && rel > 0;
}

function runtimeStylesheetMarkup(source: Source): boolean {
    const text = comments(source.text);
    if (/<(?:style|link)\b/.test(text)) return true;
    if (!/\bcreateElement\b|\bdocument\s*\[/.test(text)) return false;
    const ast = ts.createSourceFile(source.file, source.text, ts.ScriptTarget.Latest, true);
    const constants = new Map<string, string>();
    const constantNames = new Set<string>();
    const aliases = new Set(['createElement']);
    const literal = (node: ts.Node | undefined): string | undefined => node &&
        (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text :
        node && ts.isIdentifier(node) ? constants.get(node.text) : undefined;
    const method = (node: ts.Node): string | undefined => ts.isPropertyAccessExpression(node) ? node.name.text :
        ts.isElementAccessExpression(node) ? literal(node.argumentExpression) : undefined;
    const factory = (node: ts.Node): boolean => ts.isIdentifier(node) ? aliases.has(node.text) :
        method(node) === 'createElement' || (ts.isElementAccessExpression(node) && node.expression.getText() === 'document' && method(node) === undefined) ||
        (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
            node.expression.name.text === 'bind' && factory(node.expression.expression));
    const readConstants = (node: ts.Node) => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
            const name = node.name.text;
            const constant = ts.isVariableDeclarationList(node.parent) && Boolean(node.parent.flags & ts.NodeFlags.Const);
            const value = literal(node.initializer);
            if (constant && value !== undefined && !constantNames.has(name)) constants.set(name, value);
            else constants.delete(name);
            constantNames.add(name);
        }
        ts.forEachChild(node, readConstants);
    };
    readConstants(ast);
    const bindings = (node: ts.Node) => {
        if (ts.isVariableDeclaration(node) && node.initializer) {
            if (ts.isIdentifier(node.name)) {
                if (factory(node.initializer)) aliases.add(node.name.text);
            } else if (ts.isObjectBindingPattern(node.name)) for (const element of node.name.elements)
                if ((element.propertyName?.getText() ?? element.name.getText()) === 'createElement' && ts.isIdentifier(element.name)) aliases.add(element.name.text);
        } else if (ts.isImportSpecifier(node) && (node.propertyName?.text ?? node.name.text) === 'createElement') aliases.add(node.name.text);
        else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left) && factory(node.right)) aliases.add(node.left.text);
        ts.forEachChild(node, bindings);
    };
    // Collect aliases before visiting calls; a later assignment must not hide a factory.
    let previousAliases = -1;
    while (previousAliases !== aliases.size) { previousAliases = aliases.size; bindings(ast); }
    let unknown = false;
    const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && factory(node.expression)) {
            const tag = literal(node.arguments[0]);
            if (!tag || tag === 'style') unknown = true;
            else if (tag === 'link' && !(ts.isPropertyAccessExpression(node.expression) &&
                node.expression.expression.getText() === 'document' && staticIconLink(node))) unknown = true;
        }
        ts.forEachChild(node, visit);
    };
    visit(ast);
    return unknown;
}

/** Registry typography emits nested media. Sass must preserve exactly the original single-class selector. */
function utilityDeclarationProof(declaration: string): boolean {
    if (!/[{}]|@layer\b/.test(declaration)) return true;
    try {
        const css = compileString('.duProof{' + declaration + ';}', { logger: Logger.silent }).css;
        const headers = [...css.matchAll(/(?:^|[{}])\s*([^{}]+)\{/g)].map(match => match[1]!.trim());
        return headers.length > 0 && headers.every(header => header === '.duProof' || /^@(?:media|supports)\s/.test(header));
    } catch { return false; }
}

/** Read expanded Sass output conservatively: unknown utility syntax revokes the certificate. */
function retainedRichTextUtilities(css: string): boolean {
    const stack: { utility: boolean }[] = [];
    let token = '', quote = '', escaped = false, parentheses = 0, brackets = 0, rules = 0, declarations = 0;
    const declaration = () => {
        if (!stack.at(-1)?.utility || !token.trim()) return true;
        const property = /^\s*([\w-]+)\s*:/.exec(token)?.[1];
        if (!property || !retainsPresetFieldTypography('field', property)) return false;
        declarations++;
        return true;
    };
    for (const char of comments(css)) {
        if (quote) {
            token += char;
            if (escaped) escaped = false;
            else if (char === '\\') escaped = true;
            else if (char === quote) quote = '';
            continue;
        }
        if (char === '"' || char === "'") { quote = char; token += char; continue; }
        if (char === '(') parentheses++;
        if (char === ')') parentheses--;
        if (char === '[') brackets++;
        if (char === ']') brackets--;
        if (parentheses || brackets) { token += char; continue; }
        if (char === '{') {
            const header = token.trim();
            const utility = Boolean(stack.at(-1)?.utility) || /^@layer\s+ui\.utilities$/.test(header);
            if (utility && !header.startsWith('@')) {
                // A role is one class (below both destinations). Preview is
                // three class/attribute units: it can tie only the retained field group.
                const safeSelector = (selector: string) => /^\.[\w-]+$/.test(selector) ||
                    /^\.[\w-]+\[data-device=(?:"(?:mobile|tablet)"|'(?:mobile|tablet)'|mobile|tablet)\]\s+\.[\w-]+$/.test(selector);
                if (!header.split(',').every(selector => safeSelector(selector.trim()))) return false;
                rules++;
            }
            stack.push({ utility });
            token = '';
        } else if (char === ';') {
            if (!declaration()) return false;
            token = '';
        } else if (char === '}') {
            if (!declaration() || !stack.length) return false;
            stack.pop();
            token = '';
        } else token += char;
    }
    return !quote && !parentheses && !brackets && !stack.length && rules > 0 && declarations > 0;
}

/** Includes CSS guards' inputs as well as TS imports. Missing or external CSS is never assumed harmless. */
export function readPresetStylesheetInventory(root: string, scan: readonly string[], library: string): PresetStylesheetInventory {
    const styles = new Map<string, Source>();
    const scripts = new Map<string, Source>();
    const unresolved: string[] = [];
    const visit = (directory: string) => {
        if (!fs.existsSync(directory)) { unresolved.push(`missing scan directory: ${directory}`); return; }
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            const file = path.join(directory, entry.name);
            if (skip.test(entry.name)) continue;
            if (entry.isSymbolicLink()) { unresolved.push(`unresolved symlink: ${file}`); continue; }
            if (entry.isDirectory()) visit(file);
            else if (!generatedStyle.test(file) && /\.(?:scss|css)$/.test(file))
                styles.set(file, { file, text: fs.readFileSync(file, 'utf8') });
            else if (!inside(library, file) && /\.[cm]?[jt]sx?$/.test(file) && !/\.(?:test|spec)\.[jt]sx?$|\.d\.ts$/.test(file))
                scripts.set(file, { file, text: fs.readFileSync(file, 'utf8') });
        }
    };
    for (const directory of new Set(scan.map(directory => path.resolve(root, directory)))) visit(directory);
    const resolve = (from: string, specifier: string) => {
        if (specifier.startsWith('sass:')) return true;
        // These are exclusively generated owner projections, never author stylesheet inputs.
        if (/^frontend\/(?:theme\.css|responsive-generated|typography-generated|field-sizes|utilities|motion|scrollbar-policy|skin\/(?:tokens|classes))$/.test(specifier)) return true;
        if (specifier === '#frontend-generated/theme.css') return true;
        const base = specifier.startsWith('.') ? path.resolve(path.dirname(from), specifier) :
            specifier.startsWith('@delba/frontend/') ? path.join(library, 'tools', 'sass', specifier) : undefined;
        if (!base) return false;
        const directory = path.dirname(base), name = path.basename(base);
        const options = [base, base + '.scss', base + '.css', path.join(directory, '_' + name),
            path.join(directory, '_' + name + '.scss'), path.join(directory, '_' + name + '.css'),
            path.join(base, '_index.scss'), path.join(base, 'index.scss')];
        const file = options.find(file => generatedStyle.test(file) || (fs.existsSync(file) && fs.statSync(file).isFile()));
        if (!file || (!inside(root, file) && !inside(library, file))) return false;
        if (!styles.has(file) && !generatedStyle.test(file)) styles.set(file, { file, text: fs.readFileSync(file, 'utf8') });
        return true;
    };
    for (const source of scripts.values()) {
        const text = comments(source.text);
        for (const match of text.matchAll(/(?:\bfrom\s*|\b(?:import|require)\s*(?:\(\s*)?)["'`]([^"'`]+\.(?:css|scss))["'`]/g))
            if (!resolve(source.file, match[1]!)) unresolved.push(`${source.file}: unresolved stylesheet ${match[1]}`);
        if (runtimeStylesheetMarkup(source))
            unresolved.push(`${source.file}: runtime stylesheet markup requires an inventory proof`);
    }
    // Map iteration includes newly discovered local Sass dependencies.
    for (const source of styles.values()) {
        const text = comments(source.text);
        const themeBridge = source.file === path.join(library, 'src/core/theme.css') &&
            /^\s*@import ['"]#frontend-generated\/theme\.css['"];\s*$/.test(text);
        if (/@import\b/.test(text) && !themeBridge) unresolved.push(`${source.file}: CSS/Sass @import requires an inventory proof`);
        if (/\bmeta\.load-css\(\s*[^\s"']/.test(text)) unresolved.push(`${source.file}: dynamic Sass stylesheet requires an inventory proof`);
        for (const match of text.matchAll(/(?:@(?:use|forward)\s+|\bmeta\.load-css\(\s*)["']([^"']+)["']/g))
            if (!resolve(source.file, match[1]!)) unresolved.push(`${source.file}: unresolved stylesheet ${match[1]}`);
    }
    return { styles: [...styles.values()].sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0),
        scripts: [...scripts.values()], unresolved: [...new Set(unresolved)] };
}

/** Audited owners are checked by their actual source contracts, not only their filenames. */
export function libraryPresetLayerIssue(relative: string, source: string, library?: string, generatedDirectory = library && path.join(library, '.delba/frontend')): string | undefined {
    const text = comments(source);
    if (!/@layer\b/.test(text)) return;
    const headers = [...text.matchAll(/@layer\s+([^;{]+)[;{]/g)].map(match => match[1]!.trim());
    const knownLayers = ['ui.base', 'ui.scale', 'ui.components', 'ui.utilities', 'ui.states'];
    if (headers.some(header => header.split(',').some(layer => !knownLayers.includes(layer.trim()))))
        return 'unclassified library cascade layer';
    if (!headers.includes('ui.utilities')) return;
    if (relative === 'src/core/tokens.global.scss') {
        const utilityBlocks = [...text.matchAll(/@layer\s+ui\.utilities\s*\{([^{}]*)\}/g)];
        if (utilityBlocks.length === 1 && /^\s*@include\s+meta\.load-css\(['"](?:\.\/|frontend\/)utilities['"]\);\s*$/.test(utilityBlocks[0]![1]!)) return;
        return 'global utility layer no longer contains only generated single-class utilities';
    }
    if (relative === 'src/core/Scroll/ScrollFade.module.scss') {
        try {
            const css = compileString(text).css;
            const selectors = [...css.matchAll(/(?:^|[{}])\s*([^{}]+)\{/g)].map(match => match[1]!.trim());
            if (selectors.every(selector => selector.startsWith('@') || /^\.[\w-]+$|^(?:from|to|[\d.]+%)$/.test(selector))) return;
        } catch { /* Unresolved or changed Sass is not a certificate. */ }
        return 'scroll fade utility selectors are no longer provably below Preset specificity';
    }
    if (relative === 'src/components/RichText/LexicalText.module.scss' && library) {
        try {
            const css = compileString(text, { url: pathToFileURL(path.resolve(library, relative)),
                loadPaths: [...(generatedDirectory ? [path.dirname(generatedDirectory)] : []), path.join(library, 'tools', 'sass')], logger: Logger.silent }).css;
            if (retainedRichTextUtilities(css)) return;
        } catch { /* Missing dependencies or unknown compiled shape preserve canonical delivery. */ }
        return 'RichText utility selectors or writes escape the retained field typography proof';
    }
    return 'shared utility layer needs an owner noninterference proof';
}

/** Explicit surface mode promises a closed stylesheet inventory, not control over arbitrary future runtime CSS. */
export function certifyPresetDelivery(requested: PresetDelivery, inventory: PresetStylesheetInventory,
    library: string, utilityDeclarations: readonly string[] = [], generatedDirectory?: string): PresetDeliveryCertificate {
    if (requested === 'canonical') return { requested, mode: 'canonical', reasons: [] };
    const reasons = [...inventory.unresolved];
    for (const source of inventory.styles) {
        if (!inside(library, source.file)) {
            if (/@layer\b/.test(comments(source.text))) reasons.push(`${source.file}: authored cascade layer`);
        } else {
            const issue = libraryPresetLayerIssue(path.relative(library, source.file).replace(/\\/g, '/'), source.text, library, generatedDirectory);
            if (issue) reasons.push(`${source.file}: ${issue}`);
        }
    }
    if ([...new Set(utilityDeclarations)].some(value => !utilityDeclarationProof(value)))
        reasons.push('generated utility declaration contains structural CSS tokens');
    return { requested, mode: reasons.length ? 'canonical' : 'surface', reasons };
}

export function renderComponentStylesBridge(mode: PresetDelivery): string {
    return '// AUTO-GENERATED: tools/utilities. Do not edit.\n' +
        "import './du.g.css';\n" +
        `import './${mode === 'surface' ? 'dpc' : 'dpu'}.g.css';\n` +
        `import styles from './${mode === 'surface' ? 'dpc' : 'du'}.g.module.css';\n` +
        `export const componentPresetDelivery: 'canonical' | 'surface' = '${mode}';\nexport default styles;\n`;
}

