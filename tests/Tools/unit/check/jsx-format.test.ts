import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';
import ts from 'typescript';

import { countViolations } from '../../../../tools/check-rules.mjs';
import { jsxFormatRule } from '../../../../tools/check/rules/jsx-format.mjs';

const file = 'src/components/Example.tsx';
const fixtureOptions = { printWidth: 140, tabWidth: 4 };
const format = (text: string) => jsxFormatRule.fix(text, file, fixtureOptions);
const check = (text: string) => jsxFormatRule.count(text, file, fixtureOptions);

test('compact JSX with props and a short expression child stays on one line', () => {
  const input = `const text = (
    <Text
        variant="lead"
        color={d.hero_color}
        maxW="52rem"
    >
        {d.hero_eyebrow}
    </Text>
);
const flex = <Flex dir="row" align="center" gap="12">{items}</Flex>;
const threeProps = <Flex dir="row" align="center" gap="12" justify="between">{items}</Flex>;`;
  const expected = `const text = (
    <Text variant="lead" color={d.hero_color} maxW="52rem">{d.hero_eyebrow}</Text>
);
const flex = <Flex dir="row" align="center" gap="12">{items}</Flex>;
const threeProps = <Flex dir="row" align="center" gap="12" justify="between">{items}</Flex>;`;
  assert.equal(format(input), expected);
  assert.ok(check(input).length > 0);
  assert.deepEqual(check(expected), []);
  assert.equal(format(expected), expected);
});

test('long tags wrap attributes individually and put the terminator at tag indentation', () => {
  const input = `const view = <Section first="A deliberately long value that consumes a substantial portion of the available width" second="Another long value that pushes this tag beyond the configured print width" />;`;
  const expected = `const view = <Section
    first="A deliberately long value that consumes a substantial portion of the available width"
    second="Another long value that pushes this tag beyond the configured print width"
/>;`;
  assert.equal(format(input), expected);
  assert.equal(format(expected), expected);
});

test('nearest Prettier config and explicit options control width without changing multiline values', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsx-format-config-'));
  try {
    const filepath = path.join(dir, 'Example.tsx');
    fs.writeFileSync(path.join(dir, '.prettierrc'), JSON.stringify({ printWidth: 60, tabWidth: 4 }));
    const input = `const value = <Item alpha="a value that makes the complete opening tag exceed sixty columns" beta="another value" />;`;
    const expected = `const value = <Item
    alpha="a value that makes the complete opening tag exceed sixty columns"
    beta="another value"
/>;`;
    assert.equal(jsxFormatRule.fix(input, filepath), expected);
    assert.equal(jsxFormatRule.fix('const value = <Item alpha="long enough" beta="also long" />;', file, { printWidth: 40, tabWidth: 4 }), 'const value = <Item\n    alpha="long enough"\n    beta="also long"\n/>;');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const multilineValue = `const view = <Hero data={{\n    title: 'A short title',\n    eyebrow: 'A short eyebrow',\n  }} compact="yes" />;`;
  assert.deepEqual(check(multilineValue), []);
  assert.equal(format(multilineValue), multilineValue);
});

test('nested JSX tag fixes do not overlap or lose nested attributes', () => {
  const input = `const view = <Card start={<Icon alpha="one long value to force this nested JSX tag beyond the configured print width" beta="another long value also forcing a line break" />} role="group" />;`;
  const expected = `const view = <Card
    start={<Icon
        alpha="one long value to force this nested JSX tag beyond the configured print width"
        beta="another long value also forcing a line break"
    />}
    role="group"
/>;`;
  assert.equal(format(input), expected);
  assert.deepEqual(check(expected), []);
  assert.equal(format(expected), expected);
});

test('well formatted source and comments, strings, and code snippets are ignored', () => {
  const input = `// <Card id="comment" className="example">
const example = "<Card id=\\"one\\" className=\\"two\\">";
const view = <Card id="https://example.test/a" className="two"><Text>keep this text</Text></Card>;
const commented = <Card id="one" /* keep comment */ className="two" />;`;
  assert.deepEqual(check(input), []);
  assert.equal(format(input), input);
});

