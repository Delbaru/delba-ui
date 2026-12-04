import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

import { extractUtilityRules, type PresetCandidate, type Source } from '../../../../tools/utilities/extract';
import { createPresetCompiler } from '../../../../tools/utilities/presets';
import { starterFrontend } from '../../../../tools/visual/starter';

const native: Source = { file: '/fixture/native.tsx', text: `
  import { frontend } from '@delba/frontend';
  export function Native(props) { return frontend.preset.resolve(props); }
` };
const roots: Source = { file: '/fixture/roots.tsx', text: `
  import { Native } from './native';
  export function Root({ preset, ...props }) { return <Native preset={preset} {...props} />; }
  export function Icon({ preset, ...props }) { return <Native preset={preset} {...props} />; }
` };
const candidates = (sources: Source[]) => {
    const result: PresetCandidate[] = [];
    extractUtilityRules(sources, {}, candidate => {
        if (candidate.surface?.owner.startsWith('/fixture/page.tsx:')) result.push(candidate);
    });
    return result;
};

async function resolverFor(output: ReturnType<ReturnType<typeof createPresetCompiler>['render']>) {
    const javascript = (source: string) => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText).toString('base64');
    const generated = javascript(output.ts);
    const resolverFile = new URL('../../../../src/core/Preset/PresetResolver.ts', import.meta.url);
    const source = readFileSync(resolverFile, 'utf8').replace(/from '((?:\.|#frontend-generated\/)[^']+)'/g,
        (_, specifier: string) => 'from ' + JSON.stringify(specifier === '#frontend-generated/Preset/Preset.generated' ? generated : new URL(specifier, resolverFile).href));
    return await import(javascript(source)) as typeof import('../../../../src/core/Preset/PresetResolver');
}

test('callable Object.assign roots and members resolve through const aliases and index reexports', () => {
    const result = candidates([native, roots,
        { file: '/fixture/index.ts', text: `
          import { Root as ImportedRoot, Icon as ImportedIcon } from './roots';
          const RootAlias = ImportedRoot;
          const IconAlias = ImportedIcon;
          const Composite = Object.assign(RootAlias, { Icon: IconAlias });
          const Alias = Composite;
          export { Alias as Button };
        ` },
        { file: '/fixture/ui.ts', text: `export { Button as Action } from './index';` },
        { file: '/fixture/page.tsx', text: `
          import { Action } from './ui';
          const RootAlias = Action;
          const MemberAlias = Action.Icon;
          const page = <><RootAlias preset={{ color: 'red' }} gap={8} />
            <Action.Icon preset={{ color: 'blue' }} gap={12} />
            <MemberAlias preset={{ color: 'green' }} gap={16} /></>;
        ` },
    ]);
    assert.deepEqual(result.map(candidate => [candidate.props.gap, candidate.surface!.preset.color]),
        [[8, 'red'], [12, 'blue'], [16, 'green']]);
});

test('Object.assign preserves the last statically declared member across literal sources', () => {
    const result = candidates([native, roots,
        { file: '/fixture/index.ts', text: `
          import { Root, Icon } from './roots';
          export const Button = Object.assign(Root, { Icon: unknownMember }, { Icon });
        ` },
        { file: '/fixture/page.tsx', text: `
          import { Button } from './index';
          const page = <Button.Icon preset={{ color: 'blue' }} gap={12} />;
        ` },
    ]);
    assert.equal(result.length, 1);
    assert.equal(result[0]!.props.gap, 12);
});

