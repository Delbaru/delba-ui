import type { box as BoxContract } from '../../../src/core/layout/box';
import type { FrontendConfig, FrontendTuple, FrontendTypography } from '@delba/frontend/config';
import type { frontend } from '@delba/frontend';
import type { BoxLayoutKey } from '../../../src/core/layout/box';
import { starterFrontend } from '../../../tools/visual/starter';

const complete: FrontendConfig = starterFrontend;
const tuple: frontend.layout.Responsive<number> = [4444, null, 16];
const typeRole: FrontendTypography = {
    font_family: ['primary', null, 'primary'],
    font_size: [13, 19, 18],
    font_weight: [400, 400, 600],
    line_height: [1.5, 'normal', 1.4],
    letter_spacing: [0.2, null, -0.1],
    text_transform: ['none', null, 'uppercase'],
};
const scalar: frontend.layout.Responsive<number> = 16;
const scalarLayout: frontend.flex.Props = { gap: 8, dir: 'column', w: '100%', align_self: 'start', p: 8 };
const nestedSpacing: frontend.flex.Props = { p: [[4, 8], null, [4, 8, 12, 16]] };
// @ts-expect-error Array-valued CSS shorthand belongs inside the responsive tuple.
const bareSpacing: frontend.layout.Responsive<number | readonly [number, number]> = [4, 8];
// @ts-expect-error Four sides are not a responsive triple or a scalar.
const bareFourSides: frontend.flex.Props = { p: [4, 8, 12, 16] };
// @ts-expect-error Array-only value domains never become scalar shorthand.
const arrayScalar: frontend.layout.Responsive<readonly number[]> = [4, 8];
// @ts-expect-error Public responsive tuples stay exactly three entries.
const shortResponsive: frontend.layout.Responsive<number> = [24, 16];
// @ts-expect-error Short tuples do not inherit desktop.
const short: FrontendTuple<number> = [24, 16];
// @ts-expect-error Configuration typography keeps its separate strict tuple contract.
const scalarTypography: FrontendTypography['font_size'] = 16;
// @ts-expect-error Typography is a full role object, not a role-name list.
const oldTypography: FrontendConfig['typography'] = ['p1'];
// @ts-expect-error Both interactive color roles declare all four states.
const missingState: FrontendConfig['colors']['primary'] = { normal: '#000', hover: '#111', foreground: '#fff' };
void [complete, tuple, typeRole, scalar, scalarLayout, nestedSpacing, bareSpacing, bareFourSides,
    arrayScalar, shortResponsive, short, scalarTypography, oldTypography, missingState];

// Fail typecheck when component domains or the box extractor drift apart.
type Equal<A, B> = [A] extends [B] ? [B] extends [A] ? true : false : false;
type Assert<T extends true> = T;

export type SharedAlign = Assert<Equal<frontend.button.Props['align'], frontend.flex.Props['align']>>;
export type SharedGridAlign = Assert<Equal<frontend.grid.Props['align'], frontend.flex.Props['align']>>;
export type SharedJustify = Assert<Equal<frontend.button.Props['justify'], frontend.flex.Props['justify']>>;
export type SharedDirection = Assert<Equal<frontend.button.Props['dir'], frontend.flex.Props['dir']>>;
export type SharedGap = Assert<Equal<frontend.button.Props['gap'], frontend.flex.Props['gap']>>;
export type SharedGridGap = Assert<Equal<frontend.grid.Props['gap'], frontend.flex.Props['gap']>>;
export type CompleteBoxKeys = Assert<Equal<BoxLayoutKey, keyof BoxContract.Props>>;

// @ts-expect-error CSS enum names must exist in the shared layout dictionary.
export const invalidAlign = { align: 'middle' } satisfies frontend.button.Props;


export const tokenRadius: frontend.button.Props = {
    r: 'var(--button-radius, var(--radius-sm))',
    tlr: [8, null, '1rem'],
    trr: 'inherit',
    brr: '50%',
    blr: 'calc(var(--rpx) * 4)',
};
// @ts-expect-error Radius accepts an RPX number or a CSS string, not an object.
export const invalidRadius: frontend.button.Props = { r: { value: 8 } };
