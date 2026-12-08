import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveResponsive } from '../../../../src/core/base/responsive';
import { utilityClasses } from '../../../../src/core/utilities/classes';
import { entryKey, hashKey } from '../../../../src/core/utilities/keys';
import { resolveUtility, type Utility } from '../../../../src/core/utilities/registry';
import { domainRules, exactRules, looseRules, renderRules } from '../../../../src/core/utilities/rules';
import { presetTierSlots } from '../../../../src/core/Preset/PresetPlan';

const u = (name: string): Utility => {
  const utility = resolveUtility(name);
  assert.ok(utility, `нет утилиты ${name}`);
  return utility;
};

test('numeric and CSS zero lengths share one class and declaration', () => {
  for (const name of ['w', 'h', 'p', 'gap']) {
    const utility = u(name);
    assert.deepEqual(utilityClasses(utility, [0, 0, 0]), utilityClasses(utility, ['0', '0', '0']));
    const numeric = looseRules(utility, 0);
    const literal = looseRules(utility, '0');
    assert.deepEqual(numeric.map(rule => rule.declaration), literal.map(rule => rule.declaration));
    assert.doesNotThrow(() => renderRules([...numeric, ...literal]));
  }
});

test('letter spacing accepts font-relative lengths and preserves numeric rpx values', () => {
  assert.equal(exactRules(u('letter_spacing'), ['-0.03em', '-0.03em', '-0.03em'])[0]?.declaration, 'letter-spacing: -0.03em');
  assert.equal(exactRules(u('letter_spacing'), [2, 2, 2])[0]?.declaration, 'letter-spacing: calc(var(--rpx) * 2)');
  assert.equal(u('letter_spacing').declare('invalid'), null);
});

test('native reverse flex directions have matching runtime classes and generated declarations', () => {
  for (const direction of ['row_reverse', 'column_reverse']) {
    const [name] = utilityClasses(u('dir'), [direction, direction, direction]);
    assert.equal(name, `dir_${entryKey(direction)}`);
    assert.ok(domainRules().some(rule => rule.className === name && rule.declaration === `flex-direction: ${direction.replaceAll('_', '-')}`));
  }
});

test('одинаковое значение на всех брейкпоинтах — один базовый класс', () => {
  assert.deepEqual(utilityClasses(u('gap'), [8, 8, 8]), ['gap_8']);
  assert.throws(() => utilityClasses(u('gap'), [8] as never), /desktop/);
  assert.deepEqual(utilityClasses(u('gap'), 8), ['gap_8']);
});

test('одинаковые mobile и tablet — один класс «ниже 1024»', () => {
  assert.deepEqual(utilityClasses(u('p'), [8, 0, 0]), ['p_8', 'n_p_0']);
  assert.deepEqual(utilityClasses(u('w'), [1328, '100%', '100%']), ['w_1328', 'n_w_100%']);
});

test('разные брейкпоинты — база desktop и точечные переопределения', () => {
  assert.deepEqual(utilityClasses(u('columns'), [4, 1, 2]), ['columns_4', 'm_columns_1', 't_columns_2']);
  assert.throws(() => utilityClasses(u('gap'), [24, 12] as never), /desktop/);
  assert.deepEqual(utilityClasses(u('gap'), [24, 24, 12]), ['gap_24', 't_gap_12']);
});

test('null — пропуск брейкпоинта: базы нет, только свои классы', () => {
  assert.deepEqual(utilityClasses(u('r'), [40, null, null]), ['d_r_40']);
  assert.deepEqual(utilityClasses(u('p'), [null, 16, 16]), ['n_p_16']);
  assert.deepEqual(utilityClasses(u('p'), [8, null, 0]), ['d_p_8', 't_p_0']);
});

test('шорткат сторон задаётся внутри явной responsive-тройки', () => {
  assert.throws(() => utilityClasses(u('p'), [16, 40, 16, 40] as never), /desktop/);
  assert.deepEqual(utilityClasses(u('p'), [[16, 40], 24, [8, 24]]), ['p_16_40_16_40', 'm_p_24', 't_p_8_24_8_24']);
  assert.deepEqual(utilityClasses(u('p'), [[8, 8, 8, 8], [8, 8, 8, 8], [8, 8, 8, 8]]), ['p_8']);
});