test('mutable, scoped, cyclic and dynamic component aliases remain unproved', () => {
    for (const declaration of [
        `let Button = Root;`,
        `var Button = Root;`,
        `function scope() { const Button = Root; }`,
        `const Button = Other; const Other = Button;`,
        `const Button = factory(Root);`,
        `const Button = Object.assign(Root, dynamicMembers);`,
        `const Button = Object.assign(Root, { ...dynamicMembers });`,
        `const Button = Object.assign(Root, { [memberName]: Icon });`,
        `const Button = Object.assign(Root, { get Icon() { return Icon; } });`,
        `const Button = Object.assign(Root, { __proto__: Icon });`,
        `const Button = Object.assign(unknownRoot, { Icon });`,
        `const Object = runtimeObject; const Button = Object.assign(Root, { Icon });`,
        `function Object() {} const Button = Object.assign(Root, { Icon });`,
        `const { Object } = runtimeObject; const Button = Object.assign(Root, { Icon });`,
        `import Object from './object'; const Button = Object.assign(Root, { Icon });`,
    ]) {
        const result = candidates([native, roots,
            { file: '/fixture/index.ts', text: `import { Root, Icon } from './roots'; ${declaration} export { Button };` },
            { file: '/fixture/page.tsx', text: `import { Button } from './index'; const page = <Button preset={{ color: 'red' }} gap={8} />;` },
        ]);
        assert.equal(result.length, 0, declaration);
    }
});

// Reproduces the observed TaskCard Title input and its public barrel shape.
// The compiler owns this finite complete plan; it must not approximate a partial role.
const titleProps = `h={['auto','auto','auto']} min_h={[20,20,20]} p={[0,0,0]} r={[0,0,0]}
  border_width={[0,0,0]} grow={[1,1,1]} min_w={[0,0,0]} justify="start"
  text_align={['left','left','left']} white_space={['normal','normal','normal']}
  color="var(--text)" bg={['transparent','transparent','transparent']}
  states={{ hover: { bg: ['transparent','transparent','transparent'], color: 'var(--text)' } }}`;
const titleSources = (composite: boolean): Source[] => [native,
    { file: '/fixture/button.tsx', text: `
      import { Native } from './native';
      const presets = { quiet: {
        cursor: 'pointer', h: [28,28,28], p: [[4,8],[4,8],[4,8]], r: [4,4,4], gap: [8,8,8],
        align: ['center','center','center'], justify: ['center','center','center'], font: 'p2',
        bg: ['transparent','transparent','transparent'], color: 'var(--text)', border_width: [1,1,1],
        border_style: ['solid','solid','solid'], border_color: ['transparent','transparent','transparent'],
        states: { hover: { bg: ['var(--secondary-hover)','var(--secondary-hover)','var(--secondary-hover)'], color: 'var(--text)' },
          active: { bg: ['var(--secondary-pressed)','var(--secondary-pressed)','var(--secondary-pressed)'], color: 'var(--text)' },
          pressed: { bg: ['var(--secondary-pressed)','var(--secondary-pressed)','var(--secondary-pressed)'] },
          disabled: { cursor: 'default', color: 'var(--text-disabled)', opacity: [0.4,0.4,0.4] } }
      } };
      export function DButton({ preset = 'quiet', multiline = false, ...props }) {
        return <Native preset={presets[preset]}
          white_space={multiline ? ['normal','normal','normal'] : ['nowrap','nowrap','nowrap']}
          text_align={multiline ? ['left','left','left'] : undefined}
          h={multiline ? ['auto','auto','auto'] : undefined}
          min_h={multiline ? presets[preset].h : undefined} {...props} />;
      }
    ` },
    { file: '/fixture/index.ts', text: composite
        ? `import { DButton as Root } from './button'; export const DButton = Object.assign(Root, { Icon: Root });`
        : `export { DButton } from './button';` },
    { file: '/fixture/ui.ts', text: `export { DButton } from './index';` },
    { file: '/fixture/page.tsx', text: `import { DButton } from './ui';
      export function Title() { return <DButton preset="quiet" ${titleProps} />; }` },
];

