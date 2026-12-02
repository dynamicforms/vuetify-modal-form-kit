import * as Form from '@dynamicforms/vue-forms';
import { Action, DfActions } from '@dynamicforms/vuetify-inputs';
import { DOMWrapper, flushPromises, mount, VueWrapper } from '@vue/test-utils';
import { type Mock, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { createVuetify } from 'vuetify';

import { modal, ModalView } from '../index';

import { type CloseablePromise, currentModal } from './api';
import DfModal from './df-modal.component.vue';

// The render option that places an action in the title bar of its dialog.
const TITLE_BAR = 'titleBar';

// Every scenario that depends on what an application's handler answers runs once per moment the answer can arrive in
// real use: in the same call, as an already settled promise, on the next macrotask, after the dialog's transitions
// have finished, and as a failure.
type Timing = 'sync' | 'resolved' | 'macrotask' | 'delayed' | 'throws' | 'rejected' | 'rejected later';

const DELAY = 350; // longer than a Vuetify dialog transition (225 ms)
const succeeding: Timing[] = ['sync', 'resolved', 'macrotask', 'delayed'];
const failing: Timing[] = ['throws', 'rejected', 'rejected later'];
const timings: Timing[] = [...succeeding, ...failing];
// the answers still outstanding once the click has been handled
const slow: Timing[] = ['delayed', 'rejected later'];

const pending = new Set<Promise<unknown>>();

function delayed<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise);
  const forget = () => pending.delete(promise);
  promise.then(forget, forget);
  return promise;
}

function respond<T>(timing: Timing, value: T, error = new Error('the server said no')): T | Promise<T> {
  switch (timing) {
    case 'sync':
      return value;
    case 'resolved':
      return Promise.resolve(value);
    case 'macrotask':
      return new Promise((resolve) => {
        setTimeout(() => resolve(value), 0);
      });
    case 'delayed':
      return delayed(
        new Promise((resolve) => {
          setTimeout(() => resolve(value), DELAY);
        }),
      );
    case 'throws':
      throw error;
    case 'rejected':
      return Promise.reject(error);
    default:
      return delayed(
        new Promise((_, reject) => {
          setTimeout(() => reject(error), DELAY);
        }),
      );
  }
}

// waits until an answer given at `timing` has arrived and everything it started has rendered
async function afterResponse() {
  await new Promise((resolve) => {
    setTimeout(resolve, DELAY + 50);
  });
  await Promise.allSettled(pending);
  await flushPromises();
  await flushPromises();
}

// What Vuetify draws is stubbed; <modal-view>, <df-modal> and <df-actions> are the real components. The title bar and
// the actions row are told apart by the class their stubs carry.
const stubs = {
  VDialog: { props: ['modelValue'], template: '<div class="dialog" :data-shown="String(modelValue)"><slot /></div>' },
  VCard: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div class="title-bar"><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div class="actions-row"><slot /></div>' },
  VSheet: { template: '<div><slot /></div>' },
  VIcon: { props: ['icon'], template: '<i :data-icon="icon" />' },
  VBtn: {
    props: ['disabled', 'loading'],
    template: '<button class="action" :disabled="disabled" :data-loading="String(!!loading)"><slot /></button>',
  },
  CachedIcon: { template: '<i />' },
  MessagesWidget: { props: ['message'], template: '<span class="message" />' },
  FormRender: { props: ['layout', 'components'], template: '<div class="form-render" />' },
};

type Wrapper = VueWrapper<any>;

function shown(wrapper: Wrapper) {
  return wrapper.findAll('.dialog').filter((dialog) => dialog.attributes('data-shown') === 'true').length;
}

// a button's name: its text, or its aria-label where it shows no text
function nameOf(button: DOMWrapper<Element>) {
  return button.text() || button.attributes('aria-label') || '';
}

function titleBarButtons(wrapper: Wrapper) {
  return wrapper.find('.title-bar').findAll('button');
}

function rowButtons(wrapper: Wrapper) {
  return wrapper.find('.actions-row').findAll('button');
}

// the title bar button an action is drawn as: named by the action's label in aria-label
function titleButton(wrapper: Wrapper, label: string) {
  const found = titleBarButtons(wrapper).find((b) => b.attributes('aria-label') === label);
  if (!found) throw new Error(`no title bar button "${label}" on screen`);
  return found;
}