test('complex children and whitespace-significant text stay untouched', () => {
  const input = `<Text> leading and trailing </Text>
<Text> {label} </Text>
<Text>
  before {label} after
</Text>
<Text>
  <span>{label}</span>
</Text>`;
  assert.deepEqual(check(input), []);
  assert.equal(format(input), input);
});

test('safe fixes preserve CRLF and JSX text whitespace', () => {
  const input = '<Item a="1" b="2" />\r\n<Text>\r\n  {label}\r\n</Text>\r\n<Text> leading </Text>\r\n';
  const expected = '<Item a="1" b="2" />\r\n<Text>{label}</Text>\r\n<Text> leading </Text>\r\n';
  assert.equal(format(input), expected);
  assert.equal(format(expected), expected);
});

test('typecheck fixtures keep JSX diagnostics on the line covered by ts-expect-error', () => {
  const fixture = '// @ts-expect-error Invalid option.\nconst invalid = <Select options={options} value={countries} />;';
  assert.deepEqual(jsxFormatRule.count(fixture, 'Select.typecheck.tsx'), []);
  assert.equal(jsxFormatRule.fix(fixture, 'Select.typecheck.tsx'), fixture);
});

test('Prettier 3 keeps short JSX inline, wraps long tags in four spaces, and is idempotent', async () => {
  const input = `const text = <Text variant="lead" color="white" maxW="52rem">{d.hero_eyebrow}</Text>;
const styled = <Text tone={ { color : "white" } }>{data.title}</Text>;
const flex = <Flex dir="row" align="center" gap="12">{items}</Flex>;
const nested = <Card start={<Icon a="one" b="two" />} role="group" />;
const typed = <Component<Item> value={value}>{label}</Component>;
const tuple = <Text className="a deliberately long class value that forces this JSX opening tag to wrap while the responsive value itself stays compact" variant={['small', 'small', 'small']} />;
const hero = <Hero data={{
    title: 'A short title',
    eyebrow: 'A short eyebrow',
  }}><Text variant="lead" color="white" maxW="52rem">{d.hero_eyebrow}</Text></Hero>;
  const long = <Section first="A deliberately long value that consumes a substantial portion of the available width making the total tag quite a bit longer than the configured width" second="Another long value that pushes this tag beyond the configured print width" />;`;
  const filepath = path.resolve(file);
  const options = {
    filepath,
    parser: 'typescript',
    printWidth: 140,
    tabWidth: 4,
    singleQuote: true,
    plugins: [fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url))],
  };
  const formatted = await prettier.format(input, options);
  assert.match(formatted, /const text = <Text variant="lead" color="white" maxW="52rem">\{d\.hero_eyebrow\}<\/Text>;/);
  assert.match(formatted, /const styled = <Text tone=\{\{ color: 'white' \}\}>\{data\.title\}<\/Text>;/);
  assert.match(formatted, /const flex = <Flex dir="row" align="center" gap="12">\{items\}<\/Flex>;/);
  assert.match(formatted, /const nested = <Card start=\{<Icon a="one" b="two" \/>\} role="group" \/>;/);
  assert.match(formatted, /const typed = <Component<Item> value=\{value\}>\{label\}<\/Component>;/);
  assert.match(formatted, /variant=\{\['small', 'small', 'small'\]\}/);
  assert.match(formatted, /<Text variant="lead" color="white" maxW="52rem">\{d\.hero_eyebrow\}<\/Text>/);
  assert.match(formatted, /eyebrow: 'A short eyebrow'/);
  assert.match(formatted, /\n    <Section\n        first=/);
  assert.match(formatted, /\n    \/>\n/);
  assert.deepEqual(check(formatted), []);
  assert.deepEqual(ts.createSourceFile('formatted.tsx', formatted, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX).parseDiagnostics, []);
  assert.equal(await prettier.format(formatted, options), formatted);
});

