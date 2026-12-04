'use client';

import { Flex } from '#components';
import type { WithRef } from '#core';
import * as frontend from '#frontend';
import { accordion } from './Accordion.config';
import type { Props } from './Accordion.types';

export function Accordion(props: WithRef<Props, HTMLElement>) {
  const disclosure = frontend.disclosure.use(accordion, props);

  return (
    <Flex
        {...disclosure.root}
        frontend={{ ...disclosure.root.frontend, disclosure }}
    />
  );
}