test('ключи: число, CSS как есть, токен по имени, остальное хешем', () => {
  assert.equal(entryKey(-8), '-8');
  assert.equal(entryKey('fit-content'), 'fit-content');
  assert.equal(entryKey('var(--primary)'), '--primary');
  assert.equal(entryKey('16 / 9'), '16/9');
  assert.equal(entryKey('calc(100% - var(--s-80))'), hashKey('calc(100% - var(--s-80))'));
  assert.notEqual(hashKey('calc(var(--header-height) - var(--s-container))'), hashKey('calc(var(--header-height) - var(--s-container) - 1px)'));
});

test('null — пропуск у любой утилиты: grow, отрицательный отступ и строка размера не исключение', () => {
  assert.deepEqual(utilityClasses(u('grow'), [1, null, null]), ['d_grow_1']);
  assert.deepEqual(utilityClasses(u('grow'), [1, 1, 1]), ['grow_1']);
  assert.deepEqual(utilityClasses(u('mt'), [-8, null, null]), ['d_mt_-8']);
  assert.deepEqual(utilityClasses(u('w'), ['12rem', null, null]), ['d_w_12rem']);
});

test('строка, не похожая на значение CSS, класса не даёт — таблица стилей не ломается', () => {
  assert.deepEqual(utilityClasses(u('w'), '/icons/ui/check.svg'), []);
  assert.deepEqual(utilityClasses(u('color'), 'Заголовок'), []);
  assert.deepEqual(utilityClasses(u('bg'), 'red; } body { color: red'), []);
  assert.deepEqual(utilityClasses(u('w'), 'min(100%, 400px)'), [`w_${hashKey('min(100%,400px)')}`]);
  assert.deepEqual(utilityClasses(u('h'), '12rem'), ['h_12rem']);
});

test('слово, которое свойство не принимает, класса не даёт — база desktop не протекает на телефон', () => {
  const max_h = utilityClasses(u('max_h'), ['calc(var(--rpx) * 464)', 'auto', 'auto']);
  assert.equal(max_h.length, 1);
  assert.ok(max_h[0]?.startsWith('d_max_h_'), 'max-height: auto невалиден — остаётся только desktop');
  assert.deepEqual(utilityClasses(u('p'), [16, 'auto', 'auto']), ['d_p_16']);
  assert.deepEqual(utilityClasses(u('m'), [16, 'auto', 'auto']), ['m_16', 'n_m_auto']);
  assert.deepEqual(utilityClasses(u('max_w'), 'none'), ['max_w_none']);
  assert.deepEqual(utilityClasses(u('w'), 'none'), []);
});

test('пробелы у скобок и запятых ключ не меняют', () => {
  assert.equal(entryKey('rgba(43, 47, 51, 0.8)'), entryKey('rgba(43,47,51,0.8)'));
  assert.notEqual(entryKey('calc(100% - 8px)'), entryKey('calc(100%-8px)'));
});

test('значение не своего типа класса не даёт', () => {
  assert.deepEqual(utilityClasses(u('columns'), 'wide' as unknown as number), []);
  assert.deepEqual(utilityClasses(u('dir'), 'diagonal'), []);
  assert.throws(() => utilityClasses(u('w'), [16, 40] as never), /desktop/);
});

test('короткие канонические имена зарегистрированы, прежние aliases и native attrs — нет', () => {
  assert.equal(resolveUtility('ratio')?.name, 'ratio');
  assert.equal(resolveUtility('borderTLR'), undefined);
  assert.equal(resolveUtility('width'), undefined);
  assert.equal(resolveUtility('variant'), undefined);
});

test('генератор печатает ровно те классы, что выдаёт рантайм', () => {
  const rules = exactRules(u('p'), [8, 0, 0]);
  assert.deepEqual(rules.map((rule) => rule.className), utilityClasses(u('p'), [8, 0, 0]));
  assert.deepEqual(rules.map((rule) => rule.declaration), ['padding: calc(var(--rpx) * 8)', 'padding: calc(var(--rpx) * 0)']);
});

test('таблица: полное свойство после шортката, брейкпоинт после базы', () => {
  const css = renderRules([...looseRules(u('pt'), 4), ...looseRules(u('p'), 8)]);
  assert.ok(css.indexOf('.p_8 ') < css.indexOf('.pt_4 '));
  assert.ok(css.lastIndexOf('.t_p_8 ') < css.indexOf('.pt_4 '));
  assert.match(renderRules(exactRules(u('w'), '100%')), /\.w_100\\% \{ width: 100%; \}/);
});