test('Prettier keeps deeply nested conditional JSX stable across passes', async () => {
  const source = `const view = (
    <Flex>
        <Grid>
            {contact && (
                <GridItem>
                    <Flex>
                        <Flex>
                            {contact.footerVisit && (
                                <Text variant={['p4', 'p4', 'p4']} color="var(--text-muted)">
                                    {contact.footerVisit}
                                </Text>
                            )}
                        </Flex>
                    </Flex>
                </GridItem>
            )}
        </Grid>
    </Flex>
);`;
  const options = {
    filepath: path.resolve(file),
    parser: 'typescript',
    printWidth: 140,
    tabWidth: 4,
    singleQuote: true,
    plugins: [fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url))],
  };
  const first = await prettier.format(source, options);
  const second = await prettier.format(first, options);
  assert.equal(second, first);
  assert.deepEqual(check(first), []);
});

test('conditional JSX near the line limit is stable on the first formatter pass', async () => {
  const source = `export function Card({ item }) {
    return (
        <Flex>
            {item.note && <Text variant={['small', 'small', 'small']} color="var(--gold-dark)">{item.note}</Text>}
        </Flex>
    );
}`;
  const options = {
    filepath: path.resolve(file), parser: 'typescript', printWidth: 100, tabWidth: 4,
    singleQuote: true, plugins: [fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url))],
  };
  const first = await prettier.format(source, options);
  assert.equal(await prettier.format(first, options), first);
  assert.deepEqual(jsxFormatRule.count(first, options.filepath, options), []);
});

test('first pass measures formatted indentation, member children and object props', async () => {
  const source = `export function Account({ orders, visibleMessage }) {
  return (
    <Flex>
      <Section>
        <Flex>
          <Flex>
            <Text collapse={{ open: !orders.length }}>{cms.text.account.emptyOrders}</Text>
            <Form>
              <Text as="h2" variant={['h3', 'h3', 'h3']}>{cms.text.account.contacts}</Text>
              <Text as="h2" variant={['h3', 'h3', 'h3']}>{cms.text.account.addresses}</Text>
            </Form>
          </Flex>
          <Text collapse={{ open: !!visibleMessage }} role="status">{visibleMessage}</Text>
        </Flex>
      </Section>
    </Flex>
  );
}`;
  const options = {
    filepath: path.resolve(file), parser: 'typescript', printWidth: 100, tabWidth: 4,
    singleQuote: true, plugins: [fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url))],
  };
  const first = await prettier.format(source, options);
  assert.equal(await prettier.format(first, options), first);
  assert.doesNotMatch(first, /cms\.text\.account\s*\n\s*\./);
  assert.match(first, /\{cms\.text\.account\.emptyOrders\}/);
  assert.match(first, /\{cms\.text\.account\.contacts\}/);
  assert.deepEqual(jsxFormatRule.count(first, options.filepath, options), []);
  assert.deepEqual(ts.createSourceFile('formatted.tsx', first, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX).parseDiagnostics, []);
});

test('optional member children agree with the JSX rule and stay compact', async () => {
  const source = `export function Support({ head, field }) {
    return (
        <Flex>
            <Text as="h3" variant={['dop', 'dop', 'dop']}>
                {head?.title}
            </Text>
            <Text as="p" variant={['small', 'small', 'small']}>
                {head?.[field]}
            </Text>
        </Flex>
    );
}`;
  const options = {
    filepath: path.resolve(file), parser: 'typescript', printWidth: 100, tabWidth: 4,
    singleQuote: true, plugins: [fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url))],
  };
  const first = await prettier.format(source, options);
  assert.match(first, /<Text as="h3" variant=\{\['dop', 'dop', 'dop'\]\}>\{head\?\.title\}<\/Text>/);
  assert.match(first, /<Text as="p" variant=\{\['small', 'small', 'small'\]\}>\{head\?\.\[field\]\}<\/Text>/);
  assert.equal(await prettier.format(first, options), first);
  assert.deepEqual(jsxFormatRule.count(first, options.filepath, options), []);
});

