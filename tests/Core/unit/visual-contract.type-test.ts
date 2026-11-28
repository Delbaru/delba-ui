import type { FrontendConfig, FrontendTuple, FrontendTypography } from '@delba/frontend/config';
import type { FlexProps, ResponsiveValue } from '@delba/frontend';
import { starterFrontend } from '../../../tools/visual/starter';

const complete: FrontendConfig = starterFrontend;
const tuple: ResponsiveValue<number> = [4444, null, 16];
const typeRole: FrontendTypography = {
    fontFamily: ['primary', null, 'primary'],
    fontSize: [13, 19, 18],
    fontWeight: [400, 400, 600],
    lineHeight: [1.5, 'normal', 1.4],
    letterSpacing: [0.2, null, -0.1],
    textTransform: ['none', null, 'uppercase'],
};
const scalar: ResponsiveValue<number> = 16;
const scalarLayout: FlexProps = { gap: 8, dir: 'column', w: '100%', alignSelf: 'start', p: 8 };
const nestedSpacing: FlexProps = { p: [[4, 8], null, [4, 8, 12, 16]] };
// @ts-expect-error Array-valued CSS shorthand belongs inside the responsive tuple.
const bareSpacing: ResponsiveValue<number | readonly [number, number]> = [4, 8];
// @ts-expect-error Four sides are not a responsive triple or a scalar.
const bareFourSides: FlexProps = { p: [4, 8, 12, 16] };
// @ts-expect-error Array-only value domains never become scalar shorthand.
const arrayScalar: ResponsiveValue<readonly number[]> = [4, 8];
// @ts-expect-error Public responsive tuples stay exactly three entries.
const shortResponsive: ResponsiveValue<number> = [24, 16];
// @ts-expect-error Short tuples do not inherit desktop.
const short: FrontendTuple<number> = [24, 16];
// @ts-expect-error Configuration typography keeps its separate strict tuple contract.
const scalarTypography: FrontendTypography['fontSize'] = 16;
// @ts-expect-error Typography is a full role object, not a role-name list.
const oldTypography: FrontendConfig['typography'] = ['p1'];
// @ts-expect-error Both interactive color roles declare all four states.
const missingState: FrontendConfig['colors']['primary'] = { normal: '#000', hover: '#111', foreground: '#fff' };
void [complete, tuple, typeRole, scalar, scalarLayout, nestedSpacing, bareSpacing, bareFourSides,
    arrayScalar, shortResponsive, short, scalarTypography, oldTypography, missingState];
