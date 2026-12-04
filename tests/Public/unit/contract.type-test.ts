import { frontend, Button, Flex, Icon } from '../../../src';
import { frontend as clientFrontend } from '../../../src/client';
import { frontend as authorFrontend } from '../../../src/navigation';

const box: frontend.layout.box.Props = { min_w: 24, p: 8, font_size: 16 };
const flow: frontend.layout.flow.Props = { dir: 'row_reverse', justify: 'space_between', row_gap: 8 };
const button: frontend.button.Props = { ...box, ...flow, type: 'button' };
const icon: frontend.icon.Props = { name: 'close' };
const presets: frontend.preset.Map<frontend.button.Props> = { neutral: { p: 8 } };
const responsive: frontend.layout.Responsive<number> = [8, 4, null];

const layoutScope = frontend.layout.Scope;
const defineLayout = frontend.layout.define;
const navigation = frontend.navigation;
const form = clientFrontend.form.use;
const action = clientFrontend.action.use;
const defineNavigation = authorFrontend.navigation.define;

// Contracts are erased namespaces. Components remain named JSX exports.
// @ts-expect-error No duplicated component object under the mechanism root.
frontend.Button;
// @ts-expect-error No runtime object is created to expose component types.
frontend.button;
// @ts-expect-error No runtime object is created to expose layout box contracts.
frontend.layout.box;
// @ts-expect-error Visual DSL has one spelling.
const oldBox: frontend.layout.box.Props = { minW: 8 };
// @ts-expect-error Managed motion belongs to frontend.motion.
const oldButton: frontend.button.Props = { animate: { appearance: false } };
// @ts-expect-error The client entry must not expose styled popup mechanisms.
clientFrontend.popup;

void [box, flow, button, icon, presets, responsive, layoutScope, defineLayout, navigation, form, action, defineNavigation, Button, Flex, Icon, oldBox, oldButton];
