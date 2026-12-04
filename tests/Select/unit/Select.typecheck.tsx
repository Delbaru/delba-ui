import type { Dispatch, SetStateAction } from 'react';

import { Select } from '../../../src/components/Select/Select';

const options = [
  { value: 'ru', label: 'Россия' },
  { value: 'kz', label: 'Казахстан' },
] as const;
type Country = (typeof options)[number]['value'];

// Проверяется компилятором в ui:test; в приложение этот файл не импортируется.
export function selectTypeChecks(
  country: Country | null,
  countries: Country[],
  setCountry: Dispatch<SetStateAction<Country | null>>,
  setCountries: Dispatch<SetStateAction<Country[]>>,
) {
  const single = <Select options={options} value={country} onChange={setCountry}
    frontend={{ motion: { animate: { hover: { effect: 'rise' }, idle: { effect: 'glow' } } } }}
    panel={{ frontend: { motion: { animate: { appearance: { when: 'open', effect: 'fade' } } } } }} />;
  const searchable = <Select options={options} value={country} onChange={setCountry}
    search={{ value: '', onChange: (query: string) => { void query; } }} loading closeOnSelect={false} />;
  const multiple = <Select options={options} multiple value={countries} onChange={setCountries}
    scrollbar={{ width: 3, gutter: 'stable' }}
    panel={{ matchTriggerWidth: false, min_w: 'var(--dropdown-anchor-width)' }} />;
  const defaults = <Select options={options} multiple defaultValue={['ru']} />;

  // @ts-expect-error Одиночный выбор не принимает массив.
  const invalidSingle = <Select options={options} value={countries} />;
  // @ts-expect-error Множественный выбор не принимает скаляр.
  const invalidMultiple = <Select options={options} multiple value="ru" />;
  // @ts-expect-error Обработчик одиночного выбора не получает массив.
  const invalidChange = <Select options={options} onChange={setCountries} />;
  // @ts-expect-error Начальный вариант должен присутствовать в типе опций.
  const invalidDefault = <Select options={options} defaultValue="us" />;
  // @ts-expect-error Select поддерживает только строковые значения.
  const invalidNumber = <Select options={[{ value: 1, label: 'Один' }]} />;

  return [
    single,
    multiple,
    defaults,
    searchable,
    invalidSingle,
    invalidMultiple,
    invalidChange,
    invalidDefault,
    invalidNumber,
  ];
}
