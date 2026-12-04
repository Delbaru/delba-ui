import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { countViolations } from '../../../../tools/check-rules.mjs';
import { jsxFormatRule } from '../../../../tools/check/rules/jsx-format.mjs';

const file = 'src/components/Example.tsx';
const fixtureOptions = { printWidth: 140, tabWidth: 4 };
const format = (text: string) => jsxFormatRule.fix(text, file, fixtureOptions);
const check = (text: string) => jsxFormatRule.count(text, file, fixtureOptions);

test('multiple props stay on separate lines while short expression children stay compact', () => {
  const input = `const text = (
    <Text
        font="lead"
        color={d.hero_color}
        max_w="52rem"
    >
        {d.hero_eyebrow}
    </Text>
);
const flex = <Flex dir="row" align="center" gap="12">{items}</Flex>;
const threeProps = <Flex dir="row" align="center" gap="12" justify="between">{items}</Flex>;`;
  const expected = `const text = (
    <Text
        font="lead"
        color={d.hero_color}
        max_w="52rem"
    >{d.hero_eyebrow}</Text>
);
const flex = <Flex
    dir="row"
    align="center"
    gap="12"
>{items}</Flex>;
const threeProps = <Flex
    dir="row"
    align="center"
    gap="12"
    justify="between"
>{items}</Flex>;`;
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

test('source rule uses explicit width and never reads formatter configuration', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsx-source-rule-'));
  try {
    const filepath = path.join(dir, 'Example.tsx');
    const input = '<Item title="A single short prop" />';
    const before = jsxFormatRule.fix(input, filepath);
    fs.writeFileSync(path.join(dir, '.prettierrc'), JSON.stringify({ printWidth: 1, tabWidth: 2 }));
    assert.equal(jsxFormatRule.fix(input, filepath), before);
    assert.equal(before, input);
    assert.equal(jsxFormatRule.fix(input, filepath, { printWidth: 10 }), '<Item\n    title="A single short prop"\n/>');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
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
const view = <Card id="https://example.test/a"><Text>keep this text</Text></Card>;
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
  const expected = '<Item\r\n    a="1"\r\n    b="2"\r\n/>\r\n<Text>{label}</Text>\r\n<Text> leading </Text>\r\n';
  assert.equal(format(input), expected);
  assert.equal(format(expected), expected);
});

test('typecheck fixtures keep JSX diagnostics on the line covered by ts-expect-error', () => {
  const fixture = '// @ts-expect-error Invalid option.\nconst invalid = <Select options={options} value={countries} />;';
  assert.deepEqual(jsxFormatRule.count(fixture, 'Select.typecheck.tsx'), []);
  assert.equal(jsxFormatRule.fix(fixture, 'Select.typecheck.tsx'), fixture);
});

test('single props and meaningful declaration indentation survive source fixes', () => {
  const input = `const resource = frontend.navigation('main');
    const state = resource.use();
        const selected = state.value;
const view = <Text preset="lead">{selected}</Text>;`;
  assert.equal(format(input), input);
  assert.deepEqual(check(input), []);
});

test('JSX prop fixes preserve the semantic indentation of the owning declaration', () => {
  const input = `const resource = frontend.navigation('main');
    const state = resource.use();
        const view = <Text preset="lead" color="white">{state.value}</Text>;`;
  const expected = `const resource = frontend.navigation('main');
    const state = resource.use();
        const view = <Text
            preset="lead"
            color="white"
        >{state.value}</Text>;`;
  assert.equal(format(input), expected);
  assert.deepEqual(check(expected), []);
});

test('multiline values and native attributes retain their authored contents', () => {
  const input = `<Card data={{
        title: 'A title',
            detail: 'Semantic indentation',
    }} onClick={click} style={{ maxWidth: 20 }} aria-label="Card" />`;
  const fixed = format(input);
  assert.match(fixed, /data=\{\{\n        title: 'A title',\n            detail: 'Semantic indentation',\n    \}\}/);
  assert.match(fixed, /\n    onClick=\{click\}\n    style=\{\{ maxWidth: 20 \}\}\n    aria-label="Card"/);
  assert.deepEqual(check(fixed), []);
  assert.equal(format(fixed), fixed);
});

test('source checker remains independent of the project semantic-rule inventory', () => {
  const source = '<Card a="1" b="2" />';
  assert.equal(check(source).length, 1);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsx-source-inventory-'));
  try {
    fs.writeFileSync(path.join(dir, 'Example.tsx'), source);
    const { counts } = countViolations([dir]);
    assert.equal(Object.hasOwn(counts, 'jsx-format'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
