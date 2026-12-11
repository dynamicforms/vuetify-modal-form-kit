import { mount } from '@vue/test-utils';
import { defineComponent, onMounted, onUnmounted } from 'vue';

import { holdEscapeDeferral } from './escape-deferral';
import dialogTracker from './top-modal-tracker';

// a component that holds the deferral while mounted, as <df-modal> does
const Holder = defineComponent({
  setup() {
    let release: (() => void) | undefined;
    onMounted(() => {
      release = holdEscapeDeferral();
    });
    onUnmounted(() => release?.());
    return () => null;
  },
});

function overlay(className = '') {
  const el = document.createElement('div');
  el.className = `v-overlay ${className}`.trim();
  document.body.appendChild(el);
  return el;
}

function macrotask() {
  return new Promise((resolve) => {
    setTimeout(resolve);
  });
}

function key(type: string, key: string, target: EventTarget = document.body) {
  target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true, composed: true }));
}

describe('holdEscapeDeferral', () => {
  const dialog = Symbol('dialog');
  const seen: string[] = [];
  const record = (e: Event) => seen.push(`${e.type}:${(e as KeyboardEvent).key}`);
  const wrappers: { unmount(): void }[] = [];

  function hold() {
    const wrapper = mount(Holder);
    wrappers.push(wrapper);
    return wrapper;
  }

  beforeEach(() => {
    seen.length = 0;
    document.addEventListener('keydown', record);
    document.addEventListener('keyup', record);
  });

  afterEach(async () => {
    document.removeEventListener('keydown', record);
    document.removeEventListener('keyup', record);
    wrappers.splice(0).forEach((w) => w.unmount());
    dialogTracker.remove(dialog);
    document.body.innerHTML = '';
    await macrotask();
  });

  it('holds back Escape while a dialog is open after the holder that started it unmounts', async () => {
    const first = hold();
    hold();
    first.unmount();
    dialogTracker.push(dialog);
    overlay('v-overlay--active');

    key('keydown', 'Escape');
    expect(seen).toEqual([]);
    await macrotask();
    expect(seen).toEqual(['keydown:Escape']);
  });

  it('lets Escape pass once the dialog closes after the holder that started it unmounts', async () => {
    const first = hold();
    hold();
    dialogTracker.push(dialog);
    first.unmount();
    dialogTracker.remove(dialog);
    overlay('v-overlay--active');

    key('keydown', 'Escape');
    expect(seen).toEqual(['keydown:Escape']);
  });

  it('dispatches a held Escape to the element focused inside an open shadow root', async () => {
    hold();
    dialogTracker.push(dialog);
    const host = document.createElement('div');
    document.body.appendChild(host);
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).appendChild(input);
    const received: EventTarget[] = [];
    input.addEventListener('keydown', (e) => received.push(e.target!));
    input.focus();
    overlay('v-overlay--active');

    key('keydown', 'Escape', input);
    expect(received).toEqual([]);
    await macrotask();
    expect(received).toEqual([input]);
  });

  it('dispatches a held Escape at once when another key is pressed, before that key', async () => {
    hold();
    dialogTracker.push(dialog);
    overlay('v-overlay--active');

    key('keydown', 'Escape');
    expect(seen).toEqual([]);
    key('keydown', 'a');
    expect(seen).toEqual(['keydown:Escape', 'keydown:a']);
    await macrotask();
    expect(seen).toEqual(['keydown:Escape', 'keydown:a']);
  });

  it('lets a key behind a held Escape see the text typed before it, not after it', async () => {
    hold();
    dialogTracker.push(dialog);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const values: string[] = [];
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') values.push(input.value);
    });
    overlay('v-overlay--active');

    key('keydown', 'Escape', input);
    input.value = 'a';
    key('keydown', 'Enter', input);
    // the browser inserts text typed after Enter
    input.value = 'ac';
    await macrotask();
    expect(values).toEqual(['a']);
  });

  it('lets a keydown listener prevent the default of a key behind a held Escape', async () => {
    hold();
    dialogTracker.push(dialog);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    // a digit filter
    input.addEventListener('keydown', (e) => {
      if (!/^\d$/.test(e.key)) e.preventDefault();
    });
    overlay('v-overlay--active');

    key('keydown', 'Escape', input);
    const letter = new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true });
    input.dispatchEvent(letter);
    expect(letter.defaultPrevented).toBe(true);
  });

  it('leaves Tab behind a held Escape to the element that had focus when it was pressed', async () => {
    hold();
    dialogTracker.push(dialog);
    const first = document.createElement('input');
    const second = document.createElement('input');
    document.body.append(first, second);
    first.focus();
    const tabs: EventTarget[] = [];
    [first, second].forEach((el) =>
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') tabs.push(e.currentTarget!);
      }),
    );
    overlay('v-overlay--active');

    key('keydown', 'Escape', first);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    first.dispatchEvent(tab);
    // the browser moves focus as the default of Tab
    second.focus();
    await macrotask();
    expect(tabs).toEqual([first]);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('leaves Ctrl+Enter on a link behind a held Escape with its default and modifiers', async () => {
    hold();
    dialogTracker.push(dialog);
    const link = document.createElement('a');
    link.href = '#target';
    document.body.appendChild(link);
    link.focus();
    const clicks: boolean[] = [];
    link.addEventListener('click', (e) => {
      e.preventDefault();
      clicks.push(e.ctrlKey);
    });
    const received: KeyboardEvent[] = [];
    link.addEventListener('keydown', (e) => received.push(e));
    overlay('v-overlay--active');

    key('keydown', 'Escape', link);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
    link.dispatchEvent(enter);
    await macrotask();
    expect(enter.defaultPrevented).toBe(false);
    expect(received.filter((e) => e.key === 'Enter')).toEqual([enter]);
    expect(clicks).toEqual([]);
  });

  it('holds back Escape as an overlay above the dialog becomes inactive', async () => {
    hold();
    const menu = overlay('v-overlay--active');
    dialogTracker.push(dialog);
    await macrotask();

    menu.classList.remove('v-overlay--active');
    key('keydown', 'Escape');
    expect(seen).toEqual([]);
    await macrotask();
    expect(seen).toEqual(['keydown:Escape']);
  });

  it('holds back Escape as an active overlay above the dialog is removed', async () => {
    hold();
    const nested = overlay('v-overlay--active');
    dialogTracker.push(dialog);
    await macrotask();

    nested.remove();
    key('keydown', 'Escape');
    expect(seen).toEqual([]);
    await macrotask();
    expect(seen).toEqual(['keydown:Escape']);
  });

  it('lets Escape pass as a snackbar becomes inactive', async () => {
    hold();
    const snackbar = overlay('v-overlay--active v-snackbar');
    dialogTracker.push(dialog);
    await macrotask();

    snackbar.classList.remove('v-overlay--active');
    key('keydown', 'Escape');
    expect(seen).toEqual(['keydown:Escape']);
  });
});
