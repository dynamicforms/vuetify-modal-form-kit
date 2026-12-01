import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { createVuetify } from 'vuetify';

import DfModal from './df-modal.component.vue';
import { focusedElement, untrackPointer } from './dialog-focus';
import dialogTracker from './top-modal-tracker';

// a v-dialog that keeps its content while shown or eager, hidden by `display: none` while not shown
const VDialog = defineComponent({
  props: { modelValue: Boolean, eager: Boolean },
  emits: ['after-enter'],
  setup(props, { expose, slots }) {
    const contentEl = ref<HTMLElement>();
    expose({ contentEl });
    return () =>
      h('div', { class: 'dialog', 'data-eager': String(props.eager) }, [
        props.modelValue || props.eager
          ? h(
              'div',
              { ref: contentEl, class: 'content', tabindex: -1, style: props.modelValue ? {} : { display: 'none' } },
              slots.default?.(),
            )
          : null,
      ]);
  },
});

const stubs = {
  VDialog,
  VCard: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VSheet: { template: '<div><slot /></div>' },
  VIcon: { template: '<i />' },
  VBtn: { template: '<button><slot /></button>' },
  MessagesWidget: { template: '<span />' },
};

// jsdom lays nothing out: an element is rendered unless it or an ancestor is hidden, or layout is switched off
let layout = true;
const getClientRects = HTMLElement.prototype.getClientRects;
beforeAll(() => {
  HTMLElement.prototype.getClientRects = function rects(this: HTMLElement) {
    const hidden = !layout || this.closest('[style*="display: none"]');
    return (hidden ? [] : [new DOMRect(0, 0, 10, 10)]) as unknown as DOMRectList;
  };
});
afterAll(() => {
  HTMLElement.prototype.getClientRects = getClientRects;
});

let host: HTMLElement;
beforeEach(() => {
  layout = true;
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  untrackPointer();
  document.body.innerHTML = '';
});

function pageButton(text: string) {
  const button = document.createElement('button');
  button.textContent = text;
  document.body.appendChild(button);
  return button;
}

// a df-modal whose body holds the buttons named in `buttons`
function mountModal(props: { modelValue: boolean; dialogId?: symbol }, buttons = ref(['first', 'second'])) {
  return mount(DfModal, {
    props,
    slots: { body: () => buttons.value.map((name) => h('button', { key: name, class: name }, name)) },
    attachTo: host,
    global: { stubs, plugins: [createVuetify()] },
  });
}

const content = () => document.querySelector<HTMLElement>('.content')!;
const button = (name: string) => document.querySelector<HTMLElement>(`.content .${name}`)!;

describe('DfModal focus', () => {
  it('tracks pointer presses while at least one instance is mounted', () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');
    const pointerListeners = (spy: typeof addSpy) => spy.mock.calls.filter(([type]) => type === 'pointerdown');
    const first = mountModal({ modelValue: false });
    const second = mountModal({ modelValue: false });
    expect(pointerListeners(addSpy)).toHaveLength(1);

    first.unmount();
    expect(pointerListeners(removeSpy)).toHaveLength(0);
    second.unmount();
    expect(pointerListeners(removeSpy)).toEqual(pointerListeners(addSpy));

    const third = mountModal({ modelValue: false });
    expect(pointerListeners(addSpy)).toHaveLength(2);
    third.unmount();
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('returns focus to the element focused when it opened', async () => {
    const opener = pageButton('open');
    opener.focus();
    const wrapper = mountModal({ modelValue: false });
    await wrapper.setProps({ modelValue: true });
    button('first').focus();

    await wrapper.setProps({ modelValue: false });
    await nextTick();
    expect(focusedElement()).toBe(opener);
    wrapper.unmount();
  });

  it('returns focus to the element pressed with a pointer, which a click did not focus', async () => {
    const wrapper = mountModal({ modelValue: false });
    const opener = pageButton('open');
    opener.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await wrapper.setProps({ modelValue: true });

    await wrapper.setProps({ modelValue: false });
    await nextTick();
    expect(focusedElement()).toBe(opener);
    wrapper.unmount();
  });

  it('keeps its content mounted while covered and focuses the same element when shown again', async () => {
    const buttons = ref(['first', 'second']);
    const wrapper = mountModal({ modelValue: true }, buttons);
    const second = button('second');
    second.focus();

    const above = Symbol('above');
    dialogTracker.push(above);
    await nextTick();
    expect(wrapper.find('.dialog').attributes('data-eager')).toBe('true');
    expect(second.isConnected).toBe(true);
    buttons.value = ['second', 'first'];
    document.body.focus();

    dialogTracker.remove(above);
    await nextTick();
    await nextTick();
    expect(focusedElement()).toBe(second);

    await wrapper.setProps({ modelValue: false });
    expect(wrapper.find('.dialog').attributes('data-eager')).toBe('false');
    wrapper.unmount();
  });

  it('focuses its content when shown again where the element focused in it is gone', async () => {
    const buttons = ref(['first', 'second']);
    const wrapper = mountModal({ modelValue: true }, buttons);
    button('second').focus();

    const above = Symbol('above');
    dialogTracker.push(above);
    await nextTick();
    buttons.value = ['first'];

    dialogTracker.remove(above);
    await nextTick();
    await nextTick();
    expect(focusedElement()).toBe(content());
    await wrapper.setProps({ modelValue: false });
    wrapper.unmount();
  });

  it('focuses the element once the dialog has entered where its content is not on screen before', async () => {
    const wrapper = mountModal({ modelValue: true });
    const first = button('first');
    first.focus();

    const above = Symbol('above');
    dialogTracker.push(above);
    await nextTick();
    pageButton('above').focus();
    layout = false;
    dialogTracker.remove(above);
    await nextTick();
    await nextTick();
    expect(focusedElement()).not.toBe(first);

    layout = true;
    wrapper.findComponent(VDialog).vm.$emit('after-enter');
    expect(focusedElement()).toBe(first);

    // a later entry focuses nothing of its own
    pageButton('elsewhere').focus();
    wrapper.findComponent(VDialog).vm.$emit('after-enter');
    expect(focusedElement()).not.toBe(first);
    await wrapper.setProps({ modelValue: false });
    wrapper.unmount();
  });

  it('as the view of dialogs from code, focuses a dialog taking the place of another and returns to it', async () => {
    const opener = pageButton('open');
    opener.focus();
    const lower = Symbol('lower');
    dialogTracker.push(lower);
    const buttons = ref(['first', 'second']);
    const wrapper = mountModal({ modelValue: true, dialogId: lower }, buttons);
    button('first').focus();

    // the view renders the body anew for each dialog: the focused button goes
    const upper = Symbol('upper');
    dialogTracker.push(upper);
    buttons.value = ['second'];
    await wrapper.setProps({ dialogId: upper });
    await nextTick();
    expect(focusedElement()).toBe(content());

    buttons.value = ['first', 'second'];
    dialogTracker.remove(upper);
    await wrapper.setProps({ dialogId: lower });
    await nextTick();
    await nextTick();
    expect(focusedElement()).toBe(content());

    // the view unmounts its dialog when the last one closes
    dialogTracker.remove(lower);
    wrapper.unmount();
    await nextTick();
    expect(focusedElement()).toBe(opener);
  });
});
