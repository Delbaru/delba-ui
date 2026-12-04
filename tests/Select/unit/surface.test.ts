import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useSelectField } from '../../../src/components/Select/Select.model';
import { useDropdown } from '../../../src/components/Dropdown/Dropdown.model';

function Trigger() { return null; }

for (const search of [undefined, { value: '', onChange() {} }]) {
    test(`Select ${search ? 'search' : 'ordinary'} surface overrides Dropdown's block default with a constrained flex column`, () => {
        function Probe() {
            const field = useSelectField({
                options: [{ value: 'a', label: 'A' }],
                search,
                panel: { min_w: 120, matchTriggerWidth: false },
            });
            const dropdown = useDropdown({
                ...field.dropdown,
                trigger: createElement(Trigger),
                children: null,
            });
            // These are the exact surface props spread after the block default
            // by DropdownPanel, including on the animated/Collapse path.
            assert.equal(dropdown.panel.surface.display, 'flex');
            assert.equal(dropdown.panel.surface.dir, 'column');
            assert.equal(dropdown.panel.surface.min_w, 120);
            assert.equal(dropdown.panel.props['data-match-width'], undefined);
            assert.equal(dropdown.panel.props['data-strategy'], 'document');
            return null;
        }
        renderToStaticMarkup(createElement(Probe));
    });
}
