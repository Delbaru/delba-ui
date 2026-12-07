'use client';

import { assetUrl, stateProps, type WithRef } from '#core';
import { MotionLayers } from '#core/Motion';
import checkIcon from '#icons/controls/check.svg';
import { Flex } from '../Flex';
import { Icon } from '../Icon/Icon';
import { useCheckbox } from './Checkbox.model';
import { MixedMark } from './MixedMark';
import type { Props } from './Checkbox.types';
import styles from './Checkbox.module.scss';

export type { Props } from './Checkbox.types';

export function Checkbox(props: WithRef<Props, HTMLInputElement>) {
    const { label, effects, input, align, gap, indicator, children } = useCheckbox(props);

    return (
        <label {...label}>
            <MotionLayers effects={effects} />
            <Flex
                gap={gap}
                align={[align, align, align]}
                grow={[1, 1, 1]}
                min_w={[0, 0, 0]}
            >
                <input {...input} />
                {indicator && (
                    <Flex
                        className={styles.Box}
                        preset={{
                            w: indicator.size,
                            h: indicator.size,
                            r: [8, 8, 8],
                            align: ['center', 'center', 'center'],
                            justify: ['center', 'center', 'center'],
                            border_width: [1, 1, 1],
                            border_style: ['solid', 'solid', 'solid'],
                            border_color: [
                                'var(--checkbox-box-border, var(--text-muted))',
                                'var(--checkbox-box-border, var(--text-muted))',
                                'var(--checkbox-box-border, var(--text-muted))',
                            ],
                            ...indicator.options?.box,
                            states: {
                                ...indicator.options?.box?.states,
                                hover: {
                                    border_color: [
                                        'var(--checkbox-hover-border, var(--text))',
                                        'var(--checkbox-hover-border, var(--text))',
                                        'var(--checkbox-hover-border, var(--text))',
                                    ],
                                    ...indicator.options?.box?.states?.hover,
                                },
                                checked: {
                                    bg: [
                                        'var(--checkbox-checked, var(--primary))',
                                        'var(--checkbox-checked, var(--primary))',
                                        'var(--checkbox-checked, var(--primary))',
                                    ],
                                    border_color: [
                                        'var(--checkbox-checked, var(--primary))',
                                        'var(--checkbox-checked, var(--primary))',
                                        'var(--checkbox-checked, var(--primary))',
                                    ],
                                    ...indicator.options?.box?.states?.checked,
                                },
                                error: {
                                    border_color: ['var(--error)', 'var(--error)', 'var(--error)'],
                                    ...indicator.options?.box?.states?.error,
                                },
                                disabled: {
                                    opacity: [0.5, 0.5, 0.5],
                                    ...indicator.options?.box?.states?.disabled,
                                },
                            },
                        }}
                        data-custom={indicator.options ? '' : undefined}
                        data-checked={indicator.isChecked ? '' : undefined}
                        aria-hidden
                        {...stateProps(indicator.state)}
                    >
                        <Icon
                            src={indicator.indeterminate ? MixedMark : assetUrl(checkIcon)}
                            preset={{
                                w: indicator.icon_size,
                                h: indicator.icon_size,
                                fill: 'var(--white-100)',
                                ...indicator.options?.icon,
                            }}
                            className={styles.icon}
                            aria-hidden
                        />
                    </Flex>
                )}
                {children}
            </Flex>
        </label>
    );
}
