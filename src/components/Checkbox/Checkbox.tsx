'use client';

import { assetUrl, stateProps, type WithRef } from '#core';
import { MotionLayers } from '#core/Motion';
import checkIcon from '#icons/controls/check.svg';
import { Flex } from '../Flex';
import { Icon } from '../Icon';
import { useCheckbox } from './Checkbox.model';
import type { CheckboxProps } from './Checkbox.types';
import styles from './Checkbox.module.scss';
import type { SVGProps } from 'react';

function MixedMark(props: SVGProps<SVGSVGElement>) {
    return (
        <svg {...props} viewBox="0 0 24 24">
            <rect x="4" y="10" width="16" height="4" rx="1" />
        </svg>
    );
}

export type { CheckboxProps } from './Checkbox.types';

export function Checkbox(props: WithRef<CheckboxProps, HTMLInputElement>) {
    const { label, effects, input, alignItems, gap, indicator, children } = useCheckbox(props);

    return (
        <label {...label}>
            <MotionLayers effects={effects} />
            <Flex gap={gap} align={[alignItems, alignItems, alignItems]} grow={[1, 1, 1]} minW={[0, 0, 0]}>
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
                            borderW: [1, 1, 1],
                            borderS: ['solid', 'solid', 'solid'],
                            borderC: [
                                'var(--checkbox-box-border, var(--text-muted))',
                                'var(--checkbox-box-border, var(--text-muted))',
                                'var(--checkbox-box-border, var(--text-muted))',
                            ],
                            ...indicator.options?.box,
                            states: {
                                ...indicator.options?.box?.states,
                                hover: {
                                    borderC: [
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
                                    borderC: [
                                        'var(--checkbox-checked, var(--primary))',
                                        'var(--checkbox-checked, var(--primary))',
                                        'var(--checkbox-checked, var(--primary))',
                                    ],
                                    ...indicator.options?.box?.states?.checked,
                                },
                                error: {
                                    borderC: ['var(--error)', 'var(--error)', 'var(--error)'],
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
                                w: indicator.iconSize,
                                h: indicator.iconSize,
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
