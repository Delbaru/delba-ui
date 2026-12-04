'use client';

import { Accordion as AccordionRoot } from './Accordion';
import { AccordionItem } from './AccordionItem';

export const Accordion = Object.assign(AccordionRoot, { Item: AccordionItem });
export type { Heading, MultipleProps, SingleProps } from './Accordion.types';
export type { TriggerOptions } from './AccordionItem';

export type { Props } from './Accordion.types';
export type * as item from './AccordionItem/AccordionItem.types';
