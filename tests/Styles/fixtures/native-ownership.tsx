import { Input } from '../../../src/components/Input/Input';
import { Textarea } from '../../../src/components/Textarea/Textarea';
import { Select } from '../../../src/components/Select/Select';

/** Native field sizing must be present in the standalone compiler inventory. */
export function NativeOwnershipFixture() {
    const visuals = {
        h: 56,
        w: 193,
        m: 7,
        p: 9,
        states: { focus: { h: 71.125 } },
    };

    return (
        <>
            <Input {...visuals} name="title" />
            <Textarea {...visuals} name="body" rows={4} />
            <Select<string> {...visuals} name="choice" options={[]} />
        </>
    );
}
