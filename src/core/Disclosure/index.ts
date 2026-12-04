import type { Config, Definition } from './Disclosure.types';

export function defineDisclosure(configuration: Config): Definition {
  return { ...configuration, token: Symbol('disclosure') };
}

export { DisclosureScope, useDisclosure, useDisclosureItem, type Controller } from './Disclosure';
export type { CollapseOptions, Heading, ItemProps, MultipleProps, Props, SingleProps, TriggerOptions } from './Disclosure.types';
