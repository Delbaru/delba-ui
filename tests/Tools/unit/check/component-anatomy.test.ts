import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';
import { compileString } from 'sass';
import {
    checkComponentScaffolds,
    componentAnatomyRule,
    publicComponentScaffolds,
    visualComponents,
} from '../../../../tools/check/rules/component-anatomy.mjs';

function fixture(
    run: (
        root: string,
        write: (name: string, text: string) => void,
        inspect: (name: string) => Array<{ message: string }>,
    ) => void,
) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-anatomy-'));
    const write = (name: string, text: string) => {
        const file = path.join(root, 'src/components', name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
    };
    const inspect = (name: string) => {
        const file = path.join(root, 'src/components', name);
        return componentAnatomyRule.check(
            ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true),
            { root },
        );
    };
    try {
        run(root, write, inspect);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
}

test('native public mechanisms retain their declared files and allow genuine local helpers', () =>
    fixture((root, write) => {
        for (const { directory, name, configuration, surface } of publicComponentScaffolds) {
            for (const file of [
                `${name}.types.ts`,
                ...(configuration === 'required' ? [`${name}.config.ts`] : []),
                `${name}.tsx`,
                ...(surface ? [`${surface}/index.ts`, `${surface}/${surface}.tsx`, `${surface}/${surface}.module.scss`] : [`${name}.module.scss`]),
                'index.ts',
            ]) {
                write(`${directory}/${file}`, '');
            }
        }
        write('Accordion/Accordion.model.ts', '');
        write('Legacy/Legacy.tsx', '');
        assert.deepEqual(checkComponentScaffolds(root), []);

        fs.unlinkSync(
            path.join(root, 'src/components/Accordion/AccordionItem/AccordionItem.types.ts'),
        );
        const diagnostics = checkComponentScaffolds(root);
        assert.deepEqual(
            diagnostics.map((item: { message: string }) => item.message),
            ['AccordionItem: отсутствует AccordionItem.types.ts.'],
        );
    }));

test('configuration-free geometry primitives retain mandatory types and styled ownership', () =>
    fixture((root, write) => {
        for (const { directory, name, configuration, surface } of publicComponentScaffolds) {
            for (const file of [
                `${name}.types.ts`, `${name}.tsx`, 'index.ts',
                ...(surface ? [`${surface}/index.ts`, `${surface}/${surface}.tsx`, `${surface}/${surface}.module.scss`] : [`${name}.module.scss`]),
            ]) {
                write(`${directory}/${file}`, '');
            }
            if (configuration === 'required') write(`${directory}/${name}.config.ts`, 'export const DEFAULT_TYPE = "button";');
        }
        assert.deepEqual(checkComponentScaffolds(root), []);
        assert.deepEqual(publicComponentScaffolds.filter(owner => owner.configuration === 'none').map(owner => owner.directory),
            ['ClipShape', 'Flex', 'Grid', 'Grid/GridItem']);

        fs.unlinkSync(path.join(root, 'src/components/Button/Button.config.ts'));
        fs.unlinkSync(path.join(root, 'src/components/Flex/Flex.types.ts'));
        fs.unlinkSync(path.join(root, 'src/components/Flex/FlexSurface/FlexSurface.module.scss'));
        fs.unlinkSync(path.join(root, 'src/components/Grid/GridItem/GridItem.module.scss'));
        assert.deepEqual(checkComponentScaffolds(root).map(item => item.message).sort(), [
            'Button: отсутствует Button.config.ts.',
            'Flex: отсутствует Flex.types.ts.',
            'Flex: отсутствует FlexSurface/FlexSurface.module.scss.',
            'GridItem: отсутствует GridItem.module.scss.',
        ]);
    }));

test('D author rules are distinct from native scaffolds and inspect local preset limits', () =>
    fixture((root, write, inspect) => {
        write('Button/Button.tsx', 'const presets = { a:{}, b:{}, c:{}, d:{}, e:{}, f:{}, g:{} };');
        assert.deepEqual(inspect('Button/Button.tsx'), []);

        const file = path.join(root, 'src/shared/ui/DButton/DButton.tsx');
        const source = ts.createSourceFile(
            file,
            'const presets = { a:{}, b:{}, c:{}, d:{}, e:{}, f:{}, g:{} };',
            ts.ScriptTarget.Latest,
            true,
        );
        assert.match(componentAnatomyRule.check(source, { root })[0]?.message ?? '', /максимум 6/);
        assert.ok(
            checkComponentScaffolds(root).some((diagnostic) =>
                diagnostic.message.includes('Button.types.ts')),
        );
    }));

test('visual owner requires its own stylesheet, even when all geometry is props', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.tsx', 'export function Panel() { return <Flex />; }');
        assert.match(
            inspect('Panel/Panel.tsx')[0]?.message ?? '',
            /отсутствует собственный Panel.module.scss/,
        );
    }));

test('reviewed native page transition boundary needs no artificial DOM or CSS module', () =>
    fixture((_root, write, inspect) => {
        write(
            'PageTransition/PageTransition.tsx',
            'export function PageTransition({children}) { return <React.ViewTransition>{children}</React.ViewTransition>; }',
        );
        assert.deepEqual(inspect('PageTransition/PageTransition.tsx'), []);
    }));

test('empty named selector plus owning module class is valid without dummy CSS or global marker', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '@layer ui.components { .Panel {} }');
        write(
            'Panel/Panel.tsx',
            `import local from './Panel.module.scss'; export function Panel() { return <Flex className={local.Panel} />; }`,
        );
        assert.deepEqual(inspect('Panel/Panel.tsx'), []);
    }));

