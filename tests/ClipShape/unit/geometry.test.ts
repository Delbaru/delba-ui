import assert from 'node:assert/strict';
import test from 'node:test';
import { clipArc, clipShapePath, type ClipShapeMove } from '../../../src/components/ClipShape/geometry';

const stepped: readonly ClipShapeMove[] = [
    { h: 160, flex: true },
    { v: 20 },
    { h: 40 },
    { v: 80, flex: true },
    { h: -200, flex: true },
    { v: -100, flex: true },
];

test('the contour grows with its box while the notch keeps its width and depth', () => {
    for (const [width, height] of [[200, 100], [360, 240]] as const) {
        const path = clipShapePath({ x: 0, y: 0 }, stepped, 0, { width, height }, 1);
        assert.match(path, new RegExp(`L ${width - 40} 0 Q ${width - 40} 0`));
        assert.match(path, new RegExp(`L ${width} 20 Q ${width} 20`));
        assert.match(path, new RegExp(`L ${width} ${height} Q ${width} ${height}`));
        assert.ok(path.endsWith(' Z'));
    }
});

test('RPX scales the fixed notch and corner radius', () => {
    const path = clipShapePath({ x: 0, y: 0 }, stepped, 4, { width: 400, height: 200 }, 2);
    assert.match(path, /^M 8 0 /);
    assert.match(path, /Q 320 0 320 8 /);
    assert.match(path, /Q 400 40 400 48 /);
});

test('arc chords retain the radius and end at the requested angle', () => {
    let x = 40;
    let y = 0;
    for (const move of clipArc(40, 0, 90)) {
        assert.ok('d' in move);
        x += move.d[0];
        y += move.d[1];
        assert.ok(Math.abs(Math.hypot(x, y) - 40) < 1e-8);
    }
    assert.ok(Math.abs(x) < 1e-8);
    assert.ok(Math.abs(y - 40) < 1e-8);
});