test('TaskCard Title barrel input compiles the same complete single-class surface as a direct root', async () => {
    const compile = (composite: boolean) => {
        const compiler = createPresetCompiler();
        extractUtilityRules(titleSources(composite), {}, compiler.collect);
        return compiler.render(starterFrontend.responsive);
    };
    const output = compile(true), direct = compile(false);
    assert.deepEqual(output.entries, direct.entries);
    assert.deepEqual(output.surfaces, direct.surfaces);
    assert.equal(output.version, direct.version);
    assert.ok(output.surfaceInventory.some(item => item.owner.endsWith(':DButton') && item.owner.startsWith('/fixture/page.tsx:')));
    const selected = candidates(titleSources(true));
    assert.equal(selected.length, 1);
    assert.deepEqual(selected[0]!.props.h, ['auto', 'auto', 'auto']);
    assert.deepEqual(selected[0]!.surface!.preset.gap, [8, 8, 8]);

    const resolver = await resolverFor(output);
    const candidate = selected[0]!;
    const result = resolver.resolveComponentPresetProps({ preset: candidate.surface!.preset, ...candidate.props }, {},
        { ui_Preset: 'fixture', Fallback_3: 'schema', ['Version_' + output.version]: 'version' });
    assert.equal(result.resource, undefined);
    assert.deepEqual(result.props.style, {});
    assert.equal(result.props.className.split(/\s+/).filter(name => /^duR_/.test(name)).length, 1);
    assert.doesNotMatch(result.props.className, /duvR|duSR_/);
});

test('a native owner keeps its complete DButton surface when its content contains another styled wrapper', async () => {
    // Real DButton renders a conditional DText inside Button. Once DText also
    // has a known contract, it must not become a second root of its parent.
    const sources = titleSources(true).map(source => source.file === '/fixture/button.tsx' ? {
        ...source,
        text: source.text.replace('export function DButton({', `
          function DText({ variant = 'p2', ...props }) { return <Native font={variant} {...props} />; }
          export function DButton({`)
            .replace('min_h={multiline ? presets[preset].h : undefined} {...props} />;',
                `min_h={multiline ? presets[preset].h : undefined} {...props}>
                   {props.children ?? (props.text !== undefined ? <DText as="span" font="p2">{props.text}</DText> : null)}
                 </Native>;`),
    } : source);
    assert.ok(sources.find(source => source.file === '/fixture/button.tsx')!.text.includes('props.children ??'));
    const selected = candidates(sources);
    assert.equal(selected.length, 1);
    const compiler = createPresetCompiler();
    extractUtilityRules(sources, {}, compiler.collect);
    const output = compiler.render(starterFrontend.responsive);
    const resolver = await resolverFor(output);
    const candidate = selected[0]!;
    const result = resolver.resolveComponentPresetProps({ preset: candidate.surface!.preset, ...candidate.props }, {},
        { ui_Preset: 'fixture', Fallback_3: 'schema', ['Version_' + output.version]: 'version' });
    assert.equal(result.resource, undefined);
    assert.deepEqual(result.props.style, {});
    assert.equal(result.props.className.split(/\s+/).filter(name => /^duR_/.test(name)).length, 1);
});

test('independent sibling styled roots still leave wrapper specialization unproved', () => {
    const selected = candidates([native,
        { file: '/fixture/roots.tsx', text: `
          import { Native } from './native';
          function DText({ variant = 'p2', ...props }) { return <Native font={variant} {...props} />; }
          export function Pair({ preset, ...props }) {
            return <><Native preset={preset} {...props} /><DText font="p2">Sibling</DText></>;
          }
        ` },
        { file: '/fixture/page.tsx', text: `import { Pair } from './roots'; const page = <Pair gap={8} />;` },
    ]);
    assert.equal(selected.length, 0);
});

