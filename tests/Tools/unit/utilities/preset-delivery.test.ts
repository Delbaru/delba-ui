import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { certifyPresetDelivery, libraryPresetLayerIssue, readPresetStylesheetInventory,
    renderComponentStylesBridge } from '../../../../tools/utilities/preset-delivery';
import { resolveUtility } from '../../../../src/core/utilities/registry';

function fixture(t: { after: (callback: () => void) => void }) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'preset-delivery-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const library = path.join(root, 'kit');
    const put = (relative: string, text: string) => {
        const file = path.join(root, relative);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
        return file;
    };
    put('src/index.ts', 'export {};');
    put('kit/src/index.ts', 'export {};');
    return { root, library, put, inventory: () => readPresetStylesheetInventory(root, ['src', 'kit'], library) };
}

test('component bridge imports exactly one selected sheet and leaves the pure facade independent', () => {
    for (const mode of ['canonical', 'surface'] as const) {
        const bridge = renderComponentStylesBridge(mode);
        assert.equal([...bridge.matchAll(/\bimport\b/g)].length, 3);
        assert.ok(bridge.startsWith("// AUTO-GENERATED: tools/utilities. Do not edit.\nimport './du.g.css';\n"));
        assert.ok(bridge.includes(mode === 'surface' ? "import './dpc.g.css';" : "import './dpu.g.css';"));
        assert.ok(!bridge.includes(mode === 'surface' ? "import './dpu.g.css';" : "import './dpc.g.css';"));
        assert.ok(bridge.includes(mode === 'surface' ? "'./dpc.g.module.css'" : "'./du.g.module.css'"));
        assert.ok(bridge.includes(`componentPresetDelivery: 'canonical' | 'surface' = '${mode}'`));
        assert.ok(!bridge.includes(mode === 'surface' ? "'./du.g.module.css'" : "'./dpc.g.module.css'"));
    }
});

