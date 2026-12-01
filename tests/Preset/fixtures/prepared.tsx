import { Flex } from '../../../src/components/Flex/Flex';

/** Source inventory for the prepared-surface runtime regression. */
export function PreparedSurfaceFixture() {
    return (
        <Flex
            preset={{
                gap: 8,
                states: {
                    hover: { bg: 'var(--secondary-hover)' },
                    disabled: { opacity: 0.4 },
                },
            }}
            gap={12}
            states={{ focus: { color: 'var(--text)' } }}
        />
    );
}
