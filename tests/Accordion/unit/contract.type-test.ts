import { createElement, createRef } from 'react';
import { Accordion, type item as accordionItem, type Props as AccordionProps } from '../../../src/components/Accordion';

const item = {
  value: 'delivery',
  dir: ['row', null, 'column'],
  trigger: {
    content: createElement('span', null, 'Delivery'),
    w: [320, null, '100%'],
    justify: ['end', null, 'start'],
    text_align: ['right', null, 'left'],
    onClick(event) { event.preventDefault(); },
    ref: createRef<HTMLButtonElement>(),
  },
  panelProps: { dir: ['row', null, 'column'], ref: createRef<HTMLElement>() },
} as const satisfies accordionItem.Props;

const multiple = { multiple: true, value: ['delivery', 'payment'] } as const satisfies AccordionProps;
const controlledClosed: AccordionProps = { value: null };
const instant: AccordionProps = { collapse: {
    animated: false,
    fade: false,
  } };
const instantItem: accordionItem.Props = { ...item, collapse: {
    animated: false,
  } };
// @ts-expect-error Disclosure retains open ownership.
const customPanelOpen: accordionItem.Props = { ...item, collapse: { open: true } };
const compoundItem = createElement(Accordion.Item, item);

// @ts-expect-error The trigger has an explicit content field.
const bareTrigger: accordionItem.Props = { value: 'delivery', trigger: 'Delivery' };
// @ts-expect-error All trigger settings belong to the trigger object.
const legacySettings: accordionItem.Props = { ...item, triggerProps: { w: [200, 200, 200] } };
// @ts-expect-error Disclosure owns trigger-to-panel ARIA bindings.
const triggerAria: accordionItem.Props = { ...item, trigger: { ...item.trigger, 'aria-expanded': true } };
// @ts-expect-error Disclosure owns the panel ID.
const panelId: accordionItem.Props = { ...item, panelProps: { id: 'arbitrary' } };
// @ts-expect-error Responsive settings have all three D/M/T entries.
const shortTuple: accordionItem.Props = { ...item, trigger: { ...item.trigger, w: [200, null] } };
// @ts-expect-error Multiple groups receive a list of opened keys.
const scalarMultiple: AccordionProps = { multiple: true, value: 'delivery' };

void [
  instant, instantItem, customPanelOpen, multiple, controlledClosed, compoundItem,
  bareTrigger, legacySettings, triggerAria, panelId, shortTuple, scalarMultiple,
];
