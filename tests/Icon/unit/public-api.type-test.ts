import type { SVGProps } from 'react';
import type { frontend } from '../../../src';
import type { Props } from '../../../src/components/Icon/Icon.types';

const visual: Props = {
    min_w: 16,
    max_w: 32,
    border_width: 1,
    border_style: 'solid',
    border_color: 'currentColor',
    ratio: 1,
    flip_y: true,
    stroke_width: [1, null, 2],
    root_w: 40,
    root_class_name: 'project-frame',
    frontend: {
        popup: { preset: 'tooltip', text: 'Details' },
        motion: { perspective_3d: 800, animate: { change: { effect: 'swap' }, hover: { effect: 'slide', source: 'closest', direction: 'right', duration: 'normal' } } },
        collapse: { open: true },
    },
    onClick(event) { event.preventDefault(); },
    'aria-label': 'Glyph',
};

// Raw SVG retains React's native contract.
const native: SVGProps<SVGSVGElement> = { strokeWidth: 2, viewBox: '0 0 24 24' };

const diagonalIcons = (['up_left', 'up_right', 'down_left', 'down_right'] as const)
    .map((direction): frontend.icon.Props => ({
        frontend: {
            motion: {
                animate: { hover: { effect: 'slide', direction, source: 'closest' } },
            },
        },
    }));
type SlideDirection = Extract<NonNullable<frontend.icon.Animate['hover']>, { effect: 'slide' }>['direction'];
// @ts-expect-error Diagonal directions use the same snake_case visual grammar.
const kebabDirection: SlideDirection = 'up-right';
// @ts-expect-error The direction contract is finite, not an arbitrary CSS value.
const unknownDirection: SlideDirection = 'diagonal';

// @ts-expect-error Icon's visual DSL has one spelling.
const legacyStroke: Props = { strokeWidth: 2 };
// @ts-expect-error Frame geometry uses the same visual grammar.
const legacyFrame: Props = { rootW: 40 };
// @ts-expect-error Product sizes belong to DIcon.
const productSize: Props = { size: 'small' };
// @ts-expect-error Product variants belong to DIcon.
const productVariant: Props = { variant: 'primary' };
// @ts-expect-error Motion has one behavior owner.
const legacyMotion: Props = { animate: { change: { effect: 'swap' } } };
// @ts-expect-error Collapse has one behavior owner.
const legacyCollapse: Props = { collapse: { open: true } };

void [visual, native, diagonalIcons, kebabDirection, unknownDirection, legacyStroke, legacyFrame, productSize, productVariant, legacyMotion, legacyCollapse];
