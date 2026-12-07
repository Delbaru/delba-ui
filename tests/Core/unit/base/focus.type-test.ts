import { frontend } from '../../../../src/index';

declare const scope: ParentNode | null;
const candidates: HTMLElement[] = frontend.focusableElements(scope);
void candidates;
