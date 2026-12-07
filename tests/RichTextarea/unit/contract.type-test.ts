import type { Props as LexicalTextareaProps } from '../../../src/components/RichTextarea';

export const editor = { frontend: { motion: { animate: {
    appearance: { when: 'in_view', effect: 'up' },
    hover: { effect: 'rise' },
    idle: { effect: 'glow' },
  } },  } } satisfies LexicalTextareaProps;

// @ts-expect-error the editor preserves its editable document and has no keyed change effect
export const documentSwap = { frontend: { motion: { animate: { change: { effect: 'fade', key: 'new-document' } } },  } } satisfies LexicalTextareaProps;
