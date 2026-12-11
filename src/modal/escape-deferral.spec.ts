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
});