test('formatter remains available without imposing a project presentation gate', () => {
  const source = '<Card\n  a="1"\n  b="2"\n/>\n';
  assert.equal(jsxFormatRule.count(source, 'Example.tsx').length, 1);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsx-format-'));
  try {
    fs.writeFileSync(path.join(dir, 'Example.tsx'), source);
    const { counts } = countViolations([dir]);
    assert.equal(Object.hasOwn(counts, 'jsx-format'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('file overrides share width with Prettier without leaking cached options between extensions', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsx-format-overrides-'));
    const plugin = fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url));
    try {
        fs.writeFileSync(path.join(dir, '.prettierrc'), JSON.stringify({
            singleQuote: true,
            printWidth: 100,
            tabWidth: 4,
            plugins: [plugin],
            overrides: [
                { files: ['*.ts', '*.tsx'], options: { printWidth: 120 } },
                { files: '**/narrow/*.tsx', excludeFiles: '**/wide.tsx', options: { printWidth: 80 } },
            ],
        }));
        const input = 'const view = <Flex title="A wide value long enough to pass one hundred columns" align="center" gap="12" />;';
        const tsx = path.join(dir, 'nested', 'Example.tsx');
        const jsx = path.join(dir, 'nested', 'Example.jsx');
        const narrow = path.join(dir, 'narrow', 'Example.tsx');
        const excluded = path.join(dir, 'narrow', 'wide.tsx');
        assert.equal((await prettier.resolveConfig(path.join(dir, 'nested', 'Example.ts')))?.printWidth, 120);
        assert.equal((await prettier.resolveConfig(jsx))?.printWidth, 100);
        assert.equal(jsxFormatRule.fix(input, tsx), input);
        assert.notEqual(jsxFormatRule.fix(input, jsx), input);
        assert.notEqual(jsxFormatRule.fix(input, narrow), input);
        assert.equal(jsxFormatRule.fix(input, excluded), input);
        assert.equal(jsxFormatRule.fix(input, tsx, { tabWidth: 2 }), input);
        assert.notEqual(jsxFormatRule.fix(input, tsx, { printWidth: 80 }), input);
        for (const filepath of [tsx, jsx, narrow, excluded]) {
            const options = await prettier.resolveConfig(filepath);
            const formatted = await prettier.format(input, { ...options, filepath, parser: 'typescript' });
            assert.deepEqual(jsxFormatRule.count(formatted, filepath), []);
            assert.equal(await prettier.format(formatted, { ...options, filepath, parser: 'typescript' }), formatted);
        }
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

const responsiveOptions = {
    filepath: path.resolve(file),
    parser: 'typescript',
    printWidth: 120,
    tabWidth: 4,
    singleQuote: true,
    plugins: [fileURLToPath(new URL('../../../../tools/check/prettier-plugin.mjs', import.meta.url))],
};

test('responsive triples and nested padding tuples fit the final document at 120 columns', async () => {
    const input = `const preset = { p: [[4, 8], [4, 8], [4, 8]], gap: [4, 8, 12] };
const view = <Flex p={[[4, 8], [4, 8], [4, 8]]} gap={[4, 8, 12]}>{content}</Flex>;`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /const preset = \{\n\s+p: \[\[4, 8\], \[4, 8\], \[4, 8\]\],\n\s+gap: \[4, 8, 12\],\n\};/);
    assert.match(formatted, /const view = <Flex p=\{\[\[4, 8\], \[4, 8\], \[4, 8\]\]\} gap=\{\[4, 8, 12\]\}>\{content\}<\/Flex>;/);
    assert.deepEqual(jsxFormatRule.count(formatted, file, responsiveOptions), []);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('long responsive triples wrap, retain commas and remain stable', async () => {
    const input = `const preset = { p: [['a deliberately long responsive value', 'another long responsive value'], ['a deliberately long responsive value', 'another long responsive value'], ['a deliberately long responsive value', 'another long responsive value']] };`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /p: \[\n/);
    assert.match(formatted, /\['a deliberately long responsive value', 'another long responsive value'\],/);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
    const noComma = await prettier.format(input, { ...responsiveOptions, trailingComma: 'none' });
    assert.doesNotMatch(noComma, /,\n\s*\]/);
    assert.equal(await prettier.format(noComma, { ...responsiveOptions, trailingComma: 'none' }), noComma);
});

test('state maps and each state put properties on separate lines regardless of source layout', async () => {
    const input = `const preset = { states: { hover: { opacity: 0.8, scale: 1.02 }, active: { opacity: 0.7, scale: 0.98 }, disabled: { opacity: 0.4, scale: 1 } } };
const view = <Flex states={{ hover: { opacity: 0.8, scale: 1.02 } }} />;`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /states: \{\n\s+hover: \{\n\s+opacity: 0\.8,\n\s+scale: 1\.02,/);
    assert.match(formatted, /active: \{\n\s+opacity: 0\.7,\n\s+scale: 0\.98,/);
    assert.match(formatted, /disabled: \{\n\s+opacity: 0\.4,\n\s+scale: 1,/);
    assert.match(formatted, /states=\{\{\n\s+hover: \{\n/);
    assert.deepEqual(jsxFormatRule.count(formatted, file, responsiveOptions), []);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('responsive printing preserves comments and leaves expressions to the native printer', async () => {
    const input = `const preset = { p: [[4, 8], /* tablet padding */ [4, 8], [4, 8]] };
const logic = [() => { work(); return result; }, ready ? first : second, getValue()];`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /\/\* tablet padding \*\//);
    assert.match(formatted, /work\(\);\n\s+return result;/);
    assert.match(formatted, /ready \? first : second/);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('named authoring objects include TS wrappers, fields, assignments and nested slots', async () => {
    const input = `const tones = { normal: { p: [[4, 8], [4, 8], [4, 8]], states: { warning: { opacity: 0.5, cursor: 'help' } } } } as const satisfies Record<string, unknown>;
const config: Config = ({ slots: [{ button: { color: 'red', size: 4 } }], empty: {} } satisfies Config)!;
class Theme { config = { normal: { color: 'red', size: 4 } }; }
theme.config = { normal: { color: 'blue', size: 8 } };`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /const tones = \{\n\s+normal: \{\n\s+p: \[\[4, 8\], \[4, 8\], \[4, 8\]\],/);
    assert.match(formatted, /warning: \{\n\s+opacity: 0\.5,\n\s+cursor: 'help',/);
    assert.match(formatted, /button: \{\n\s+color: 'red',\n\s+size: 4,/);
    assert.match(formatted, /empty: \{\}/);
    assert.match(formatted, /config = \{\n\s+normal: \{\n\s+color: 'red',/);
    assert.match(formatted, /theme\.config = \{\n\s+normal: \{\n\s+color: 'blue',/);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('native comments, spreads and comma policy survive multiline config printing', async () => {
    const input = `const presets = { /* config comment */ ...base, // preserve spread
normal: { /* state comment */ color: 'red', /* property comment */ p: [[4, 8], /* tablet */ [4, 8], [4, 8]] }, // normal comment
empty: { /* dangling comment */ } };`;
    const formatted = await prettier.format(input, responsiveOptions);
    for (const comment of ['config comment', 'preserve spread', 'state comment', 'property comment', 'tablet', 'normal comment', 'dangling comment']) {
        assert.equal(formatted.split(comment).length - 1, 1);
    }
    assert.match(formatted, /\.\.\.base,/);
    assert.match(formatted, /normal: \{\n/);
    assert.match(formatted, /color: 'red',/);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
    const withoutCommas = await prettier.format(input, { ...responsiveOptions, trailingComma: 'none' });
    assert.doesNotMatch(withoutCommas, /,\n\s*\}/);
    assert.equal(await prettier.format(withoutCommas, { ...responsiveOptions, trailingComma: 'none' }), withoutCommas);
});

test('JSX configuration descendants expand without changing ordinary data, callbacks or compact children', async () => {
    const input = `const view = <Flex ui={{ form: { scope: 'editor', ready: true } }} preset={{ states: { custom: { opacity: 0.5, cursor: 'help' } } }} collapse={{ open: true, fade: false }}>{label}</Flex>;
const data = <Other data={{ x: 1, y: 2 }}>{title}</Other>;
const config = { render: () => ({ x: 1, y: 2 }), make() { return { x: 3, y: 4 }; }, value: build({ x: 5, y: 6 }) };`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /ui=\{\{\n\s+form: \{\n\s+scope: 'editor',\n\s+ready: true,/);
    assert.match(formatted, /custom: \{\n\s+opacity: 0\.5,\n\s+cursor: 'help',/);
    assert.match(formatted, /collapse=\{\{\n\s+open: true,\n\s+fade: false,/);
    assert.match(formatted, /<Other data=\{\{ x: 1, y: 2 \}\}>\{title\}<\/Other>/);
    assert.match(formatted, /render: \(\) => \(\{ x: 1, y: 2 \}\)/);
    assert.match(formatted, /return \{ x: 3, y: 4 \};/);
    assert.match(formatted, /build\(\{ x: 5, y: 6 \}\)/);
    assert.deepEqual(jsxFormatRule.count(formatted, file, responsiveOptions), []);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('tuple width uses the actual document indentation at 119, 120 and 121 columns', async () => {
    const padding = 'p'.repeat(27);
    const input = `const config = { value: [['${padding}', 8], ['${padding}', 8], ['${padding}', 8]] };`;
    for (const printWidth of [119, 120, 121]) {
        const options = { ...responsiveOptions, printWidth };
        const formatted = await prettier.format(input, options);
        const valueLine = formatted.split('\n').find((text) => text.trimStart().startsWith('value:'));
        assert.ok(valueLine);
        // 4-space indent + "value: " + nested triple + comma occupies 120 columns.
        if (printWidth < 120) assert.equal(valueLine.trim(), 'value: [');
        else assert.match(valueLine, /value: \[\[/);
        assert.equal(await prettier.format(formatted, options), formatted);
    }
});

test('boolean guards break clauses while native operands, mixed precedence and comments survive', async () => {
    const input = `function run(a, b, c) {
if (a && /* middle clause */ (b || c)) return check(a, b);
while (a && b) break;
do { a = false; } while (a || b);
for (; a && b; ) break;
return a && b ? 'yes' : 'no';
}
const disabled: boolean = pending || locked;
const ready = count > 0 && !failed && Boolean(owner);`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /if \(\n\s+a &&/);
    assert.match(formatted, /b \|\|\n\s+c/);
    assert.match(formatted, /while \(\n\s+a &&\n\s+b\n/);
    assert.match(formatted, /a \|\|\n\s+b/);
    assert.match(formatted, /for \(\n\s*;\n\s+a &&\n\s+b/);
    assert.match(formatted, /pending \|\|\n\s+locked/);
    assert.match(formatted, /count > 0 &&\n\s+!failed &&\n\s+Boolean\(owner\)/);
    assert.match(formatted, /return check\(a, b\);/);
    assert.equal(formatted.split('middle clause').length - 1, 1);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('boolean layout preserves short circuit evaluation and native comment ownership', async () => {
    const input = `function scenario(a, b, c) {
const trace = [];
const read = value => { trace.push(value); return value; };
if (read(a) && // guard line
(read(b) || /* fallback */ read(c))) trace.push('chosen');
return trace;
}`;
    const formatted = await prettier.format(input, responsiveOptions);
    const evaluate = (source: string) => new Function(`${source}; return scenario;`)() as (...args: boolean[]) => unknown[];
    const before = evaluate(input);
    const after = evaluate(formatted);
    for (const flags of [[false, false, true], [true, true, false], [true, false, true], [true, false, false]]) {
        assert.deepEqual(after(...flags), before(...flags));
    }
    assert.equal(formatted.split('fallback').length - 1, 1);
    assert.equal(formatted.split('guard line').length - 1, 1);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('guard operand documents preserve compact calls and literal JSX text', async () => {
    const input = `function verify(ready) {
if (check({ x: 1, y: 2 }, [1, 2, 3]) && ready) return true;
if (ready && <span>&&</span>) return false;
}`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.match(formatted, /check\(\{ x: 1, y: 2 \}, \[1, 2, 3\]\) &&\n\s+ready/);
    assert.match(formatted, /ready &&\n\s+<span>&&<\/span>/);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});

test('fallback values, state tokens and JSX short circuit are not classified as boolean guards', async () => {
    const input = `const fallback = value ?? defaultValue;
const state = disabled && 'disabled';
const label = ready && <Text>{title}</Text>;
const result = getValue(a && b);`;
    const formatted = await prettier.format(input, responsiveOptions);
    assert.equal(formatted, `${input}\n`);
    assert.equal(await prettier.format(formatted, responsiveOptions), formatted);
});
