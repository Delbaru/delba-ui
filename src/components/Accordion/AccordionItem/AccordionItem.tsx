'use client';

import { Button, Flex, Text } from '#components';
import type { WithRef } from '#core';
import * as frontend from '#frontend';
import { accordion } from '../Accordion.config';
import type { Props } from './AccordionItem.types';

export function AccordionItem(props: WithRef<Props, HTMLElement>) {
  const item = frontend.disclosure.item.use(accordion, props);

  return (
    <Flex {...item.root}>
      <Text
          {...item.heading}
          font={['inherit', 'inherit', 'inherit']}
          m={[0, 0, 0]}
      >
        <Button {...item.trigger}>
          <Text
              as="span"
              font={['inherit', 'inherit', 'inherit']}
              grow={[1, 1, 1]}
              min_w={[0, 0, 0]}
          >
            {props.trigger.content}
          </Text>
          {item.indicator != null && (
            <Flex
                as="span"
                aria-hidden
                grow={[0, 0, 0]}
                shrink={[0, 0, 0]}
            >{item.indicator}</Flex>
          )}
        </Button>
      </Text>
      <Flex {...item.panel}>{props.children}</Flex>
    </Flex>
  );
}