test('props-only component keeps an empty owning stylesheet without fake bindings', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '');
        write('Panel/Panel.tsx', 'export function Panel() { return <Flex />; }');
        assert.deepEqual(inspect('Panel/Panel.tsx'), []);
    }));

test('parent stylesheet imports are rejected regardless of alias', () =>
    fixture((_root, write, inspect) => {
        write(
            'Panel/Child/Child.tsx',
            `import theme from '../Panel.module.scss'; export function Child() { return <Flex className={theme.Child} />; }`,
        );
        assert.match(inspect('Panel/Child/Child.tsx')[0]?.message ?? '', /SCSS родителя/);
    }));

test('className can be owned by the component model/config, never by a sibling', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '.Panel {}');
        write(
            'Panel/Panel.tsx',
            'export function Panel() { return <FieldFrame layout={model.layout} />; }',
        );
        write(
            'Panel/Panel.config.ts',
            `import styles from './Panel.module.scss'; export const layout = { className: styles.Panel };`,
        );
        assert.deepEqual(inspect('Panel/Panel.tsx'), []);
        write(
            'Panel/Panel.config.ts',
            'export const example = "className: cx(\'Panel\', styles.Panel)";',
        );
        assert.match(inspect('Panel/Panel.tsx')[0]?.message ?? '', /className/);
    }));

test('literal component markers are rejected while utility and third-party classes remain valid', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '.Panel {}');
        write(
            'Panel/Panel.tsx',
            `import styles from './Panel.module.scss'; export function Panel() { return <Flex className={cx('Panel', styles.Panel, 'ui-panel', 'swiper-slide')} />; }`,
        );
        assert.match(inspect('Panel/Panel.tsx')[0]?.message ?? '', /Глобальный класс Panel/);
        write(
            'Panel/Panel.tsx',
            `import styles from './Panel.module.scss'; export function Panel() { return <Flex className={cx(styles.Panel, 'ui-panel', 'swiper-slide')} />; }`,
        );
        assert.deepEqual(inspect('Panel/Panel.tsx'), []);
        write('Panel/Panel.model.ts', `element.classList.add('Panel');`);
        assert.match(inspect('Panel/Panel.model.ts')[0]?.message ?? '', /Глобальный класс Panel/);
    }));

test('compiled empty module has no root selector to promise as a DOM marker', () => {
    const empty = compileString('@layer ui.components { .Panel {} }').css.trim();
    const styled = compileString('@layer ui.components { .Panel { color: red; } }').css.trim();
    assert.deepEqual(
        { empty, styled },
        {
            empty: '@layer ui.components {}',
            styled: '@layer ui.components {\n  .Panel {\n    color: red;\n  }\n}',
        },
    );
});

test('comments, strings, class on another component and stripped-selector-only markers do not prove anatomy', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '/* .Panel {} */ .other {}');
        write(
            'Panel/Panel.tsx',
            `import styles from './Panel.module.scss'; export function Panel() { return <Flex className={styles.Panel} />; }`,
        );
        assert.equal(inspect('Panel/Panel.tsx').length, 1);
    }));

test('hooks, children-only providers, fragment passthrough and render helpers do not get artificial DOM', () => {
    const source = ts.createSourceFile(
        'src/components/Context.tsx',
        `
    export function Provider({ children }) { return <Context.Provider value={value}>{children}</Context.Provider>; }
    export function Passage({ children }) { return <>{children}</>; }
    export function useState() { return { value: 1 }; }
    function renderText(text) { return <br />; }
  `,
        ts.ScriptTarget.Latest,
        true,
    );
    assert.deepEqual(visualComponents(source), []);
});

test('providers with their own rendered surface and internal visual functions are inspected', () => {
    const source = ts.createSourceFile(
        'src/components/Toast.tsx',
        `
    export function Provider({ children }) { return <Context.Provider>{children}{createPortal(<Flex />, host)}</Context.Provider>; }
    const Item = () => <Text />;
    function Holder() { function Child() { return <Flex />; } return <Child />; }
  `,
        ts.ScriptTarget.Latest,
        true,
    );
    assert.deepEqual(
        visualComponents(source).map((item) => item.name),
        ['Provider', 'Item', 'Holder', 'Child'],
    );
});

test('same-directory sibling styles are rejected even when the owner has its own module', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '.Panel {}');
        write(
            'Panel/Panel.tsx',
            `import own from './Panel.module.scss'; import sibling from './Sibling.module.scss'; export function Panel() { return <Flex className={cx('Panel', own.Panel, sibling.row)} />; }`,
        );
        assert.match(inspect('Panel/Panel.tsx')[0]?.message ?? '', /SCSS родителя/);
    }));

test('local class variable initializers are followed through aliases', () =>
    fixture((_root, write, inspect) => {
        write('Panel/Panel.module.scss', '.Panel {}');
        write(
            'Panel/Panel.tsx',
            `import styles from './Panel.module.scss'; export function Panel() { const base = cx(styles.Panel, own); const classes = cx(base, extra); return <Flex className={classes} />; }`,
        );
        assert.deepEqual(inspect('Panel/Panel.tsx'), []);
    }));

test('reviewed DOM-free adapters are exempt without exempting actual surfaces', () =>
    fixture((_root, write, inspect) => {
        write(
            'Modal/Modal.tsx',
            'export function Modal() { return <ModalSurface />; } function DeclarativeModal() { return <ModalSurface />; } function ModalSurface() { return <div />; }',
        );
        assert.equal(inspect('Modal/Modal.tsx').length, 1);
        assert.match(inspect('Modal/Modal.tsx')[0]?.message ?? '', /ModalSurface/);
    }));
