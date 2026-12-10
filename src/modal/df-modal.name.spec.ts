import { RenderableValue } from '@dynamicforms/vuetify-inputs';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { createVuetify } from 'vuetify';
import * as vuetifyComponents from 'vuetify/components';

import { modal, ModalView } from '../index';

import DfModal from './df-modal.component.vue';

// The real v-dialog: the name goes on the element that carries role="dialog".
const plugins = [createVuetify({ components: vuetifyComponents })];

// jsdom has no visualViewport, which a v-dialog's location strategy reads
beforeAll(() => {
  Object.defineProperty(window, 'visualViewport', {
    value: {
      addEventListener() {},
      removeEventListener() {},
      width: 1280,
      height: 800,
      offsetLeft: 0,
      offsetTop: 0,
      scale: 1,
    },
    configurable: true,
  });
});

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  document.body.innerHTML = '';
});

function dialogs() {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
}

// the text of the elements aria-labelledby names, or the aria-label where there is none
function accessibleName(dialog: HTMLElement) {
  const ids = dialog.getAttribute('aria-labelledby');
  if (!ids) return dialog.getAttribute('aria-label') ?? '';
  return ids
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ');
}

function mountModal(props: Record<string, unknown>) {
  return mount(DfModal, { props: { modelValue: true, ...props }, attachTo: host, global: { plugins } });
}

describe('the accessible name of <df-modal>', () => {
  it('is not given by an empty title', async () => {
    const wrapper = mountModal({ title: new RenderableValue('') });
    await flushPromises();

    const [dialog] = dialogs();
    expect(dialog.hasAttribute('aria-labelledby')).toBe(false);
    expect(dialog.hasAttribute('aria-label')).toBe(false);

    wrapper.unmount();
  });

  it('is ariaLabel in place of the title, unless ariaLabel is blank', async () => {
    const wrapper = mountModal({ title: new RenderableValue('Step 2'), ariaLabel: 'Import members, step 2' });
    await flushPromises();
    expect(dialogs()[0].hasAttribute('aria-labelledby')).toBe(false);
    expect(dialogs()[0].getAttribute('aria-label')).toBe('Import members, step 2');

    await wrapper.setProps({ ariaLabel: '   ' });
    await flushPromises();
    expect(dialogs()[0].hasAttribute('aria-label')).toBe(false);
    expect(accessibleName(dialogs()[0])).toBe('Step 2');

    wrapper.unmount();
  });

  it('follows a title slot added and removed after mount', async () => {
    const withSlot = ref(false);
    // one title object: a new one on every render would recompute the name whatever the slots
    const title = new RenderableValue('');
    const Parent = defineComponent({
      setup: () => () =>
        h(DfModal, { modelValue: true, title }, withSlot.value ? { title: () => h('span', 'Slotted title') } : {}),
    });
    const wrapper = mount(Parent, { attachTo: host, global: { plugins } });
    await flushPromises();
    expect(dialogs()[0].hasAttribute('aria-labelledby')).toBe(false);

    withSlot.value = true;
    await flushPromises();
    expect(accessibleName(dialogs()[0])).toBe('Slotted title');

    withSlot.value = false;
    await flushPromises();
    expect(dialogs()[0].hasAttribute('aria-labelledby')).toBe(false);

    wrapper.unmount();
  });

  it('names each of two dialogs by its own title', async () => {
    const Two = defineComponent({
      setup: () => () => [
        h(DfModal, { modelValue: true, title: new RenderableValue('First') }),
        h(DfModal, { modelValue: true, title: new RenderableValue('Second') }),
      ],
    });
    const wrapper = mount(Two, { attachTo: host, global: { plugins } });
    await flushPromises();

    const ids = dialogs().map((dialog) => dialog.getAttribute('aria-labelledby'));
    expect(new Set(ids).size).toBe(2);
    expect(dialogs().map(accessibleName).sort()).toEqual(['First', 'Second']);

    wrapper.unmount();
  });
});

describe('the accessible name of a dialog of the modal service', () => {
  it('is the title of modal.message()', async () => {
    const wrapper = mount(ModalView, { attachTo: host, global: { plugins } });
    const dialog = modal.message('Filter syntax', 'Type a word to search');
    await flushPromises();

    expect(accessibleName(dialogs()[0])).toBe('Filter syntax');

    dialog.close('close');
    await flushPromises();
    wrapper.unmount();
  });
});
