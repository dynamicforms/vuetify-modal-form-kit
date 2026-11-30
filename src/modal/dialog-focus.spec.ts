import { nextTick } from 'vue';

import {
  focusedElement,
  focusWithin,
  holdPointerTracking,
  interactionElements,
  isOnScreen,
  returnFocus,
  topDialogContent,
  trackPointer,
  untrackPointer,
} from './dialog-focus';

// jsdom lays nothing out: an element counts as rendered once it reports a client rect
function render(el: HTMLElement, rendered = true) {
  el.getClientRects = () => (rendered ? [new DOMRect(0, 0, 10, 10)] : []) as unknown as DOMRectList;
  return el;
}

function add<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement = document.body, rendered = true) {
  const el = document.createElement(tag);
  parent.appendChild(el);
  return render(el, rendered);
}

// a df-modal overlay on screen with its content, stacked at `zIndex`
function dialog(zIndex: number, active = true) {
  const overlay = add('div');
  overlay.className = active ? 'v-overlay df-modal v-overlay--active' : 'v-overlay df-modal';
  overlay.style.zIndex = String(zIndex);
  const content = add('div', overlay);
  content.className = 'v-overlay__content';
  content.tabIndex = -1;
  return content;
}

afterEach(() => {
  untrackPointer();
  document.body.innerHTML = '';
});

describe('focusedElement', () => {
  it('is the focused element, and undefined while the body has focus', () => {
    expect(focusedElement()).toBeUndefined();
    const button = add('button');
    button.focus();
    expect(focusedElement()).toBe(button);
  });
});

describe('interactionElements', () => {
  it('holds the focusable element a pointer press landed on before the focused element', () => {
    trackPointer();
    const input = add('input');
    input.focus();
    const button = add('button');
    const label = add('span', button);
    label.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(interactionElements()).toEqual([button, input]);
  });

  it('lists an element pressed and focused once', () => {
    trackPointer();
    const button = add('button');
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.focus();

    expect(interactionElements()).toEqual([button]);
  });

  it('forgets the pressed element on a key press, on a press outside any focusable element and once removed', () => {
    trackPointer();
    const button = add('button');
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(interactionElements()).toEqual([]);

    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    add('div').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(interactionElements()).toEqual([]);

    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.remove();
    expect(interactionElements()).toEqual([]);
  });

  it('records presses once tracking is on, and installs its listeners once', () => {
    const button = add('button');
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(interactionElements()).toEqual([]);

    trackPointer();
    trackPointer();
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(interactionElements()).toEqual([button]);

    untrackPointer();
    untrackPointer();
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(interactionElements()).toEqual([]);
  });
});

describe('pressed element reference', () => {
  // a WeakRef whose target the test collects, as the garbage collector would once nothing else holds it
  class CollectableRef<T extends object> {
    static refs: CollectableRef<object>[] = [];

    target?: T;

    constructor(target: T) {
      this.target = target;
      CollectableRef.refs.push(this);
    }

    deref() {
      return this.target;
    }
  }

  beforeEach(() => {
    CollectableRef.refs = [];
    vi.stubGlobal('WeakRef', CollectableRef);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('holds the pressed element weakly, and forgets it once collected', () => {
    trackPointer();
    const button = add('button');
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(CollectableRef.refs.map((ref) => ref.target)).toEqual([button]);
    expect(interactionElements()).toEqual([button]);

    delete CollectableRef.refs[0].target;
    expect(interactionElements()).toEqual([]);
  });

  it('drops the reference to a pressed element removed from the document', () => {
    trackPointer();
    const button = add('button');
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button.remove();
    expect(interactionElements()).toEqual([]);

    document.body.appendChild(button);
    expect(interactionElements()).toEqual([]);
  });
});

describe('holdPointerTracking', () => {
  function press(el: HTMLElement) {
    el.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    return interactionElements();
  }

  it('tracks presses until the last holder releases, and again once held anew', () => {
    const button = add('button');
    const releaseFirst = holdPointerTracking();
    const releaseSecond = holdPointerTracking();
    expect(press(button)).toEqual([button]);

    releaseFirst();
    releaseFirst();
    expect(press(button)).toEqual([button]);

    releaseSecond();
    expect(interactionElements()).toEqual([]);
    expect(press(button)).toEqual([]);

    const releaseThird = holdPointerTracking();
    expect(press(button)).toEqual([button]);
    releaseThird();
  });

  it('removes the document listeners on the last release', () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');
    const release = holdPointerTracking();
    const installed = addSpy.mock.calls.map(([type, listener]) => [type, listener]);
    expect(installed.map(([type]) => type)).toEqual(['pointerdown', 'keydown']);

    release();
    expect(removeSpy.mock.calls.map(([type, listener]) => [type, listener])).toEqual(installed);
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });
});

describe('isOnScreen', () => {
  it('is true for a rendered element in the document outside an inert subtree', () => {
    const button = add('button');
    expect(isOnScreen(button)).toBe(true);

    button.parentElement!.setAttribute('inert', '');
    expect(isOnScreen(button)).toBe(false);
    button.parentElement!.removeAttribute('inert');

    expect(isOnScreen(render(button, false))).toBe(false);
    expect(isOnScreen(render(document.createElement('button')))).toBe(false);
  });
});

describe('topDialogContent', () => {
  it('is the content of the active dialog on screen with the highest z-index', () => {
    expect(topDialogContent()).toBeUndefined();
    const lower = dialog(2400);
    const upper = dialog(2410);
    dialog(2500, false);
    render(dialog(2600), false);

    expect(topDialogContent()).toBe(upper);
    upper.parentElement!.remove();
    expect(topDialogContent()).toBe(lower);
  });
});

describe('returnFocus', () => {
  it('focuses the first candidate on screen after the next render', async () => {
    const gone = document.createElement('button');
    const hidden = add('button', document.body, false);
    const button = add('button');

    returnFocus([gone, hidden, button]);
    expect(focusedElement()).toBeUndefined();
    await nextTick();
    expect(focusedElement()).toBe(button);
  });

  it('focuses the topmost dialog where no candidate is on screen, and nothing where there is no dialog', async () => {
    returnFocus([document.createElement('button')]);
    await nextTick();
    expect(focusedElement()).toBeUndefined();

    const content = dialog(2400);
    returnFocus([]);
    await nextTick();
    expect(focusedElement()).toBe(content);
  });

  it('leaves focus on an element on screen outside the closed dialog', async () => {
    const closed = dialog(2400);
    const inside = add('button', closed);
    const outside = add('button');
    const opener = add('button');

    outside.focus();
    returnFocus([opener], closed);
    await nextTick();
    expect(focusedElement()).toBe(outside);

    inside.focus();
    returnFocus([opener], closed);
    await nextTick();
    expect(focusedElement()).toBe(opener);
  });
});

describe('focusWithin', () => {
  it('focuses the first candidate on screen inside the content, or the content itself', () => {
    const content = dialog(2400);
    const outside = add('button');
    const removed = add('button', content);
    removed.remove();
    const inside = add('button', content);

    expect(focusWithin(content, [outside, removed, inside])).toBe(true);
    expect(focusedElement()).toBe(inside);

    expect(focusWithin(content, [outside, removed])).toBe(true);
    expect(focusedElement()).toBe(content);
  });

  it('focuses nothing while the content is missing or not on screen', () => {
    const button = add('button');
    button.focus();
    expect(focusWithin(undefined, [])).toBe(false);
    expect(focusWithin(render(dialog(2400), false), [])).toBe(false);
    expect(focusedElement()).toBe(button);
  });
});
