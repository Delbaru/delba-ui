'use client';

import type { WithRef } from '#core';
import { FieldFrame } from '../Field';
import { InputControl } from './InputControl/InputControl';
import { InputActions } from './InputActions/InputActions';
import { InputCalendar } from './InputCalendar/InputCalendar';
import { useInput } from './Input.model';
import type { Props } from './Input.types';

export type { Props } from './Input.types';

export function Input(props: WithRef<Props, HTMLInputElement>) {
    const input = useInput(props);

    return (
        <FieldFrame
            layout={input.layout}
            label={input.label}
            feedback={input.feedback}
        >
            <InputControl
                control={input.control}
                decoration={input.decoration}
                start={input.slots?.start}
                end={input.slots?.end}
            >
                <InputActions actions={input.actions} />
            </InputControl>

            <InputCalendar calendar={input.calendar} />
        </FieldFrame>
    );
}
