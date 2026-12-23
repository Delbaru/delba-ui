'use client';
import { UI_MESSAGES } from '../../../core/base/messages';
import { Calendar } from '../../Calendar';
import { Dropdown } from '../../Dropdown';
import styles from './InputCalendar.module.scss';
import { useDatePicker } from './useDatePicker';
export { type UseDatePickerOptions, useDatePicker } from './useDatePicker';

type CalendarModel = ReturnType<typeof useDatePicker> & {
  id: string;
  enabled: boolean;
  leave(): void;
};

/** Adapts the field date model to the shared Dropdown surface. */
export function InputCalendar({ calendar }: { calendar: CalendarModel }) {
    if (!calendar.enabled) return null;

    return (
        <Dropdown
            anchorRef={calendar.popup.anchorRef}
            surfaceRef={calendar.popup.surfaceRef}
            focusRegions={[calendar.popup.rootRef]}
            keyboard="content"
            preserveFocus
            returnFocus={false}
            open={calendar.popup.visible}
            onOpenChange={(open, reason) => {
                if (open) return;
                if (reason === 'escape') {
                    calendar.cancel();
                    calendar.focus();
                } else {
                    calendar.leave();
                }
            }}
            panel={{
                portal: true,
                keepMounted: false,
                matchTriggerWidth: true,
                max_h: ['var(--floating-available)', 'var(--floating-available)', 'var(--floating-available)'],
                overflow_y: 'auto',
                viewportPadding: 8,
                strategy: 'fixed',
                className: styles.InputCalendar,
                frontend: {
                    motion: {
                        animate: {
                            appearance: {
                                when: 'open',
                                effect: 'fade',
                                duration: 'fast',
                            },
                        },
                    },
                },
            }}
        >
            <Calendar
                key={calendar.openVersion}
                id={`${calendar.id}-calendar`}
                dayIdPrefix={calendar.id}
                aria-label={UI_MESSAGES.input.openCalendar}
                w={['100%', '100%', '100%']}
                value={calendar.value}
                minValue={calendar.minValue}
                maxValue={calendar.maxValue}
                onValueChange={calendar.pick}
            />
        </Dropdown>
    );
}
