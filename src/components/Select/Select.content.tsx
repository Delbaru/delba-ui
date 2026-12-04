import type { ReactNode } from 'react';
import { Text, type Props as TextProps } from '../Text';

/** Text options inherit typography; custom content keeps its markup. */
export const selectContent = {
    render(
        node: ReactNode,
        className?: string,
        font: TextProps['font'] = ['body', 'body', 'body'],
    ): ReactNode {
        if (typeof node !== 'string' && typeof node !== 'number') return node;

        return <Text
            font={font}
            className={className}
            color="inherit"
        >{node}</Text>;
    },
};
