// Runtime geometry adapted from Socrat's ClipShape.
export type ClipShapePoint = Readonly<{ x: number; y: number }>;

type Direction = 'h' | 'v' | 'd';
type Size = { width: number; height: number };
type Axis = 'h' | 'v';
type MoveObject = { dir: Direction; by: number; r?: number; flex?: boolean; dx?: number; dy?: number };

export type ClipShapeMove =
    | readonly [dir: Axis, by: number, radius?: number]
    | Readonly<MoveObject>
    | Readonly<{ h: number | readonly [number, number]; flex?: boolean }>
    | Readonly<{ v: number | readonly [number, number]; flex?: boolean }>
    | Readonly<{ d: readonly [number, number] | readonly [number, number, number] }>;

function isTuple(move: ClipShapeMove): move is readonly [Axis, number, number?] {
    return Array.isArray(move);
}

function toMove(move: ClipShapeMove): MoveObject {
    if (isTuple(move)) return { dir: move[0], by: move[1], r: move[2] };
    if ('dir' in move) return move;
    if ('d' in move) {
        const [dx, dy, r] = move.d;
        return { dir: 'd', by: 0, dx, dy, r };
    }

    const dir = 'h' in move ? 'h' : 'v';
    const value = 'h' in move ? move.h : move.v;
    const [by, r] = typeof value === 'number' ? [value, undefined] : value;
    return { dir, by, r, flex: move.flex };
}

/** Approximate an arc by fixed chords. Angles increase toward the bottom of the screen. */
export function clipArc(radius: number, fromDegrees: number, toDegrees: number, steps = 4): ClipShapeMove[] {
    const radians = Math.PI / 180;
    const start = fromDegrees * radians;
    const step = (toDegrees - fromDegrees) * radians / steps;
    return Array.from({ length: steps }, (_, index) => {
        const from = start + step * index;
        const to = from + step;
        return { d: [radius * (Math.cos(to) - Math.cos(from)), radius * (Math.sin(to) - Math.sin(from))] };
    });
}

function vertices(start: ClipShapePoint, moves: readonly MoveObject[], radius: number) {
    const first = { ...start, radius };
    const points = [first];
    let previous = first;
    for (const move of moves) {
        const [dx, dy] = move.dir === 'd'
            ? [move.dx ?? 0, move.dy ?? 0]
            : move.dir === 'h' ? [move.by, 0] : [0, move.by];
        const x = previous.x + dx;
        const y = previous.y + dy;
        if (x === previous.x && y === previous.y) {
            previous.radius = move.r ?? previous.radius;
        } else {
            previous = { x, y, radius: move.r ?? radius };
            points.push(previous);
        }
    }

    if (points.length > 2 && Math.hypot(previous.x - start.x, previous.y - start.y) < 1e-8) {
        first.radius = previous.radius;
        points.pop();
    }
    return points;
}

function bounds(points: readonly ClipShapePoint[]) {
    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function toward(from: ClipShapePoint, to: ClipShapePoint, radius: number) {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: from.x + (to.x - from.x) * radius / length, y: from.y + (to.y - from.y) * radius / length };
}

/** Stretch paired flex segments to the box while keeping fixed steps and radius lengths. */
export function clipShapePath(
    start: ClipShapePoint,
    moves: readonly ClipShapeMove[],
    radius: number,
    size: Size,
    scale: number,
): string {
    const scaled = moves.map(toMove).map(move => ({
        ...move,
        by: move.by * scale,
        dx: (move.dx ?? 0) * scale,
        dy: (move.dy ?? 0) * scale,
        r: (move.r ?? radius) * scale,
    }));
    const origin = { x: start.x * scale, y: start.y * scale };
    const reference = bounds(vertices(origin, scaled, radius * scale));
    const stretched = scaled.map(move => {
        if (!move.flex || move.dir === 'd' || !move.by) return move;
        const sign = Math.sign(move.by);
        const count = scaled.filter(peer => peer.dir === move.dir && peer.flex && Math.sign(peer.by) === sign).length;
        const difference = move.dir === 'h' ? size.width - reference.width : size.height - reference.height;
        return { ...move, by: sign * Math.max(0, Math.abs(move.by) + difference / count) };
    });
    const points = vertices(origin, stretched, radius * scale);
    const count = points.length;
    if (count < 3) return '';

    const lengths = points.map((point, index) => {
        const next = points[(index + 1) % count] ?? point;
        return Math.hypot(next.x - point.x, next.y - point.y);
    });
    const radii = lengths.map((length, index) => Math.max(0, Math.min(points[index]?.radius ?? 0, length, lengths[(index + count - 1) % count] ?? 0)));
    for (const [index, length] of lengths.entries()) {
        const next = (index + 1) % count;
        const currentRadius = radii[index] ?? 0;
        const nextRadius = radii[next] ?? 0;
        const total = currentRadius + nextRadius;
        if (total > length) {
            const ratio = length / total;
            radii[index] = currentRadius * ratio;
            radii[next] = nextRadius * ratio;
        }
    }

    const offset = bounds(points);
    const coordinates = (point: ClipShapePoint) => `${point.x - offset.x} ${point.y - offset.y}`;
    const curves = points.map((point, index) => ({
        enter: toward(point, points[(index + count - 1) % count] ?? point, radii[index] ?? 0),
        exit: toward(point, points[(index + 1) % count] ?? point, radii[index] ?? 0),
        point,
    }));
    const [first, ...rest] = curves;
    if (!first) return '';
    const segments = [...rest, first].map(({ enter, exit, point }) =>
        `L ${coordinates(enter)} Q ${coordinates(point)} ${coordinates(exit)}`);
    return `M ${coordinates(first.exit)} ${segments.join(' ')} Z`;
}