test('pure helper owns canonical global CSS without adding CSS to the pure generated manifest', () => {
    const preset = fs.readFileSync(new URL('../../../../src/core/Preset/Preset.ts', import.meta.url), 'utf8');
    assert.match(preset, /import '#frontend-generated\/Preset\/du\.g\.css';\s*import '#frontend-generated\/Preset\/dpu\.g\.css';\s*import styles from '#frontend-generated\/Preset\/du\.g\.module\.css';/);
    assert.doesNotMatch(preset, /dpc\.g/);
    const manifest = fs.readFileSync(new URL('../../../../.delba/frontend/Preset/Preset.generated.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(manifest, /import[^\n]*\.css/);
});

test('default canonical delivery needs no sparse certificate; authored layer changes revoke surface delivery', t => {
    const context = fixture(t);
    const file = context.put('src/page.module.scss', '.page { color: red; }');
    assert.equal(certifyPresetDelivery('surface', context.inventory(), context.library).mode, 'surface');
    fs.writeFileSync(file, '@layer ui.utilities { .page.page { color: blue; } }');
    const changed = context.inventory();
    assert.equal(changed.styles.find(source => source.file === file)?.text.includes('@layer'), true);
    const certificate = certifyPresetDelivery('surface', changed, context.library);
    assert.equal(certificate.mode, 'canonical');
    assert.ok(certificate.reasons.some(reason => reason.includes('authored cascade layer')));
    assert.deepEqual(certifyPresetDelivery('canonical', changed, context.library).reasons, []);
});

test('unresolved external CSS and runtime styles fail closed instead of certifying only scanned SCSS', t => {
    const context = fixture(t);
    context.put('src/index.ts', "import 'some-package/theme.css'; export {};\n");
    let certificate = certifyPresetDelivery('surface', context.inventory(), context.library);
    assert.equal(certificate.mode, 'canonical');
    assert.ok(certificate.reasons.some(reason => reason.includes('unresolved stylesheet')));
    context.put('src/index.ts', 'export const content = <style>{runtimeCss}</style>;');
    certificate = certifyPresetDelivery('surface', context.inventory(), context.library);
    assert.equal(certificate.mode, 'canonical');
    assert.ok(certificate.reasons.some(reason => reason.includes('runtime stylesheet markup')));
});

test('a statically owned favicon is not a stylesheet; dynamic rel and escaping link bindings remain unproved', t => {
    const context = fixture(t);
    const icon = "function favicon(){ const marker = document.createElement('link'); marker.rel = 'icon'; marker.href = '/icon.png'; document.head.append(marker); return () => marker.remove(); }";
    context.put('src/icon.ts', icon);
    assert.equal(certifyPresetDelivery('surface', context.inventory(), context.library).mode, 'surface');
    context.put('src/icon.ts', icon.replace("marker.rel = 'icon'", 'marker.rel = getRel()'));
    assert.equal(certifyPresetDelivery('surface', context.inventory(), context.library).mode, 'canonical');
    context.put('src/icon.ts', icon.replace("marker.href = '/icon.png'", 'mutateLink(marker)'));
    assert.equal(certifyPresetDelivery('surface', context.inventory(), context.library).mode, 'canonical');
});

test('template, computed and aliased element factories cannot bypass stylesheet inventory', t => {
    const context = fixture(t);
    for (const source of [
        'document.createElement(`style`)',
        "document['createElement']('style')",
        "const method = 'createElement'; document[method]('style')",
        "const make = document.createElement; make('style')",
        "const {createElement: make} = document; make('style')",
        "const make = document.createElement.bind(document); make('style')",
        "const make = alias; const alias = document.createElement; make('style')",
        "let tag = 'div'; tag = getTag(); document.createElement(tag)",
        "document[unknownFactory()]('style')",
    ]) {
        context.put('src/factory.ts', source);
        assert.equal(certifyPresetDelivery('surface', context.inventory(), context.library).mode, 'canonical', source);
    }
});

test('local Sass dependencies join the inventory and generated projections never become guard inputs', t => {
    const context = fixture(t);
    context.put('src/page.scss', "@use '../theme/palette'; .page { color: red; }");
    const dependency = context.put('theme/_palette.scss', '@layer ui.utilities { .tie.tie { color: red; } }');
    context.put('kit/src/core/Preset/du.g.module.css', '@layer ui.utilities { .canonical.canonical{} }');
    context.put('kit/src/core/Preset/dpc.g.module.css', '@layer ui.utilities { .compiled.compiled{} }');
    context.put('kit/src/core/Preset/du.g.css', '@layer ui.utilities { .canonical.canonical{} }');
    context.put('kit/src/core/Preset/dpu.g.css', '@layer ui.utilities { .pure.pure{} }');
    context.put('kit/src/core/Preset/dpc.g.css', '@layer ui.utilities { .compiled.compiled{} }');
    context.put('kit/src/core/Preset/ComponentStyles.generated.ts', "import styles from './dpc.g.module.css';");
    const inventory = context.inventory();
    assert.ok(inventory.styles.some(source => source.file === dependency));
    assert.ok(!inventory.styles.some(source => /(?:du|dpc)\.g\.(?:module\.)?css$/.test(source.file)));
    assert.ok(!inventory.scripts.some(source => source.file.endsWith('ComponentStyles.generated.ts')));
    assert.equal(certifyPresetDelivery('surface', inventory, context.library).mode, 'canonical');
});

test('slash-normalized Windows roots classify the same library sources and imports', t => {
    const context = fixture(t);
    context.put('src/page.ts', "import './page.scss';");
    context.put('src/page.scss', '.page { color: red; }');
    context.put('kit/src/components/Part.module.scss', '@layer ui.components { .Part{} }');
    const ordinary = context.inventory();
    const slashed = readPresetStylesheetInventory(context.root.replace(/\\/g, '/'), ['src', 'kit'], context.library.replace(/\\/g, '/'));
    assert.deepEqual(slashed, ordinary);
    assert.equal(certifyPresetDelivery('surface', slashed, context.library.replace(/\\/g, '/')).mode, 'surface');
});

test('known global scaffold and ScrollFade prove selector specificity below Preset; changed owners revoke it', () => {
    const root = fileURLToPath(new URL('../../../../', import.meta.url));
    const fade = fs.readFileSync(path.join(root, 'src/core/Scroll/ScrollFade.module.scss'), 'utf8');
    const tokens = fs.readFileSync(path.join(root, 'src/core/tokens.global.scss'), 'utf8');
    assert.equal(libraryPresetLayerIssue('src/core/Scroll/ScrollFade.module.scss', fade), undefined);
    assert.equal(libraryPresetLayerIssue('src/core/tokens.global.scss', tokens), undefined);
    assert.match(libraryPresetLayerIssue('src/core/Scroll/ScrollFade.module.scss', fade.replace('.VerticalFade {', '.VerticalFade.selected {'))!, /specificity/);
    assert.match(libraryPresetLayerIssue('src/core/tokens.global.scss', tokens.replace("meta.load-css('frontend/utilities')", "meta.load-css('./unclassified')"))!, /single-class/);
});

test('expanded RichText utility roles are certified only with protected field writes and reviewed selector specificity', t => {
    const context = fixture(t);
    const relative = 'kit/src/components/RichText/LexicalText.module.scss';
    const safe = '@layer ui.utilities { .role-p { font: var(--font); } .RichText[data-device="mobile"] .role-p { font-weight: 600; } }';
    context.put(relative, safe);
    assert.equal(certifyPresetDelivery('surface', context.inventory(), context.library).mode, 'surface');
    context.put(relative, safe.replace('font-weight: 600', 'padding: 20px'));
    let certificate = certifyPresetDelivery('surface', context.inventory(), context.library);
    assert.equal(certificate.mode, 'canonical');
    assert.ok(certificate.reasons.some(reason => reason.includes('retained field typography proof')));
    context.put(relative, safe.replace('.role-p { font:', '.role-p.tie { font:'));
    certificate = certifyPresetDelivery('surface', context.inventory(), context.library);
    assert.equal(certificate.mode, 'canonical', 'An equal-specificity root selector must revoke the certificate too');
    assert.match(libraryPresetLayerIssue('src/unknown.scss', '@layer ui { @layer utilities { .tie.tie{} } }')!, /unclassified/);
});

test('the real expanded RichText owner keeps every shared utility write inside the retained closure', () => {
    const root = fileURLToPath(new URL('../../../../', import.meta.url));
    const relative = 'src/components/RichText/LexicalText.module.scss';
    const source = fs.readFileSync(path.join(root, relative), 'utf8');
    assert.equal(libraryPresetLayerIssue(relative, source, root), undefined);
    assert.match(libraryPresetLayerIssue(relative, source + '@layer ui.utilities{.RichText[data-device="mobile"] .role-p{padding:1px}}', root)!, /retained field typography/);
});

test('utility values cannot use structural CSS tokens to escape their single-class selector proof', t => {
    const context = fixture(t);
    const inventory = context.inventory();
    assert.equal(certifyPresetDelivery('surface', inventory, context.library, ['color:red']).mode, 'surface');
    assert.equal(certifyPresetDelivery('surface', inventory, context.library, ['color:red;} .tie.tie {color:blue']).mode, 'canonical');
    const typography = resolveUtility('font')!.declare('body')!;
    assert.ok(typography.includes('@media'));
    assert.equal(certifyPresetDelivery('surface', inventory, context.library, [typography]).mode, 'surface');
    assert.equal(certifyPresetDelivery('surface', inventory, context.library, ['@layer ui.utilities{color:red}']).mode, 'canonical');
    assert.equal(certifyPresetDelivery('surface', inventory, context.library, ['@at-root .duProof.extra{color:red}']).mode, 'canonical');
});

