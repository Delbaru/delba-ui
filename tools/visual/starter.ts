import type { FrontendConfig, FrontendTypography } from '../config';
import { defaultMotion } from './default-motion';

const body = {
    font_family: ['primary', 'primary', 'primary'],
    font_size: [16, 16, 16],
    font_weight: [400, 400, 400],
    line_height: [1.5, 1.5, 1.5],
    letter_spacing: [0, 0, 0],
    text_transform: ['none', 'none', 'none'],
} as const satisfies FrontendTypography;

/** Complete standalone fixture. Consumers supply their own complete configuration. */
export const starterFrontend = {
    responsive: {
        mobile: { minWidth: 0, designWidth: 320, scale: 'fluid' },
        tablet: { minWidth: 768, designWidth: 768, scale: 'fluid' },
        desktop: { minWidth: 1024, designWidth: 1920, scaleLimit: 2560, scale: 'fluid' },
    },
    fonts: { primary: { family: 'Arial', fallback: 'sans-serif', faces: [] } },
    colors: {
        primary: { normal: '#24272c', hover: '#41474f', pressed: '#101214', foreground: '#ffffff' },
        secondary: { normal: '#f1f2f4', hover: '#e8eaed', pressed: '#dfe1e5', foreground: '#24272c' },
        background: '#f5f6f8',
        surface: '#ffffff',
        sunken: '#f1f2f4',
        text: '#24272c',
        'text-muted': '#59616b',
        'text-subtle': '#737b85',
        line: '#dfe1e5',
        'line-strong': '#b7bdc5',
        error: '#e5484d',
        warning: '#f5a524',
        'warning-text': '#854d0e',
        success: '#30a46c',
        'success-text': '#166534',
        info: '#3b7ff2',
        'info-text': '#1e40af',
        black: '#000000',
        'black-70': '#000000b3',
        'white-100': '#ffffff',
        'white-30': '#ffffff4d',
        'white-10': '#ffffff1a',
    },
    gradients: {},
    typography: {
        body,
        title: { ...body, font_size: [20, 20, 20], font_weight: [600, 600, 600] },
        caption: { ...body, font_size: [14, 14, 14] },
        micro: { ...body, font_size: [12, 12, 12] },
        p1: body,
        h1: { ...body, font_size: [40, 32, 36], font_weight: [600, 600, 600] },
        h4: { ...body, font_size: [20, 20, 20], font_weight: [600, 600, 600] },
    },
    geometry: {
        dimensions: {}, positions: {}, radii: { none: 0, sm: 4, md: 8 },
        padding: { none: 0, sm: [4, 8], md: [8, 16] },
        lines: { line: [1, 'var(--line)'] }, shadows: {},
    },
    motion: defaultMotion,
    variables: {
        'z-modal': '1000',
        'z-toast': '1100',
        'z-top': '10000',
        'z-under-floating': '9998',
        's-container': [16, 0, 24],
        'width-container': 'calc(var(--rpx) * 1600)',
        'select-trigger-font': 'inherit',
        'disable-filter-for-icon': 'grayscale(1)',
    },
    scrollbar: {
        width: 6, color: 'currentColor', trackColor: 'transparent', inset: 4, gutter: 'stable',
        autoHide: true, hideDelay: 0.3, showDuration: 0.15, fadeDuration: 0.2,
    },
} as const satisfies FrontendConfig;
