import { Flex } from '../../../src/components/Flex/Flex';
import { Text } from '../../../src/components/Text/Text';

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

/** Keep the exact heading override in the standalone source inventory. */
export function PresetHeadingFixture({ color }: { color?: string }) {
    return (
        <Text
            preset={{ variant: 'body' }}
            fontWeight={600}
            rows={2}
            color={color}
        >
            Heading
        </Text>
    );
}
