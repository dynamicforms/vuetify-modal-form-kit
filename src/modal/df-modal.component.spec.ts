import {
  AbortEventHandlingException,
  ExecuteAction,
  Field,
  Group,
  SubmitAction,
  ValidationError,
  Validators,
} from '@dynamicforms/vue-forms';
import { Action, RenderableValue } from '@dynamicforms/vuetify-inputs';
import { flushPromises, mount } from '@vue/test-utils';
import { omit } from 'lodash-es';
import { vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createVuetify } from 'vuetify';
import * as vuetifyComponents from 'vuetify/components';

import DfModal from './df-modal.component.vue';
import type { DialogSize, DialogSizeName } from './dialog-size';
import { setDfModalDefaults } from './modal-defaults';
import dialogTracker from './top-modal-tracker';

const stubs = {
  VDialog: {
    props: ['modelValue', 'width', 'fullscreen'],
    template:
      '<div class="dialog" :data-shown="String(modelValue)" :data-width="String(width)"' +
      ' :data-fullscreen="String(fullscreen)"><slot /></div>',
  },
  VCard: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VSheet: {
    props: ['color', 'elevation'],
    template: '<div :data-color="String(color)" :data-elevation="String(elevation)"><slot /></div>',
  },
  VIcon: { template: '<i />' },
  VBtn: { template: '<button><slot /></button>' },
  MessagesWidget: { template: '<span />' },
};

interface ModalProps {
  modelValue: boolean;
  dialogId?: symbol;
  actions?: Action[];
  size?: DialogSizeName;
  color?: string;
}

function mountModal(props: ModalProps) {
  return mount(DfModal, { props, global: { stubs, plugins: [createVuetify()] } });
}

function isShown(wrapper: ReturnType<typeof mountModal>) {
  return wrapper.find('.dialog').attributes('data-shown') === 'true';
}

function actionWithSpy(value: Record<string, any>) {
  const action = new Action({ value });
  const spy = vi.fn();
  action.registerAction(
    new ExecuteAction((field, supr, ...params) => {
      spy();
      return supr(field, ...params);
    }),
  );
  return { action, spy };
}

// Vuetify teleports an overlay into .v-overlay-container and orders the ones on screen by the z-index its stack
// hands out. The VDialog stub renders none of that, so the dialog's own overlay is one of the elements built here.
function openOverlay(className: string, zIndex: number) {
  let container = document.querySelector('.v-overlay-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'v-overlay-container';
    document.body.appendChild(container);
  }
  const overlay = document.createElement('div');
  overlay.className = `v-overlay v-overlay--active ${className}`;
  overlay.style.zIndex = String(zIndex);
  container.appendChild(overlay);
  return overlay;
}

// waits past the timers queued when an overlay activates or deactivates: an Escape before them is held back
async function settle() {
  await flushPromises();
  await new Promise((resolve) => {
    setTimeout(resolve);
  });
}

function press(key: string, target?: HTMLElement, init: KeyboardEventInit = {}) {
  (target ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  );
}

