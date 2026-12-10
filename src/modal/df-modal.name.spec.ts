import { HtmlString, RenderableValue } from '@dynamicforms/vuetify-inputs';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { createVuetify } from 'vuetify';
import * as vuetifyComponents from 'vuetify/components';

import { modal, ModalView } from '../index';

import { type CloseablePromise } from './api';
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

function mountModal(props: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  return mount(DfModal, { props: { modelValue: true, ...props }, slots, attachTo: host, global: { plugins } });
}

describe('the accessible name of <df-modal>', () => {
  it('is the title, through aria-labelledby', async () => {
    const wrapper = mountModal({ title: new RenderableValue('Edit member') });
    await flushPromises();

    const [dialog] = dialogs();
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(dialog.hasAttribute('aria-label')).toBe(false);
    expect(accessibleName(dialog)).toBe('Edit member');

    wrapper.unmount();
  });

  it('is the text of an HTML title', async () => {
    const wrapper = mountModal({ title: new RenderableValue(new HtmlString('<b>Edit</b> member')) });
    await flushPromises();

    expect(accessibleName(dialogs()[0])).toBe('Edit member');

    wrapper.unmount();
  });

  it('is the content of the title slot', async () => {
    const wrapper = mountModal({}, { title: () => h('span', 'Slotted title') });
    await flushPromises();

    expect(accessibleName(dialogs()[0])).toBe('Slotted title');

    wrapper.unmount();
  });

  it('leaves out the icon', async () => {
    const wrapper = mountModal({ title: new RenderableValue('Log in'), icon: 'mdi-login' });
    await flushPromises();

    expect(accessibleName(dialogs()[0])).toBe('Log in');

    wrapper.unmount();
  });

  it('is not given by an empty title', async () => {
    const wrapper = mountModal({ title: new RenderableValue('') });
    await flushPromises();

    const [dialog] = dialogs();
    expect(dialog.hasAttribute('aria-labelledby')).toBe(false);
    expect(dialog.hasAttribute('aria-label')).toBe(false);

    wrapper.unmount();
  });

  it('is ariaLabel where it is set, in place of the title', async () => {
    const wrapper = mountModal({ title: new RenderableValue('Step 2'), ariaLabel: 'Import members, step 2' });
    await flushPromises();

    const [dialog] = dialogs();
    expect(dialog.hasAttribute('aria-labelledby')).toBe(false);
    expect(dialog.getAttribute('aria-label')).toBe('Import members, step 2');

    wrapper.unmount();
  });

  it('follows the title as it is set and cleared', async () => {
    const wrapper = mountModal({ title: new RenderableValue('') });
    await flushPromises();
    expect(dialogs()[0].hasAttribute('aria-labelledby')).toBe(false);

    await wrapper.setProps({ title: new RenderableValue('Now named') });
    await flushPromises();
    expect(accessibleName(dialogs()[0])).toBe('Now named');

    wrapper.unmount();
  });

  it('is ariaLabel only where it is not blank, the title otherwise', async () => {
    const wrapper = mountModal({ title: new RenderableValue('Edit member'), ariaLabel: '   ' });
    await flushPromises();

    const [dialog] = dialogs();
    expect(dialog.hasAttribute('aria-label')).toBe(false);
    expect(accessibleName(dialog)).toBe('Edit member');

    wrapper.unmount();
  });

  // a parent that passes the title slot only while `withSlot` is true
  function mountWithTitleSlot(shown: boolean) {
    const withSlot = ref(shown);
    // one title object: a new one on every render would recompute the name whatever the slots
    const title = new RenderableValue('');
    const Parent = defineComponent({
      setup: () => () =>
        h(DfModal, { modelValue: true, title }, withSlot.value ? { title: () => h('span', 'Slotted title') } : {}),
    });
    return { wrapper: mount(Parent, { attachTo: host, global: { plugins } }), withSlot };
  }

  it('follows a title slot added after mount', async () => {
    const { wrapper, withSlot } = mountWithTitleSlot(false);
    await flushPromises();
    expect(dialogs()[0].hasAttribute('aria-labelledby')).toBe(false);

    withSlot.value = true;
    await flushPromises();
    expect(accessibleName(dialogs()[0])).toBe('Slotted title');

    wrapper.unmount();
  });

  it('follows a title slot removed after mount', async () => {
    const { wrapper, withSlot } = mountWithTitleSlot(true);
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
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(dialogs().map(accessibleName).sort()).toEqual(['First', 'Second']);

    wrapper.unmount();
  });
});

describe('the accessible name of a dialog of the modal service', () => {
  const open: CloseablePromise<string>[] = [];
  afterEach(async () => {
    open.splice(0).forEach((dialog) => dialog.close('close'));
    await flushPromises();
  });

  function mountView() {
    return mount(ModalView, { attachTo: host, global: { plugins } });
  }

  it('is the title of modal.message()', async () => {
    const wrapper = mountView();
    open.push(modal.message('Filter syntax', 'Type a word to search'));
    await flushPromises();

    expect(accessibleName(dialogs()[0])).toBe('Filter syntax');

    wrapper.unmount();
  });

  it('is the ariaLabel option, and follows props.ariaLabel', async () => {
    const wrapper = mountView();
    const dialog = modal.yesNo('', 'Delete the member?', { ariaLabel: 'Confirm delete' });
    open.push(dialog);
    await flushPromises();

    expect(dialogs()[0].getAttribute('aria-label')).toBe('Confirm delete');

    dialog.props.ariaLabel = 'Confirm removal';
    await flushPromises();
    expect(dialogs()[0].getAttribute('aria-label')).toBe('Confirm removal');

    wrapper.unmount();
  });
});