test('explicit responsive triples preserve utility classes and CSS declarations', () => {
  const sides: [number, number, number, number] = [4, 8, 12, 16];
  const padding = u('p');
  const shorthand = [sides, sides, sides] as const;
  assert.deepEqual(utilityClasses(padding, shorthand), ['p_4_8_12_16']);
  assert.deepEqual(exactRules(padding, shorthand).map(rule => rule.className), ['p_4_8_12_16']);
  assert.throws(() => utilityClasses(padding, sides as never), /desktop/);
  assert.throws(() => exactRules(padding, sides as never), /desktop/);

  const inputs: Array<readonly [number | null, number | null, number | null]> = [[0, 0, 0], [24, 12, 24], [8, null, 0]];
  for (const input of inputs) {
    assert.deepEqual(utilityClasses(padding, input), utilityClasses(padding, resolveResponsive(input)));
  }
});

test('layout props have one registered spelling and preserve canonical preset projection', () => {
    for (const old of ['alignItems', 'justifyContent', 'aspectRatio', 'borderTLR', 'fontSize', 'rowGap'])
        assert.equal(resolveUtility(old), undefined);
    const align = ['start', null, 'flex_end'] as const;
    assert.deepEqual(presetTierSlots('base', { align, justify: 'space_between' }), [
        { band: 'd', tier: 'base', property: 'align-items', value: 'start' },
        { band: 't', tier: 'base', property: 'align-items', value: 'flex-end' },
        { band: 'a', tier: 'base', property: 'justify-content', value: 'space-between' },
    ]);
});

test('layout enum dictionaries reject inherited Object names', () => {
    for (const name of ['align', 'justify', 'align_self', 'dir', 'wrap', 'display', 'justify_items', 'align_content', 'auto_flow', 'font']) {
        for (const invalid of ['constructor', 'toString', '__proto__']) {
            assert.equal(u(name).declare(invalid), null);
            assert.deepEqual(utilityClasses(u(name), invalid), []);
        }
    }
});

test('ordinary preset styles keep their canonical CSS destinations', () => {
    assert.deepEqual(presetTierSlots('base', {
        opacity: 0.4,
        overflow_x: 'hidden',
        z_index: 2,
    }), [
        { band: 'a', tier: 'base', property: 'opacity', value: '0.4' },
        { band: 'a', tier: 'base', property: 'overflow-x', value: 'hidden' },
        { band: 'a', tier: 'base', property: 'z-index', value: '2' },
    ]);
});


test('snake case enum values project to native CSS and reject old duplicate spellings', () => {
    for (const [name, canonical, native, old] of [
        ['dir', 'row_reverse', 'flex-direction: row-reverse', 'row-reverse'],
        ['display', 'inline_flex', 'display: inline-flex', 'inline-flex'],
        ['white_space', 'pre_wrap', 'white-space: pre-wrap', 'pre-wrap'],
        ['text_transform', 'full_width', 'text-transform: full-width', 'full-width'],
        ['overflow_wrap', 'break_word', 'overflow-wrap: break-word', 'break-word'],
    ]) {
        assert.equal(u(name!).declare(canonical!), native);
        assert.equal(u(name!).declare(old!), null);
        assert.deepEqual(presetTierSlots('base', { [name!]: canonical }), [
            { band: 'a', tier: 'base', property: native!.split(': ')[0], value: native!.split(': ')[1] },
        ]);
    }
});

test('outline offsets use signed RPX lengths and reject unsupported length shapes', () => {
    assert.equal(u('outline_offset').declare(-4), 'outline-offset: calc(var(--rpx) * -4)');
    assert.equal(u('outline_offset').declare('var(--s-container)'), 'outline-offset: var(--s-container)');
    for (const invalid of ['auto', Number.NaN, Number.POSITIVE_INFINITY, [2, 4]] as const)
        assert.equal(u('outline_offset').declare(invalid), null);
    assert.deepEqual(presetTierSlots('base', { outline_offset: [-4, null, 2] }), [
        { band: 'd', tier: 'base', property: 'outline-offset', value: 'calc(var(--rpx) * -4)' },
        { band: 't', tier: 'base', property: 'outline-offset', value: 'calc(var(--rpx) * 2)' },
    ]);
});