describe('DfModal', () => {
  it('follows a dialogId that changes while it stays mounted', async () => {
    const first = Symbol('first');
    const second = Symbol('second');
    dialogTracker.push(first);

    const wrapper = mountModal({ modelValue: true, dialogId: first });
    expect(isShown(wrapper)).toBe(true);

    // <modal-view> keeps one <df-modal> alive and swaps dialogId when the next dialog becomes the top one
    dialogTracker.push(second);
    await wrapper.setProps({ dialogId: second });
    expect(isShown(wrapper)).toBe(true);

    // the dialog underneath the top one is suspended, not closed
    await wrapper.setProps({ dialogId: first });
    expect(isShown(wrapper)).toBe(false);

    dialogTracker.remove(second);
    dialogTracker.remove(first);
    wrapper.unmount();
  });

  it('re-emits a close that comes from the dialog itself and drops it off the stack', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    // no dialogId: a template-driven dialog, the one whose stack entry <df-modal> owns
    const wrapper = mountModal({ modelValue: true });
    expect(isShown(wrapper)).toBe(true);

    wrapper.findComponent(stubs.VDialog).vm.$emit('update:model-value', false);
    await nextTick();

    expect(wrapper.emitted('update:model-value')).toEqual([[false]]);
    expect(dialogTracker.currentRef.value).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();

    wrapper.unmount();
    warn.mockRestore();
    error.mockRestore();
  });

  it('leaves an api-owned dialog on the stack when it unmounts', () => {
    // api.ts owns the entry it pushed, along with the modalDefinitions entry and the promise that go with it
    const dialogId = Symbol('api');
    dialogTracker.push(dialogId);

    mountModal({ modelValue: true, dialogId }).unmount();

    expect(dialogTracker.currentRef.value).toBe(dialogId);
    dialogTracker.remove(dialogId);
  });

  it('takes the template dialog it pushed off the stack when it unmounts', () => {
    const wrapper = mountModal({ modelValue: true });
    expect(dialogTracker.currentRef.value).not.toBeNull();

    wrapper.unmount();
    expect(dialogTracker.currentRef.value).toBeNull();
  });

  describe('size', () => {
    const viewport = window.innerWidth;

    afterEach(() => {
      window.innerWidth = viewport;
    });

    // useDisplay() reads window.innerWidth when the plugin is created, so the viewport is set before the mount
    function mountAtViewport(width: number, size?: DialogSizeName) {
      window.innerWidth = width;
      return mountModal({ modelValue: true, size });
    }

    function dialog(wrapper: ReturnType<typeof mountModal>) {
      const attrs = wrapper.find('.dialog').attributes();
      return { width: attrs['data-width'], fullscreen: attrs['data-fullscreen'] };
    }

    it.each([
      ['small', 800, '400'],
      ['medium', 1000, '600'],
      ['large', 1400, '800'],
      ['x-large', 2000, '1140'],
    ] as [DialogSize, number, string][])(
      'takes its width from the size where the viewport carries it',
      (size, viewportWidth, width) => {
        const wrapper = mountAtViewport(viewportWidth, size);
        expect(dialog(wrapper)).toEqual({ width, fullscreen: 'false' });
        wrapper.unmount();
      },
    );

    it.each([
      ['small', 500],
      ['medium', 800],
      ['large', 1000],
      ['x-large', 1400],
    ] as [DialogSize, number][])('goes fullscreen below the breakpoint its size names', (size, viewportWidth) => {
      const wrapper = mountAtViewport(viewportWidth, size);
      expect(dialog(wrapper)).toEqual({ width: 'unset', fullscreen: 'true' });
      wrapper.unmount();
    });

    it('takes a shorter name for a size', () => {
      const wrapper = mountAtViewport(1400, 'modal-lg');
      expect(dialog(wrapper)).toEqual({ width: '800', fullscreen: 'false' });
      wrapper.unmount();
    });

    it("leaves the width to the content at 'default', whatever the viewport", () => {
      const wide = mountAtViewport(2000);
      expect(dialog(wide)).toEqual({ width: 'unset', fullscreen: 'false' });
      wide.unmount();

      const narrow = mountAtViewport(400);
      expect(dialog(narrow)).toEqual({ width: 'unset', fullscreen: 'false' });
      narrow.unmount();
    });
  });

  describe('the close button', () => {
    it('carries none for a dialog that states no way of rejecting itself', () => {
      const wrapper = mountModal({ modelValue: true });
      expect(wrapper.find('button').exists()).toBe(false);
      wrapper.unmount();
    });

    it('carries none where the only reject action is one the keyboard cannot reach', () => {
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      reject.action.access = 'disabled';
      const wrapper = mountModal({ modelValue: true, actions: [reject.action] });

      expect(wrapper.find('button').exists()).toBe(false);
      wrapper.unmount();
    });

    it('carries one for the action Escape reaches', () => {
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, actions: [reject.action] });

      expect(wrapper.find('button').exists()).toBe(true);
      wrapper.unmount();
    });

    it('runs that action when clicked, as the keystroke would', async () => {
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId: Symbol('api'), actions: [reject.action] });

      await wrapper.find('button').trigger('click');

      // the action settles the dialog through whatever owns it; the component states nothing itself
      expect(reject.spy).toHaveBeenCalledTimes(1);
      expect(wrapper.emitted('update:model-value')).toBeUndefined();
      wrapper.unmount();
    });
  });

  describe('keyboard shortcuts', () => {
    let dialogId: symbol;

    beforeEach(() => {
      dialogId = Symbol('kbd');
      dialogTracker.push(dialogId);
    });

    afterEach(async () => {
      dialogTracker.remove(dialogId);
      document.querySelector('.v-overlay-container')?.remove();
      // an Escape held back by a test reaches no later one
      await settle();
    });

    it('executes the defaultConfirm action on Enter and the defaultReject one on Esc', async () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });

      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action, reject.action] });

      press('Enter');
      expect(confirm.spy).toHaveBeenCalledTimes(1);
      await flushPromises();

      press('Escape');
      expect(reject.spy).toHaveBeenCalledTimes(1);

      wrapper.unmount();
    });

    it('leaves Enter alone inside a textarea', () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action] });

      const textarea = document.createElement('textarea');
      document.body.appendChild(textarea);
      press('Enter', textarea);
      textarea.remove();

      expect(confirm.spy).not.toHaveBeenCalled();
      wrapper.unmount();
    });

    it('leaves Enter to a focused button or link inside a dialog', () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action] });

      const controls = [
        '<button type="button"><span class="label">Menu</span></button>',
        '<a href="#here">Link</a>',
        '<div role="button" tabindex="0">Toggle</div>',
      ];
      for (const html of controls) {
        const host = document.createElement('div');
        host.className = 'df-modal';
        host.innerHTML = html;
        document.body.appendChild(host);
        const control = host.firstElementChild as HTMLElement;
        press('Enter', (control.querySelector('.label') as HTMLElement | null) ?? control);
        host.remove();
      }

      expect(confirm.spy).not.toHaveBeenCalled();

      // a button behind the dialog, such as the one that opened it, does not take Enter from the dialog
      const opener = document.createElement('button');
      document.body.appendChild(opener);
      press('Enter', opener);
      opener.remove();
      expect(confirm.spy).toHaveBeenCalledTimes(1);
      wrapper.unmount();
    });

    it('runs the confirm action on Enter in a text field that opens a picker or a menu', () => {
      for (const popup of ['dialog', 'menu']) {
        const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
        const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action] });
        const host = document.createElement('div');
        host.className = 'df-modal';
        host.innerHTML = `<input type="text" role="combobox" aria-haspopup="${popup}">`;
        document.body.appendChild(host);
        press('Enter', host.firstElementChild as HTMLElement);
        host.remove();

        expect(confirm.spy).toHaveBeenCalledTimes(1);
        wrapper.unmount();
      }
    });

    it('ignores Enter and Escape while an input method composes text', () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action, reject.action] });

      const input = document.createElement('input');
      document.body.appendChild(input);
      press('Enter', input, { isComposing: true });
      press('Escape', input, { isComposing: true });
      press('Enter', input, { keyCode: 229 });
      press('Escape', input, { keyCode: 229 });
      input.remove();

      expect(confirm.spy).not.toHaveBeenCalled();
      expect(reject.spy).not.toHaveBeenCalled();
      wrapper.unmount();
    });

    it('does not reach an action the user could not click', () => {
      const disabled = actionWithSpy({ label: 'Save', defaultConfirm: true });
      disabled.action.access = 'disabled';
      const hidden = actionWithSpy({ label: 'Cancel', defaultReject: true });
      hidden.action.visibility = 'hidden';
      // <df-actions> draws an INVISIBLE action with `visibility: hidden`: it holds its space and takes no click,
      // so the keyboard does not reach it either.
      const invisible = actionWithSpy({ label: 'Close', defaultReject: true });
      invisible.action.visibility = 'invisible';

      const wrapper = mountModal({
        modelValue: true,
        dialogId,
        actions: [disabled.action, hidden.action, invisible.action],
      });

      press('Enter');
      press('Escape');

      expect(disabled.spy).not.toHaveBeenCalled();
      expect(hidden.spy).not.toHaveBeenCalled();
      expect(invisible.spy).not.toHaveBeenCalled();
      wrapper.unmount();
    });

    it('leaves the keystroke to a non-persistent overlay open above the dialog', async () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action, reject.action] });

      openOverlay('df-modal', 2000);
      // a <df-select> menu open inside the dialog: VOverlay closes it on Escape without calling preventDefault()
      const menu = openOverlay('v-menu', 2010);
      await settle();

      press('Escape');
      press('Enter');
      expect(reject.spy).not.toHaveBeenCalled();
      expect(confirm.spy).not.toHaveBeenCalled();

      // the menu is gone, so the next Escape is the dialog's own
      menu.remove();
      await settle();
      press('Escape');
      await flushPromises();
      press('Enter');
      expect(reject.spy).toHaveBeenCalledTimes(1);
      expect(confirm.spy).toHaveBeenCalledTimes(1);

      wrapper.unmount();
    });

    it('marks its own overlay, which is what tells it apart from one opened above it', async () => {
      // Every other case here stubs <v-dialog>, so nothing else asserts that the marker the overlay scan looks
      // for reaches the rendered overlay at all. Without it the scan finds no overlay of the dialog's own and
      // answers the keyboard whatever stands above it.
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
      const host = document.createElement('div');
      document.body.appendChild(host);

      const wrapper = mount(DfModal, {
        props: { modelValue: true, dialogId },
        attachTo: host,
        global: {
          plugins: [createVuetify({ components: vuetifyComponents })],
          stubs: { MessagesWidget: { template: '<span />' } },
        },
      });
      await nextTick();

      const overlay = document.querySelector<HTMLElement>('.v-overlay-container .v-overlay--active.df-modal');
      expect(overlay).not.toBeNull();
      // the stack hands out the index the scan compares
      expect(Number.parseFloat(overlay!.style.zIndex)).toBeGreaterThan(0);

      wrapper.unmount();
      host.remove();
    });

    it('leaves Escape to an overlay a listener on the way closes before the key reaches the document', async () => {
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [reject.action] });

      openOverlay('df-modal', 2000);
      const menu = openOverlay('v-menu', 2010);
      // a select closes its menu on its input's keydown, and the menu leaves the DOM before the document sees the key
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.addEventListener('keydown', () => menu.remove());
      await settle();

      press('Escape', input);
      expect(reject.spy).not.toHaveBeenCalled();

      await settle();
      press('Escape', input);
      expect(reject.spy).toHaveBeenCalledTimes(1);

      input.remove();
      wrapper.unmount();
    });

    it('leaves Enter to an overlay that a listener on the way opens', () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action] });

      openOverlay('df-modal', 2000);
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.addEventListener('keydown', () => openOverlay('v-menu', 2010), { once: true });

      press('Enter', input);
      expect(confirm.spy).not.toHaveBeenCalled();

      input.remove();
      wrapper.unmount();
    });

    it('ignores a key whose default was prevented, except Escape from a contenteditable element', () => {
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [reject.action] });
      const input = document.createElement('input');
      // ProseMirror prevents the default of every Escape typed into it
      const editor = document.createElement('div');
      editor.contentEditable = 'true';
      // jsdom does not implement isContentEditable
      Object.defineProperty(editor, 'isContentEditable', { value: true });
      document.body.append(input, editor);
      for (const el of [input, editor]) el.addEventListener('keydown', (e) => e.preventDefault());

      press('Escape', input);
      expect(reject.spy).not.toHaveBeenCalled();

      press('Escape', editor);
      expect(reject.spy).toHaveBeenCalledTimes(1);

      input.remove();
      editor.remove();
      wrapper.unmount();
    });

    it('answers the keyboard under a snackbar, which takes no keystroke', async () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action, reject.action] });

      openOverlay('df-modal', 2000);
      // Vuetify raises a snackbar's z-index above the dialog and keeps it out of the stack that orders the rest
      openOverlay('v-snackbar', 2010);
      await settle();

      press('Escape');
      await flushPromises();
      press('Enter');
      expect(reject.spy).toHaveBeenCalledTimes(1);
      expect(confirm.spy).toHaveBeenCalledTimes(1);

      wrapper.unmount();
    });

    it('leaves Escape to a tooltip above the dialog and answers Enter under it', async () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [confirm.action, reject.action] });

      openOverlay('df-modal', 2000);
      // Vuetify closes a tooltip on Escape
      const tooltip = openOverlay('v-tooltip', 2020);
      await settle();

      press('Escape');
      press('Enter');
      expect(reject.spy).not.toHaveBeenCalled();
      expect(confirm.spy).toHaveBeenCalledTimes(1);

      tooltip.remove();
      await settle();
      press('Escape');
      expect(reject.spy).toHaveBeenCalledTimes(1);

      wrapper.unmount();
    });

    it('does not reach an action inside a disabled container', () => {
      const inner = actionWithSpy({ label: 'Save', defaultConfirm: true });
      // the action itself is untouched: what makes it unreachable is the section above it
      const section = new Group({ save: inner.action });
      section.access = 'disabled';
      expect(inner.action.enabled).toBe(true);

      const wrapper = mountModal({ modelValue: true, dialogId, actions: [inner.action] });

      press('Enter');
      expect(inner.spy).not.toHaveBeenCalled();
      wrapper.unmount();
    });

    it('does not reach an action a handler refuses through canExecute()', async () => {
      const save = new Action({ value: { label: 'Save', defaultConfirm: true } });
      const form: Group = new Group({ name: new Field({ value: '', validators: [new Validators.Required()] }), save });
      save.registerAction(new SubmitAction(form, vi.fn(), { invalid: 'disable' }));
      const execute = vi.spyOn(save, 'execute');
      await flushPromises();
      expect(save.executable).toBe(false);

      const wrapper = mountModal({ modelValue: true, dialogId, actions: [save] });

      press('Enter');
      expect(execute).not.toHaveBeenCalled();
      wrapper.unmount();
    });

    it('starts one run while a handler has yet to settle', async () => {
      const action = new Action({ value: { label: 'Save', defaultConfirm: true } });
      let release: () => void = () => {};
      const spy = vi.fn();
      action.registerAction(
        new ExecuteAction(() => {
          spy();
          return new Promise<void>((resolve) => {
            release = resolve;
          });
        }),
      );

      const wrapper = mountModal({ modelValue: true, dialogId, actions: [action] });

      press('Enter');
      await nextTick();
      press('Enter');
      expect(spy).toHaveBeenCalledTimes(1);

      release();
      await nextTick();
      wrapper.unmount();
    });

    it('takes the other actions out of reach while one runs, and keeps the close button, disabled', async () => {
      let release: () => void = () => {};
      const save = new Action({ value: { label: 'Save' } });
      save.registerAction(new ExecuteAction(() => new Promise<void>((resolve) => (release = resolve))));
      const confirm = actionWithSpy({ label: 'Other', defaultConfirm: true });
      const reject = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const wrapper = mountModal({ modelValue: true, dialogId, actions: [save, confirm.action, reject.action] });

      save.execute();
      await nextTick();
      expect(confirm.action.executable).toBe(false);
      expect(reject.action.executable).toBe(false);
      expect(wrapper.find('button').attributes('disabled')).toBeDefined();
      press('Enter');
      press('Escape');
      await wrapper.find('button').trigger('click');
      expect(confirm.spy).not.toHaveBeenCalled();
      expect(reject.spy).not.toHaveBeenCalled();

      release();
      await flushPromises();
      expect(confirm.action.executable).toBe(true);
      expect(reject.action.executable).toBe(true);
      expect(wrapper.find('button').attributes('disabled')).toBeUndefined();
      press('Escape');
      expect(reject.spy).toHaveBeenCalledTimes(1);
      await flushPromises();

      // unmounted, the dialog no longer holds its actions
      save.execute();
      wrapper.unmount();
      expect(reject.action.executable).toBe(true);
      release();
      await flushPromises();
    });

    it('lets a dialog opened above one whose action runs execute an action the two share', async () => {
      let release: () => void = () => {};
      const save = new Action({ value: { label: 'Save' } });
      save.registerAction(new ExecuteAction(() => new Promise<void>((resolve) => (release = resolve))));
      const cancel = actionWithSpy({ label: 'Cancel', defaultReject: true });
      const below = mountModal({ modelValue: true, actions: [save, cancel.action] });
      save.execute();
      await nextTick();
      expect(cancel.action.executable).toBe(false);

      const yes = new Action({ value: { label: 'Yes', defaultConfirm: true } });
      const above = mountModal({ modelValue: true, actions: [yes, cancel.action] });
      await nextTick();
      expect(cancel.action.executable).toBe(true);
      press('Escape');
      expect(cancel.spy).toHaveBeenCalledTimes(1);

      above.unmount();
      await nextTick();
      expect(cancel.action.executable).toBe(false);
      release();
      await flushPromises();
      expect(cancel.action.executable).toBe(true);
      below.unmount();
    });

    it('registers nothing on its actions in a server render, which never unmounts it', async () => {
      const cancel = new Action({ value: { label: 'Cancel', defaultReject: true } });
      const register = vi.spyOn(cancel, 'registerAction');
      const app = createSSRApp({ render: () => h(DfModal, { modelValue: false, actions: [cancel] }) });
      app.use(createVuetify({ components: vuetifyComponents }));
      await renderToString(app);
      expect(register).not.toHaveBeenCalled();
    });

    it('routes a failing handler to the app error handler instead of leaving a rejection unhandled', async () => {
      const failure = new Error('handler blew up');
      const action = new Action({ value: { label: 'Save', defaultConfirm: true } });
      action.registerAction(
        new ExecuteAction(() => {
          throw failure;
        }),
      );

      const errorHandler = vi.fn();
      const wrapper = mount(DfModal, {
        props: { modelValue: true, dialogId, actions: [action] },
        global: { stubs, plugins: [createVuetify()], config: { errorHandler } },
      });

      press('Enter');
      await nextTick();
      await nextTick();

      expect(errorHandler).toHaveBeenCalledWith(failure, expect.anything(), 'df-modal keyboard shortcut');
      wrapper.unmount();
    });

    it('reports a failing handler on the console where the app declares no error handler', async () => {
      const failure = new Error('handler blew up');
      const action = new Action({ value: { label: 'Save', defaultConfirm: true } });
      action.registerAction(
        new ExecuteAction(() => {
          throw failure;
        }),
      );
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});

      const wrapper = mountModal({ modelValue: true, dialogId, actions: [action] });

      press('Enter');
      await nextTick();
      await nextTick();

      expect(error).toHaveBeenCalledWith(failure);
      error.mockRestore();
      wrapper.unmount();
    });

    it('reports nothing where an asynchronous handler ends the chain', async () => {
      const action = new Action({ value: { label: 'Save', defaultConfirm: true } });
      const spy = vi.fn();
      action.registerAction(
        new ExecuteAction(async () => {
          spy();
          throw new AbortEventHandlingException('not this time');
        }),
      );

      const errorHandler = vi.fn();
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const wrapper = mount(DfModal, {
        props: { modelValue: true, dialogId, actions: [action] },
        global: { stubs, plugins: [createVuetify()], config: { errorHandler } },
      });

      press('Enter');
      await nextTick();
      await nextTick();

      expect(spy).toHaveBeenCalledTimes(1);
      // execute() answers with the abort instead of rejecting with it, so the catch branch never sees it
      expect(errorHandler).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();

      error.mockRestore();
      wrapper.unmount();
    });

    it('stops listening once unmounted', () => {
      const confirm = actionWithSpy({ label: 'Save', defaultConfirm: true });
      mountModal({ modelValue: true, dialogId, actions: [confirm.action] }).unmount();

      press('Enter');
      expect(confirm.spy).not.toHaveBeenCalled();
    });
  });

  describe('title', () => {
    function mountWithMessages(props: ModalProps & { title?: RenderableValue }) {
      return mount(DfModal, { props, global: { stubs: omit(stubs, 'MessagesWidget'), plugins: [createVuetify()] } });
    }

    it('renders the title bar without text where no title is set', () => {
      const wrapper = mountWithMessages({ modelValue: true });

      expect(wrapper.findComponent(stubs.VSheet).text()).toBe('');

      wrapper.unmount();
    });

    it('renders the title text', () => {
      const wrapper = mountWithMessages({ modelValue: true, title: new RenderableValue('Edit member') });

      expect(wrapper.findComponent(stubs.VSheet).text()).toContain('Edit member');

      wrapper.unmount();
    });
  });

  describe('title bar color', () => {
    afterEach(() => {
      setDfModalDefaults({ titleColor: undefined });
    });

    function titleSheet(wrapper: ReturnType<typeof mountModal>) {
      return wrapper.findComponent(stubs.VSheet);
    }

    it('carries no color and no elevation where neither the prop nor the global default is set', () => {
      const wrapper = mountModal({ modelValue: true });

      expect(titleSheet(wrapper).attributes('data-color')).toBe('undefined');
      expect(titleSheet(wrapper).attributes('data-elevation')).toBe('0');

      wrapper.unmount();
    });

    it('falls back to the global default where the prop is unset', () => {
      setDfModalDefaults({ titleColor: 'primary' });
      const wrapper = mountModal({ modelValue: true });

      expect(titleSheet(wrapper).attributes('data-color')).toBe('primary');
      expect(titleSheet(wrapper).attributes('data-elevation')).toBe('4');

      wrapper.unmount();
    });

    it('takes the prop over the global default', () => {
      setDfModalDefaults({ titleColor: 'primary' });
      const wrapper = mountModal({ modelValue: true, color: 'secondary' });

      expect(titleSheet(wrapper).attributes('data-color')).toBe('secondary');
      expect(titleSheet(wrapper).attributes('data-elevation')).toBe('4');

      wrapper.unmount();
    });
  });
});