test('AssistantWelcome multiline control reaches the native surface instead of selecting the wrapper default', async () => {
    const sources = titleSources(true).filter(source => source.file !== '/fixture/page.tsx');
    sources.push({ file: '/fixture/page.tsx', text: `
      import { DButton } from './ui';
      const welcome = <DButton preset="quiet" multiline p={[12,12,12]} r={[4,4,4]} gap={[12,12,12]}
        align={['center','center','center']} justify={['space_between','space_between','space_between']} />;
      const ordinary = <DButton preset="quiet" multiline={false} p={[12,12,12]} />;
    ` });
    const selected = candidates(sources);
    assert.equal(selected.length, 2);
    assert.deepEqual(selected[0]!.props.h, ['auto', 'auto', 'auto']);
    assert.deepEqual(selected[0]!.props.min_h, [28, 28, 28]);
    assert.deepEqual(selected[0]!.props.white_space, ['normal', 'normal', 'normal']);
    assert.deepEqual(selected[0]!.props.text_align, ['left', 'left', 'left']);
    assert.deepEqual(selected[1]!.props.white_space, ['nowrap', 'nowrap', 'nowrap']);
    assert.equal(selected[1]!.props.h, undefined);
    const compiler = createPresetCompiler();
    extractUtilityRules(sources, {}, compiler.collect);
    const output = compiler.render(starterFrontend.responsive);
    const resolver = await resolverFor(output);
    for (const candidate of selected) {
        const result = resolver.resolveComponentPresetProps({ preset: candidate.surface!.preset, ...candidate.props }, {},
            { ui_Preset: 'fixture', Fallback_3: 'schema', ['Version_' + output.version]: 'version' });
        assert.deepEqual(result.props.style, {});
        assert.equal(result.resource, undefined);
        assert.equal(result.props.className.split(/\s+/).filter(name => /^duR_/.test(name)).length, 1);
    }
});

test('DButton.Icon spread-selected role and nested caller button override specialize as one ordered plan', async () => {
    const sources = titleSources(true).filter(source => source.file !== '/fixture/page.tsx' && source.file !== '/fixture/index.ts');
    sources.push({ file: '/fixture/icon.tsx', text: `
      import { DButton } from './button';
      const presets = { quiet: { button: { preset: 'quiet', w: [28,28,28], h: [28,28,28], p: [0,0,0] } } };
      export function Icon({ preset = 'quiet', button, ...props }) {
        return <DButton {...presets[preset].button} {...button} {...props} />;
      }
    ` }, { file: '/fixture/index.ts', text: `
      import { DButton as Root } from './button'; import { Icon } from './icon';
      export const DButton = Object.assign(Root, { Icon });
    ` }, { file: '/fixture/page.tsx', text: `
      import { DButton } from './ui';
      const send = <DButton.Icon button={{ h: 24, p: 2 }} h={[28,28,28]} />;
    ` });
    const selected = candidates(sources);
    assert.equal(selected.length, 1);
    assert.deepEqual(selected[0]!.props.h, [28, 28, 28], 'last caller props override the nested button object');
    assert.equal(selected[0]!.props.p, 2);
    assert.deepEqual(selected[0]!.props.w, [28, 28, 28]);
    const compiler = createPresetCompiler();
    extractUtilityRules(sources, {}, compiler.collect);
    const output = compiler.render(starterFrontend.responsive);
    const resolver = await resolverFor(output);
    const candidate = selected[0]!;
    const result = resolver.resolveComponentPresetProps({ preset: candidate.surface!.preset, ...candidate.props }, {},
        { ui_Preset: 'fixture', Fallback_3: 'schema', ['Version_' + output.version]: 'version' });
    assert.deepEqual(result.props.style, {});
    assert.equal(result.resource, undefined);
    assert.equal(result.props.className.split(/\s+/).filter(name => /^duR_/.test(name)).length, 1);
});

test('nested finite controls retain member reads, aliases and observed spread order without evaluating calls', () => {
    const result = candidates([native,
        { file: '/fixture/wrapper.tsx', text: `
          import { Native } from './native';
          const role = { bg: 'white', p: 4 };
          export function Wrapper({ expanded = false, box, ...props }) {
            const wide = expanded;
            return <Native preset={role} w={wide ? 80 : 40} {...box} h={box?.h ?? 20} {...props} />;
          }
        ` },
        { file: '/fixture/page.tsx', text: `
          import { Wrapper } from './wrapper';
          const concrete = <Wrapper expanded box={{ w: 60, h: 24, p: 8 }} w={72} />;
          const opaque = <Wrapper box={{ p: runtimePadding() }} />;
        ` },
    ]);
    assert.equal(result.length, 2);
    assert.equal(result[0]!.props.w, 72);
    assert.equal(result[0]!.props.h, 24);
    assert.equal(result[0]!.props.p, 8);
    assert.equal(typeof result[1]!.props.p, 'symbol', 'opaque data must survive as unknown rather than becoming a default');
});