// the built-in close button: the title bar button no title bar action is drawn as
function closeButton(wrapper: Wrapper, ...titleLabels: string[]) {
  return titleBarButtons(wrapper).find((b) => !titleLabels.includes(b.attributes('aria-label') ?? ''));
}

function rowButton(wrapper: Wrapper, label: string) {
  const found = rowButtons(wrapper).find((b) => nameOf(b) === label);
  if (!found) throw new Error(`no button "${label}" in the actions row`);
  return found;
}

function press(key: string) {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

function track(dialog: CloseablePromise<string>) {
  const state: { result?: string } = {};
  dialog.then((value) => {
    state.result = value;
  });
  return state;
}

function minimiseAction(handler: () => unknown) {
  const value = { name: 'minimise', label: 'Minimise', icon: 'mdi-window-minimize', [TITLE_BAR]: true };
  const action = new Action({ value });
  action.registerAction(new Form.ExecuteAction(handler));
  return action;
}

function cancelAction(handler: () => unknown = () => undefined) {
  const action = new Action({ value: { name: 'cancel', label: 'Cancel', defaultReject: true } });
  action.registerAction(new Form.ExecuteAction(handler));
  return action;
}

function saveAction(handler: () => unknown = () => undefined) {
  const action = new Action({ value: { name: 'save', label: 'Save', defaultConfirm: true } });
  action.registerAction(new Form.ExecuteAction(handler));
  return action;
}

// <df-actions> leaves the rejection of a clicked action to the application: the handler's own failure is the only
// unhandled rejection a scenario may leave
const unhandled: unknown[] = [];
const collect = (reason: unknown) => {
  unhandled.push(reason);
};
const node = globalThis as unknown as {
  process: {
    on(event: string, listener: (reason: unknown) => void): void;
    off(event: string, listener: (reason: unknown) => void): void;
  };
};

beforeAll(() => {
  node.process.on('unhandledRejection', collect);
});

afterAll(() => {
  node.process.off('unhandledRejection', collect);
});

function checkUnhandled() {
  const unexpected = unhandled.filter(
    (reason) => !(reason instanceof Error && reason.message === 'the server said no'),
  );
  unhandled.length = 0;
  expect(unexpected).toEqual([]);
}

describe('title bar actions of dialogs the modal service opens', () => {
  let errorHandler: Mock<(...args: unknown[]) => void>;
  let view: Wrapper;

  beforeEach(() => {
    errorHandler = vi.fn();
    view = mount(ModalView, {
      attachTo: document.body,
      global: { stubs, plugins: [createVuetify()], config: { errorHandler } },
    });
  });

  afterEach(async () => {
    view.unmount();
    await afterResponse();
    while (currentModal.value) currentModal.value.resolve('cleanup');
    await flushPromises();
    checkUnhandled();
  });

  it('message(): the action is a named title bar button before the close button, not in the row', async () => {
    const minimise = minimiseAction(() => undefined);
    const dialog = modal.message('Report', 'Building the report', { actions: { minimise, cancel: cancelAction() } });
    await flushPromises();

    const minimiseButton = titleButton(view, 'Minimise');
    const close = closeButton(view, 'Minimise');
    expect(close).toBeDefined();
    const inTitleBar = titleBarButtons(view).map((b) => b.element);
    expect(inTitleBar.indexOf(minimiseButton.element)).toBeLessThan(inTitleBar.indexOf(close!.element));

    expect(rowButtons(view).map(nameOf)).toEqual(['Cancel']);
    dialog.close('cleanup');
  });

  it('custom(): a title bar action of the form is drawn in the title bar, not in the row', async () => {
    const minimise = minimiseAction(() => undefined);
    const form = new Form.Group({ minimise, cancel: cancelAction() });
    const Panel = { template: '<div class="panel" />' };
    const dialog = modal.custom('Panel', Panel, {}, { form });
    const state = track(dialog);
    await flushPromises();
    expect(view.find('.panel').exists()).toBe(true);

    expect(rowButtons(view).map(nameOf)).toEqual(['Cancel']);
    await titleButton(view, 'Minimise').trigger('click');
    await afterResponse();
    expect(state.result).toBe('minimise');
  });

  it('custom(): a title bar action given in actions is drawn in the title bar', async () => {
    const minimise = minimiseAction(() => undefined);
    const Panel = { template: '<div class="panel" />' };
    const dialog = modal.custom('Panel', Panel, {}, { actions: { minimise, cancel: cancelAction() } });
    const state = track(dialog);
    await flushPromises();

    expect(rowButtons(view).map(nameOf)).toEqual(['Cancel']);
    await titleButton(view, 'Minimise').trigger('click');
    await afterResponse();
    expect(state.result).toBe('minimise');
  });

  it('the close button runs the defaultReject action, not the title bar action', async () => {
    const minimiseHandler = vi.fn();
    const cancelHandler = vi.fn();
    const dialog = modal.message('Report', 'Building the report', {
      actions: { minimise: minimiseAction(minimiseHandler), cancel: cancelAction(cancelHandler) },
    });
    const state = track(dialog);
    await flushPromises();

    await closeButton(view, 'Minimise')!.trigger('click');
    await afterResponse();

    expect(state.result).toBe('cancel');
    expect(cancelHandler).toHaveBeenCalledTimes(1);
    expect(minimiseHandler).not.toHaveBeenCalled();
  });

  it('Escape runs the defaultReject action only, Enter the defaultConfirm action only', async () => {
    const minimiseHandler = vi.fn();
    const actions = () => ({
      minimise: minimiseAction(minimiseHandler),
      cancel: cancelAction(),
      save: saveAction(),
    });

    const first = track(modal.message('Report', 'Building the report', { actions: actions() }));
    await flushPromises();
    press('Escape');
    await afterResponse();
    expect(first.result).toBe('cancel');

    const second = track(modal.message('Report', 'Building the report', { actions: actions() }));
    await flushPromises();
    press('Enter');
    await afterResponse();
    expect(second.result).toBe('save');

    expect(minimiseHandler).not.toHaveBeenCalled();
  });

  it('Escape does nothing where the title bar action is the only one besides a confirm', async () => {
    const minimiseHandler = vi.fn();
    const dialog = modal.message('Report', 'Building the report', {
      actions: { minimise: minimiseAction(minimiseHandler), save: saveAction() },
    });
    const state = track(dialog);
    await flushPromises();

    press('Escape');
    await afterResponse();
    expect(state.result).toBeUndefined();
    expect(minimiseHandler).not.toHaveBeenCalled();
    dialog.close('cleanup');
  });

  describe.each(timings)('answered %s', (timing) => {
    const fails = failing.includes(timing);

    it('the title bar action settles the dialog with its name, or leaves it open on failure', async () => {
      const minimise = minimiseAction(() => respond(timing, { id: 7 }));
      const cancel = cancelAction();
      const dialog = modal.message('Report', 'Building the report', { actions: { minimise, cancel } });
      const state = track(dialog);
      await flushPromises();

      await titleButton(view, 'Minimise').trigger('click');
      if (slow.includes(timing)) {
        // while it runs, the other actions and the close button are out of reach and the dialog is on screen
        expect(minimise.busy).toBe(true);
        expect(shown(view)).toBe(1);
        expect(rowButton(view, 'Cancel').attributes('disabled')).toBeDefined();
        expect(closeButton(view, 'Minimise')!.attributes('disabled')).toBeDefined();
        press('Escape');
        await flushPromises();
        expect(state.result).toBeUndefined();
      }
      await afterResponse();

      if (fails) {
        expect(state.result).toBeUndefined();
        expect(shown(view)).toBe(1);
        expect(modal.openCount).toBe(1);
        expect(titleButton(view, 'Minimise').attributes('disabled')).toBeUndefined();
        expect(closeButton(view, 'Minimise')!.attributes('disabled')).toBeUndefined();
        press('Escape');
        await afterResponse();
        expect(state.result).toBe('cancel');
      } else {
        expect(state.result).toBe('minimise');
        expect(dialog.payload).toEqual({ id: 7 });
        expect(shown(view)).toBe(0);
        expect(modal.openCount).toBe(0);
      }
    });

    it('while another action runs, the title bar action is out of reach', async () => {
      const minimiseHandler = vi.fn();
      const minimise = minimiseAction(minimiseHandler);
      const save = saveAction(() => respond(timing, 'stored'));
      const dialog = modal.message('Report', 'Store the report?', {
        actions: { minimise, save, cancel: cancelAction() },
      });
      const state = track(dialog);
      await flushPromises();

      await rowButton(view, 'Save').trigger('click');
      if (save.busy) {
        expect(titleButton(view, 'Minimise').attributes('disabled')).toBeDefined();
        expect(minimise.executable).toBe(false);
        await titleButton(view, 'Minimise').trigger('click');
      }
      await afterResponse();
      expect(minimiseHandler).not.toHaveBeenCalled();

      if (fails) {
        expect(state.result).toBeUndefined();
        expect(titleButton(view, 'Minimise').attributes('disabled')).toBeUndefined();
        await titleButton(view, 'Minimise').trigger('click');
        await afterResponse();
        expect(minimiseHandler).toHaveBeenCalledTimes(1);
        expect(state.result).toBe('minimise');
      } else {
        expect(state.result).toBe('save');
        expect(dialog.payload).toBe('stored');
      }
    });
  });
});

describe('title bar actions of a <df-modal> bound with v-model', () => {
  let errorHandler: Mock<(...args: unknown[]) => void>;
  let wrapper: Wrapper | undefined;

  afterEach(async () => {
    wrapper?.unmount();
    wrapper = undefined;
    await afterResponse();
    checkUnhandled();
  });

  // an application's dialog: it closes itself from the handlers, and renders its row actions in the actions slot
  function mountHost(minimiseAnswer: () => unknown, saveAnswer: () => unknown = () => undefined) {
    errorHandler = vi.fn();
    const isOpen = ref(true);
    const results: string[] = [];
    const settle = (result: string) => (answer: unknown) => {
      results.push(result);
      isOpen.value = false;
      return answer;
    };
    const answering = (result: string, answer: () => unknown) => () => {
      const given = answer();
      return given instanceof Promise ? given.then(settle(result)) : settle(result)(given);
    };
    const minimise = minimiseAction(answering('minimise', minimiseAnswer));
    const cancel = cancelAction(() => settle('cancel')(undefined));
    const save = saveAction(answering('save', saveAnswer));
    const rowActions = [cancel, save];
    const Host = defineComponent({
      components: { DfModal, DfActions },
      setup: () => ({ isOpen, actions: [minimise, ...rowActions], rowActions }),
      template:
        '<df-modal v-model="isOpen" :actions="actions">' +
        '<template #body><p class="body">Building the report</p></template>' +
        '<template #actions><df-actions :actions="rowActions" /></template>' +
        '</df-modal>',
    });
    wrapper = mount(Host, {
      attachTo: document.body,
      global: { stubs, plugins: [createVuetify()], config: { errorHandler } },
    });
    return { isOpen, results, minimise, save };
  }

  it('draws the action as a named button in the title bar, before the close button', async () => {
    mountHost(() => undefined);
    await flushPromises();

    const minimiseButton = titleButton(wrapper!, 'Minimise');
    const close = closeButton(wrapper!, 'Minimise');
    expect(close).toBeDefined();
    const inTitleBar = titleBarButtons(wrapper!).map((b) => b.element);
    expect(inTitleBar.indexOf(minimiseButton.element)).toBeLessThan(inTitleBar.indexOf(close!.element));
    expect(rowButtons(wrapper!).map(nameOf)).toEqual(['Cancel', 'Save']);
  });

  it('the close button and Escape run the defaultReject action, not the title bar action', async () => {
    const host = mountHost(() => undefined);
    await flushPromises();

    await closeButton(wrapper!, 'Minimise')!.trigger('click');
    await afterResponse();
    expect(host.results).toEqual(['cancel']);

    host.isOpen.value = true;
    await flushPromises();
    press('Escape');
    await afterResponse();
    expect(host.results).toEqual(['cancel', 'cancel']);
  });

  describe.each(timings)('answered %s', (timing) => {
    const fails = failing.includes(timing);

    it('the title bar action runs its handler; the dialog closes on its answer or stays open on failure', async () => {
      const host = mountHost(() => respond(timing, 'minimised'));
      await flushPromises();

      await titleButton(wrapper!, 'Minimise').trigger('click');
      if (slow.includes(timing)) {
        expect(host.minimise.busy).toBe(true);
        expect(rowButton(wrapper!, 'Cancel').attributes('disabled')).toBeDefined();
        expect(rowButton(wrapper!, 'Save').attributes('disabled')).toBeDefined();
        expect(closeButton(wrapper!, 'Minimise')!.attributes('disabled')).toBeDefined();
        press('Escape');
        press('Enter');
        await flushPromises();
        expect(host.results).toEqual([]);
      }
      await afterResponse();

      if (fails) {
        expect(host.results).toEqual([]);
        expect(shown(wrapper!)).toBe(1);
        expect(titleButton(wrapper!, 'Minimise').attributes('disabled')).toBeUndefined();
      } else {
        expect(host.results).toEqual(['minimise']);
        expect(shown(wrapper!)).toBe(0);
      }
    });

    it('while another action runs, the title bar action is out of reach', async () => {
      const minimiseAnswer = vi.fn();
      const host = mountHost(minimiseAnswer, () => respond(timing, 'stored'));
      await flushPromises();

      await rowButton(wrapper!, 'Save').trigger('click');
      if (host.save.busy) {
        expect(titleButton(wrapper!, 'Minimise').attributes('disabled')).toBeDefined();
        await titleButton(wrapper!, 'Minimise').trigger('click');
      }
      await afterResponse();
      expect(minimiseAnswer).not.toHaveBeenCalled();
      expect(host.results).toEqual(fails ? [] : ['save']);
    });
  });
});

describe('how the title bar draws its actions', () => {
  let wrapper: Wrapper | undefined;

  afterEach(async () => {
    wrapper?.unmount();
    wrapper = undefined;
    await flushPromises();
    checkUnhandled();
  });

  async function mountWith(actions: Form.Action[]) {
    const Host = defineComponent({
      components: { DfModal },
      setup: () => ({ actions }),
      template: '<df-modal :model-value="true" :actions="actions"><template #body>Report</template></df-modal>',
    });
    wrapper = mount(Host, { attachTo: document.body, global: { stubs, plugins: [createVuetify()] } });
    await flushPromises();
    return wrapper;
  }

  it('hides a hidden action as <df-actions> does, and keeps the place of an invisible one', async () => {
    const minimise = minimiseAction(() => undefined);
    minimise.visibility = 'hidden';
    const view = await mountWith([minimise, cancelAction()]);
    expect(titleButton(view, 'Minimise').classes()).toContain('d-none');

    minimise.visibility = 'invisible';
    await flushPromises();
    expect(titleButton(view, 'Minimise').classes()).not.toContain('d-none');
    expect(titleButton(view, 'Minimise').attributes('style')).toContain('visibility: hidden');

    minimise.visibility = 'full';
    await flushPromises();
    expect(titleButton(view, 'Minimise').classes()).not.toContain('d-none');
    expect(titleButton(view, 'Minimise').attributes('style') ?? '').not.toContain('visibility');
  });

  it("shows the action's icon also where its value hides the icon, at any breakpoint", async () => {
    const minimise = new Action({
      value: { label: 'Minimise', icon: 'mdi-window-minimize', showIcon: false, titleBar: true },
    });
    const view = await mountWith([minimise]);
    expect(titleButton(view, 'Minimise').find('i').attributes('data-icon')).toBe('mdi-window-minimize');

    minimise.value = {
      label: 'Minimise',
      icon: 'mdi-window-minimize',
      titleBar: true,
      ...Object.fromEntries(['xs', 'sm', 'md', 'lg', 'xl'].map((name) => [name, { showIcon: false }])),
    };
    await flushPromises();
    expect(titleButton(view, 'Minimise').find('i').attributes('data-icon')).toBe('mdi-window-minimize');
  });

  it('draws a title bar action that is also the reject action once, without a close button', async () => {
    const handler = vi.fn();
    const minimise = new Action({
      value: { name: 'minimise', label: 'Minimise', icon: 'mdi-window-minimize', titleBar: true, defaultReject: true },
    });
    minimise.registerAction(new Form.ExecuteAction(handler));
    const view = await mountWith([minimise, saveAction()]);

    expect(titleBarButtons(view).map((b) => b.attributes('aria-label'))).toEqual(['Minimise']);
    press('Escape');
    await flushPromises();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('names the close button', async () => {
    const view = await mountWith([cancelAction()]);
    const close = titleBarButtons(view);
    expect(close).toHaveLength(1);
    expect(close[0].attributes('aria-label')).toBe('Close');
    expect(close[0].attributes('title')).toBe('Close');
  });
});