describe('the errors of the form', () => {
  const errorStubs = {
    ...stubs,
    DfInputHint: { props: ['errors'], template: '<div class="hint">{{ errors.map((e) => e.detail).join(";") }}</div>' },
  };

  it("draws the form's own errors, not its members', and follows them", async () => {
    const name = new Field({ value: '' });
    const form = new Group({ name });
    name.errors = [new ValidationError('taken', {}, 'Name is taken', 'server')];
    const wrapper = mount(DfModal, {
      props: { modelValue: true, formControl: form },
      global: { stubs: errorStubs, plugins: [createVuetify()] },
    });
    expect(wrapper.find('.hint').exists()).toBe(false);

    form.errors = [new ValidationError('conflict', {}, 'Saved by someone else', 'server')];
    await nextTick();
    expect(wrapper.find('.hint').text()).toBe('Saved by someone else');

    form.errors = [];
    await nextTick();
    expect(wrapper.find('.hint').exists()).toBe(false);
    wrapper.unmount();
  });

  it('draws an error of the application once the form is touched, as the inputs do', async () => {
    const form = new Group({ name: new Field({ value: '' }) });
    form.errors = [new ValidationError('mismatch', {}, 'The passwords differ')];
    const wrapper = mount(DfModal, {
      props: { modelValue: true, formControl: form },
      global: { stubs: errorStubs, plugins: [createVuetify()] },
    });
    expect(wrapper.find('.hint').exists()).toBe(false);

    form.touched = true;
    await nextTick();
    expect(wrapper.find('.hint').text()).toBe('The passwords differ');
    wrapper.unmount();
  });

  it('draws the errors slot in their place', () => {
    const form = new Group({ name: new Field({ value: '' }) });
    form.errors = [new ValidationError('conflict', {}, 'Saved by someone else', 'server')];
    const wrapper = mount(DfModal, {
      props: { modelValue: true, formControl: form },
      slots: { errors: '<template #errors="{ errors }"><p class="own">{{ errors.length }}</p></template>' },
      global: { stubs: errorStubs, plugins: [createVuetify()] },
    });

    expect(wrapper.find('.own').text()).toBe('1');
    expect(wrapper.find('.hint').exists()).toBe(false);
    wrapper.unmount();
  });
});
