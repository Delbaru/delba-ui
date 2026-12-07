import assert from 'node:assert/strict';
import test from 'node:test';
import { Linter } from 'eslint';
import { namespacedHooksRule } from '../../../../tools/check/eslint/namespaced-hooks.mjs';

const linter = new Linter();
const inspect = code => linter.verify(code, [{
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    plugins: { frontend: { rules: { hooks: namespacedHooksRule } } },
    rules: { 'frontend/hooks': 'error' },
}]);

test('canonical Frontend hooks recognize direct, aliased, namespace and resource bindings', () => {
    const bindings = [
        ["import { frontend } from '@delba/frontend';", 'frontend.form.use({})'],
        ["import { frontend as kit } from '@delba/frontend';", 'kit.form.use({})'],
        ["import * as kit from '@delba/frontend';", 'kit.frontend.form.use({})'],
        ["import * as kit from '@delba/frontend'; const { frontend: api } = kit;", 'api.form.use({})'],
        ["import { frontend } from '@delba/frontend'; const resource = frontend.navigation('main');", 'resource.use()'],
        ["import { frontend } from '@delba/frontend'; const { use: read } = frontend.form;", 'read({})'],
    ];
    for (const [prefix, call] of bindings) {
        assert.deepEqual(inspect(`${prefix} function Editor() { return ${call}; }`), []);
        const found = inspect(`${prefix} function Editor() { if (flag) return ${call}; return null; }`);
        assert.deepEqual(found.map(item => item.messageId), ['conditional']);
    }
});

test('Frontend hook context, early returns, loops and dynamic paths remain guarded', () => {
    const prefix = "import { frontend } from '@delba/frontend';";
    for (const [code, messageId] of [
        ['frontend.form.use({});', 'context'],
        ['function Editor() { if (flag) return null; return frontend.form.use({}); }', 'earlyReturn'],
        ['function Editor() { for (const item of items) frontend.form.use({}); }', 'conditional'],
        ['function Editor() { return frontend.form?.use({}); }', 'conditional'],
        ['function Editor() { return frontend[key].use({}); }', 'computed'],
    ]) {
        assert.deepEqual(inspect(prefix + code).map(item => item.messageId), [messageId]);
    }
});

test('binding identity excludes unrelated objects, shadowed names and obsolete exports', () => {
    for (const code of [
        "import { frontend } from 'unrelated'; function Editor() { if (flag) return frontend.form.use({}); }",
        "import { frontend } from '@delba/frontend'; function Editor(frontend) { if (flag) return frontend.form.use({}); }",
        "import { ui } from '@delba/frontend'; function Editor() { if (flag) return ui.form.use({}); }",
        "import * as kit from '@delba/frontend'; function Editor() { if (flag) return kit.ui.form.use({}); }",
    ]) assert.deepEqual(inspect(code), []);
});
