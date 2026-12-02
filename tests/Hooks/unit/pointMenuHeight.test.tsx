import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { useAnchoredFloating } from '../../../src/hooks/useAnchoredFloating';

test('point menus measure against the full visible owner height before placing above a low click', async () => {
  const dom = new JSDOM('<div id="root"></div><button></button><aside></aside><section></section>', {
    pretendToBeVisual: true,
  });
  const view = dom.window;
  class Observer {
    observe() {}
    disconnect() {}
  }
  const previous = new Map<string, PropertyDescriptor | undefined>();
  const globals = {
    window: view, document: view.document, HTMLElement: view.HTMLElement,
    Element: view.Element, Node: view.Node,
    ResizeObserver: Observer, IntersectionObserver: Observer,
    requestAnimationFrame: view.requestAnimationFrame.bind(view),
    cancelAnimationFrame: view.cancelAnimationFrame.bind(view),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const anchor = view.document.querySelector('button')!;
  const panel = view.document.querySelector('aside')!;
  const boundary = view.document.querySelector('section')!;
  let boundaryBottom = 600;
  const rect = (left: number, top: number, width: number, height: number) => ({
    left, top, width, height, right: left + width, bottom: top + height,
  }) as DOMRect;
  anchor.getBoundingClientRect = () => rect(200, 550, 100, 30);
  boundary.getBoundingClientRect = () => rect(50, 100, 600, boundaryBottom - 100);
  const measuredLimits: number[] = [];
  panel.getBoundingClientRect = () => {
    const limit = Number.parseFloat(panel.style.getPropertyValue('--floating-available'));
    measuredLimits.push(limit);
    return rect(0, 0, 300, Math.min(650, limit || 650));
  };
  const anchorRef = { current: anchor };
  const floatingRef = { current: panel };
  const boundaryRef = { current: boundary };
  function Probe() {
    useAnchoredFloating({
      anchorRef, floatingRef, boundaryRef, anchorPoint: { x: 250, y: 570 },
      isActive: true, viewportPadding: 8,
    });
    return null;
  }
  const root = createRoot(view.document.getElementById('root')!);
  try {
    await act(async () => { root.render(<Probe />); });
    assert.equal(measuredLimits[0], 484, 'the first measurement already sees the owner cap');
    assert.equal(panel.style.getPropertyValue('--floating-available'), '484px');
    assert.equal(panel.style.getPropertyValue('--floating-top'), '108px');

    boundaryBottom = 400;
    await act(async () => {
      view.dispatchEvent(new view.Event('resize'));
      await new Promise(resolve => view.requestAnimationFrame(resolve));
    });
    assert.equal(panel.style.getPropertyValue('--floating-available'), '284px');
    assert.equal(panel.style.getPropertyValue('--floating-top'), '108px');
  } finally {
    await act(async () => { root.unmount(); });
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
