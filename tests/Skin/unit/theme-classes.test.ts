import assert from 'node:assert/strict';
import test from 'node:test';
import { fillClass, borderClass, textClass } from '../../../src/core/theme-classes';
import { renderSkinAxes } from '../../../tools/skin-axes';

test('theme selectors and the CSS projection use the same normalized role names', () => {
    const role = 'project-accent';
    const { classes } = renderSkinAxes({
        fills: { [role]: 'var(--accent)' },
        lines: { [role]: [2, 'var(--line)'] },
        texts: { [role]: 'var(--text)' },
    });
    assert.ok(classes.includes(`.${fillClass(role)} { background: var(--accent); }`));
    assert.ok(classes.includes(`.${borderClass(role)} { border: calc(2 * var(--rpx)) solid var(--line); }`));
    assert.ok(classes.includes(`.${textClass(role)} { color: var(--text); }`));
    assert.doesNotMatch(classes, /defineSkin|skin-project/);
});
