import { assetUrl, classes as cx, stateProps } from '#core';
import { UI_MESSAGES } from '../../../core/base/messages';
import arrowIcon from '#icons/controls/chevron-right.svg';
import chevronIcon from '#icons/controls/chevron-down-thin.svg';
import { Button } from '../../Button';
import { Flex } from '../../Flex';
import { Icon } from '../../Icon/Icon';
import { Text } from '../../Text';
import { calendarConfig } from '../Calendar.config';
import styles from './CalendarHeader.module.scss';

interface CalendarHeaderProps {
  id: string;
  monthIndex: number;
  year: number;
  disabled: boolean;
  choosingMonth: boolean;
  changeMonth(delta: number): void;
  changeYear(delta: number): void;
  toggleMonth(): void;
}

export function CalendarHeader({
  id,
  monthIndex,
  year,
  disabled,
  choosingMonth,
  changeMonth,
  changeYear,
  toggleMonth,
}: CalendarHeaderProps) {
  const labels = UI_MESSAGES.calendar;

  return (
    <Flex
        className={styles.CalendarHeader}
        align={['center', 'center', 'center']}
        justify={['space_between', 'space_between', 'space_between']}
        gap={[8, 8, 8]}
    >
      <Button
          type="button"
          aria-label={labels.previousMonth}
          disabled={disabled}
          w={[40, 40, 40]}
          h={[40, 40, 40]}
          r={[8, 8, 8]}
          bg={['var(--white-100)', 'var(--white-100)', 'var(--white-100)']}
          border_width={calendarConfig.surface.border_width}
          border_style={calendarConfig.surface.border_style}
          border_color={calendarConfig.surface.border_color}
          className={cx(styles.btn, styles.prev)}
          onClick={() => changeMonth(-1)}
      >
        <Icon
            src={assetUrl(arrowIcon)}
            w={[18, 18, 18]}
            h={[18, 18, 18]}
            aria-hidden="true"
        />
      </Button>

      <Flex
          align={['center', 'center', 'center']}
          justify={['center', 'center', 'center']}
          wrap={['wrap', 'wrap', 'wrap']}
          column_gap={[16, 16, 16]}
          row_gap={[4, 4, 4]}
          min_w={[0, 0, 0]}
      >
        <Button
            type="button"
            aria-label={labels.chooseMonth}
            aria-expanded={choosingMonth}
            aria-controls={`${id}-calendar-grid`}
            disabled={disabled}
            gap={[4, 4, 4]}
            className={styles.monthPick}
            {...stateProps(choosingMonth && 'active')}
            onClick={toggleMonth}
        >
          <Text font={['inherit', 'inherit', 'inherit']}>{labels.months[monthIndex]}</Text>
          <Icon
              src={assetUrl(chevronIcon)}
              w={[20, 20, 20]}
              h={[20, 20, 20]}
              root_class_name={cx(styles.btn, styles.prev)}
              aria-hidden="true"
          />
        </Button>

        <Flex
            align={['center', 'center', 'center']}
            gap={[4, 4, 4]}
            className={styles.yearPick}
        >
          <Text font={['inherit', 'inherit', 'inherit']}>{year}</Text>
          <Flex
              dir={['column', 'column', 'column']}
              align={['center', 'center', 'center']}
          >
            <Button
                type="button"
                aria-label={labels.nextYear}
                disabled={disabled}
                w={[20, 20, 20]}
                h={[16, 16, 16]}
                className={cx(styles.btn, styles.prev)}
                onClick={() => changeYear(1)}
            >
              <Icon
                  src={assetUrl(chevronIcon)}
                  w={[16, 16, 16]}
                  h={['auto', 'auto', 'auto']}
                  aria-hidden="true"
              />
            </Button>
            <Button
                type="button"
                aria-label={labels.previousYear}
                disabled={disabled}
                w={[20, 20, 20]}
                h={[16, 16, 16]}
                className={cx(styles.btn, styles.next)}
                onClick={() => changeYear(-1)}
            >
              <Icon
                  src={assetUrl(chevronIcon)}
                  w={[16, 16, 16]}
                  h={['auto', 'auto', 'auto']}
                  aria-hidden="true"
              />
            </Button>
          </Flex>
        </Flex>
      </Flex>

      <Button
          type="button"
          aria-label={labels.nextMonth}
          disabled={disabled}
          w={[40, 40, 40]}
          h={[40, 40, 40]}
          r={[8, 8, 8]}
          bg={['var(--white-100)', 'var(--white-100)', 'var(--white-100)']}
          border_width={calendarConfig.surface.border_width}
          border_style={calendarConfig.surface.border_style}
          border_color={calendarConfig.surface.border_color}
          className={cx(styles.btn, styles.next)}
          onClick={() => changeMonth(1)}
      >
        <Icon
            src={assetUrl(arrowIcon)}
            w={[18, 18, 18]}
            h={[18, 18, 18]}
            aria-hidden="true"
        />
      </Button>
    </Flex>
  );
}
