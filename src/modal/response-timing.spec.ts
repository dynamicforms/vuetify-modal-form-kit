import * as Form from '@dynamicforms/vue-forms';
import { Action } from '@dynamicforms/vuetify-inputs';
import { flushPromises, mount } from '@vue/test-utils';
import { type Mock, vi } from 'vitest';
import { createVuetify } from 'vuetify';

import { modal, ModalView } from '../index';

import { type CloseablePromise, currentModal } from './api';

// Every scenario below depends on what an application's handler answers, and runs once per moment the answer can
// arrive in real use: in the same call, as an already settled promise, on the next macrotask, after the dialog's
// transitions have finished, and as a failure.
type Timing = 'sync' | 'resolved' | 'macrotask' | 'delayed' | 'throws' | 'rejected' | 'rejected later';

const DELAY = 350; // longer than a Vuetify dialog transition (225 ms)
const succeeding: Timing[] = ['sync', 'resolved', 'macrotask', 'delayed'];
const failing: Timing[] = ['throws', 'rejected', 'rejected later'];
const timings: Timing[] = [...succeeding, ...failing];

// the delayed answers not settled yet; afterResponse waits for them rather than for the clock alone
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

// what Vuetify draws is stubbed; <modal-view>, <df-modal> and <df-actions> are the real components
const stubs = {
  VDialog: { props: ['modelValue'], template: '<div class="dialog" :data-shown="String(modelValue)"><slot /></div>' },
  VCard: { template: '<div><slot /></div>' },
  VCardTitle: { template: '<div><slot /></div>' },
  VCardText: { template: '<div><slot /></div>' },
  VCardActions: { template: '<div><slot /></div>' },
  VSheet: { template: '<div><slot /></div>' },
  VIcon: { template: '<i />' },
  VBtn: {
    props: ['disabled', 'loading'],
    template: '<button class="action" :disabled="disabled" :data-loading="String(!!loading)"><slot /></button>',
  },
  CachedIcon: { template: '<i />' },
  MessagesWidget: { props: ['message'], template: '<span class="message" />' },
  FormRender: { props: ['layout', 'components'], template: '<div class="form-render" />' },
};

function mountView(errorHandler: (...args: any[]) => void) {
  return mount(ModalView, {
    attachTo: document.body,
    global: { stubs, plugins: [createVuetify()], config: { errorHandler } },
  });
}

type View = ReturnType<typeof mountView>;

// the dialogs on screen: one <df-modal> draws the dialog on top
function shownDialogs(view: View) {
  return view.findAll('.dialog').filter((dialog) => dialog.attributes('data-shown') === 'true').length;
}

function button(view: View, label: string) {
  const found = view.findAll('button.action').find((b) => b.text() === label);
  if (!found) throw new Error(`no button "${label}" on screen`);
  return found;
}

function press(key: string) {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

// what a dialog promise has settled with so far
function track(dialog: CloseablePromise<string>) {
  const state: { result?: string } = {};
  dialog.then((value) => {
    state.result = value;
  });
  return state;
}

describe('dialog actions answered by the application', () => {
  let errorHandler: Mock<(...args: unknown[]) => void>;
  let view: View;

  // <df-actions> leaves the rejection of a clicked action to the application. The handler's own failure is the only
  // unhandled rejection a scenario may leave.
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

  beforeEach(() => {
    errorHandler = vi.fn();
    view = mountView(errorHandler);
  });

  // a scenario that fails leaves its dialogs open; the next one starts with an empty stack regardless
  afterEach(async () => {
    view.unmount();
    await afterResponse();
    while (currentModal.value) currentModal.value.resolve('cleanup');
    await flushPromises();
    const unexpected = unhandled.filter(
      (reason) => !(reason instanceof Error && reason.message === 'the server said no'),
    );
    unhandled.length = 0;
    expect(unexpected).toEqual([]);
  });

  // closes whatever a scenario left open, so the next one starts with an empty stack
  async function closeAll(...dialogs: CloseablePromise<string>[]) {
    dialogs.forEach((dialog) => dialog.close('cleanup'));
    await flushPromises();
  }

  it('while an action runs, its dialog keeps its own close button after a dialog it opened has closed', async () => {
    let release: () => void = () => {};
    const save = new Action({ value: { label: 'Save' } });
    save.registerAction(
      new Form.ExecuteAction(async () => {
        await modal.yesNo('Overwrite', 'Overwrite the record?');
        await new Promise<void>((resolve) => (release = resolve));
      }),
    );
    const dialog = modal.message('Save', 'Store the record?', { actions: { save } });
    const state = track(dialog);
    await flushPromises();
    const closeButtons = () => view.findAll('button.action').filter((b) => b.text() === '');
    expect(closeButtons()).toHaveLength(0);

    await button(view, 'Save').trigger('click');
    await afterResponse();
    expect(closeButtons()).toHaveLength(1);
    await button(view, 'Yes').trigger('click');
    await afterResponse();
    expect(save.busy).toBe(true);
    expect(closeButtons()).toHaveLength(0);

    release();
    await afterResponse();
    expect(state.result).toBe('save');
  });

  describe.each(timings)('answered %s', (timing) => {
    const fails = failing.includes(timing);

    it('message(): a button settles the dialog with its name, or leaves it open on failure', async () => {
      const save = new Action({ value: { label: 'Save' } });
      save.registerAction(new Form.ExecuteAction(() => respond(timing, { id: 7 })));
      const dialog = modal.message('Save', 'Store the record?', { actions: { save } });
      const state = track(dialog);
      await flushPromises();
      expect(shownDialogs(view)).toBe(1);

      await button(view, 'Save').trigger('click');
      await afterResponse();

      if (fails) {
        expect(state.result).toBeUndefined();
        expect(shownDialogs(view)).toBe(1);
        expect(modal.openCount).toBe(1);
        expect(button(view, 'Save').attributes('disabled')).toBeUndefined();
        await closeAll(dialog);
      } else {
        expect(state.result).toBe('save');
        expect(dialog.payload).toEqual({ id: 7 });
        expect(shownDialogs(view)).toBe(0);
        expect(modal.openCount).toBe(0);
      }
    });

    it('yesNo(): Enter runs yes, the dialog stays drawn and busy until the answer, then settles', async () => {
      const yes = new Action({ value: { label: 'Yes', defaultConfirm: true } });
      const no = new Action({ value: { label: 'No', defaultReject: true } });
      yes.registerAction(new Form.ExecuteAction(() => respond(timing, 'deleted')));
      const dialog = modal.yesNo('Delete', 'Delete the record?', { actions: { yes, no } });
      const state = track(dialog);
      await flushPromises();

      press('Enter');
      await flushPromises();
      if (timing === 'delayed' || timing === 'rejected later') {
        // while the handler runs, the dialog is on screen with its button busy, and a second Enter starts nothing
        expect(shownDialogs(view)).toBe(1);
        expect(button(view, 'Yes').attributes('data-loading')).toBe('true');
        expect(button(view, 'Yes').attributes('disabled')).toBeDefined();
        press('Enter');
      }
      await afterResponse();

      if (fails) {
        expect(state.result).toBeUndefined();
        expect(shownDialogs(view)).toBe(1);
        // the failure reaches the application's error handler, once
        expect(errorHandler).toHaveBeenCalledTimes(1);
        expect(button(view, 'Yes').attributes('data-loading')).toBe('false');
        // and the dialog still answers its keys: Escape settles it with no
        press('Escape');
        await afterResponse();
        expect(state.result).toBe('no');
      } else {
        expect(state.result).toBe('yes');
        expect(dialog.payload).toBe('deleted');
        expect(errorHandler).not.toHaveBeenCalled();
      }
      expect(shownDialogs(view)).toBe(0);
    });

    it('custom(): an action of the form settles the dialog the same way', async () => {
      const ok = new Action({ value: { label: 'OK', defaultConfirm: true } });
      ok.registerAction(new Form.ExecuteAction(() => respond(timing, 'stored')));
      const form = new Form.Group({ ok });
      const Panel = { template: '<div class="panel" />' };
      const dialog = modal.custom('Panel', Panel, {}, { form });
      const state = track(dialog);
      await flushPromises();
      expect(view.find('.panel').exists()).toBe(true);

      await button(view, 'OK').trigger('click');
      await afterResponse();

      expect(state.result).toBe(fails ? undefined : 'ok');
      expect(view.find('.panel').exists()).toBe(fails);
      await closeAll(dialog);
    });

    it('defaultConfirm with a submit: Enter locks the form until the answer, then settles or unlocks', async () => {
      const name = new Form.Field({ value: 'Ann', validators: [new Form.Validators.Required()] });
      const save = new Action({ value: { label: 'Save', defaultConfirm: true } });
      const cancel = new Action({ value: { label: 'Cancel', defaultReject: true } });
      const form = new Form.Group({ name, save, cancel });
      const handler = vi.fn((value: any) => respond(timing, { id: 1, ...value }));
      save.registerAction(new Form.SubmitAction(form, handler));
      const dialog = modal.message('Edit', '', { form });
      const state = track(dialog);
      await flushPromises();

      press('Enter');
      if (timing === 'delayed' || timing === 'rejected later') {
        await flushPromises();
        expect(form.effectiveAccess).toBe('readonly');
        expect(shownDialogs(view)).toBe(1);
        press('Enter');
      }
      await afterResponse();
      expect(handler).toHaveBeenCalledTimes(1);

      if (fails) {
        // a failed submit is an answer the dialog stays open on, with the form editable again
        expect(state.result).toBeUndefined();
        expect(shownDialogs(view)).toBe(1);
        expect(form.effectiveAccess).toBe('editable');
        expect(errorHandler).not.toHaveBeenCalled();
        await closeAll(dialog);
      } else {
        expect(state.result).toBe('save');
        expect((dialog.payload as Form.SubmitResult).received).toEqual({ id: 1, name: 'Ann' });
        expect(shownDialogs(view)).toBe(0);
      }
    });

    it('while an action runs, the other actions, Escape, Enter and the close button wait for its answer', async () => {
      const save = new Action({ value: { label: 'Save' } });
      const cancel = new Action({ value: { label: 'Cancel', defaultReject: true } });
      const other = new Action({ value: { label: 'Other', defaultConfirm: true } });
      save.registerAction(new Form.ExecuteAction(() => respond(timing, 'stored')));
      const dialog = modal.message('Save', 'Store?', { actions: { save, cancel, other } });
      const state = track(dialog);
      await flushPromises();
      const closeButton = () => view.findAll('button.action').find((b) => b.text() === '')!;

      await button(view, 'Save').trigger('click');
      if (save.busy) {
        expect(button(view, 'Cancel').attributes('disabled')).toBeDefined();
        expect(button(view, 'Other').attributes('disabled')).toBeDefined();
        expect(closeButton().attributes('disabled')).toBeDefined();
        press('Escape');
        press('Enter');
        // a settled dialog leaves the stack at once
        expect(modal.openCount).toBe(1);
      }
      await afterResponse();

      if (fails) {
        expect(state.result).toBeUndefined();
        expect(button(view, 'Cancel').attributes('disabled')).toBeUndefined();
        expect(button(view, 'Other').attributes('disabled')).toBeUndefined();
        expect(closeButton().attributes('disabled')).toBeUndefined();
        press('Escape');
        await afterResponse();
        expect(state.result).toBe('cancel');
      } else {
        expect(state.result).toBe('save');
        expect(dialog.payload).toBe('stored');
      }
    });

    it('closed from outside while the handler runs: settles with the close, the answer changes nothing', async () => {
      const save = new Action({ value: { label: 'Save' } });
      save.registerAction(new Form.ExecuteAction(() => respond(timing, 'late')));
      const dialog = modal.message('Save', 'Store?', { actions: { save } });
      const state = track(dialog);
      await flushPromises();

      button(view, 'Save').trigger('click');
      dialog.close('cancelled');
      await afterResponse();

      expect(state.result).toBe('cancelled');
      expect(dialog.payload).toBeUndefined();
      expect(shownDialogs(view)).toBe(0);

      // the next dialog is not touched by the late answer
      const next = modal.message('Next', 'next');
      const nextState = track(next);
      await afterResponse();
      expect(nextState.result).toBeUndefined();
      expect(shownDialogs(view)).toBe(1);
      await closeAll(next);
    });

    it('a confirmation the handler awaits: the outer dialog settles after it', async () => {
      const save = new Action({ value: { label: 'Save', defaultConfirm: true } });
      let inner: CloseablePromise<string> | undefined;
      save.registerAction(
        new Form.ExecuteAction(async () => {
          inner = modal.yesNo('Sure?', 'Overwrite the record?');
          if ((await inner) !== 'yes') throw new Form.AbortEventHandlingException('not confirmed');
          return respond(timing, 'overwritten');
        }),
      );
      const outer = modal.message('Save', 'Store?', { actions: { save } });
      const state = track(outer);
      await flushPromises();

      press('Enter');
      await flushPromises();
      expect(modal.openCount).toBe(2);
      expect(shownDialogs(view)).toBe(1);

      press('Enter'); // yes, in the nested dialog
      await afterResponse();

      expect(inner && modal.isTop(inner)).toBe(false);
      if (fails) {
        expect(state.result).toBeUndefined();
        expect(modal.openCount).toBe(1);
        expect(shownDialogs(view)).toBe(1);
        expect(errorHandler).toHaveBeenCalledTimes(1);
        await closeAll(outer);
      } else {
        expect(state.result).toBe('save');
        expect(outer.payload).toBe('overwritten');
        expect(modal.openCount).toBe(0);
      }
    });

    it.each(['before', 'after'])(
      'a dialog opened on top while the handler runs (executor registered %s): the dialog acted in settles',
      async (order) => {
        const save = new Action({ value: { label: 'Save' } });
        const form = new Form.Group({ name: new Form.Field({ value: 'Ann' }), save });
        // a SubmitAction passes the run on to the handlers registered before it, the dialog's among them
        const executor = new Form.SubmitAction(form, () => respond(timing, 'stored'));
        if (order === 'before') save.registerAction(executor);
        const dialog = modal.message('Save', 'Store?', { form });
        if (order === 'after') save.registerAction(executor);
        const state = track(dialog);
        await flushPromises();

        button(view, 'Save').trigger('click');
        // e.g. a notification the application shows while the request is in flight
        const notice = modal.message('Notice', 'Your session expires in 5 minutes.');
        await afterResponse();

        expect(state.result).toBe(fails ? undefined : 'save');
        // the notice stays on screen either way
        expect(modal.isTop(notice)).toBe(true);
        expect(shownDialogs(view)).toBe(1);
        expect(modal.openCount).toBe(fails ? 2 : 1);
        await closeAll(notice, dialog);
      },
    );

    it.each(['before', 'after'])(
      'a dialog with the same action opened on top while the handler runs (executor registered %s): the dialog ' +
        'acted in settles',
      async (order) => {
        const save = new Action({ value: { label: 'Save' } });
        const executor = new Form.SubmitAction(
          () => save,
          () => respond(timing, 'stored'),
        );
        if (order === 'before') save.registerAction(executor);
        const dialog = modal.message('Save', 'Store?', { actions: { save } });
        if (order === 'after') save.registerAction(executor);
        const state = track(dialog);
        await flushPromises();

        button(view, 'Save').trigger('click');
        // e.g. an action reused by every dialog of its kind, in a dialog the application opens meanwhile
        const over = modal.message('Over', 'Another record', { actions: { save } });
        const overState = track(over);
        await afterResponse();

        expect(state.result).toBe(fails ? undefined : 'save');
        expect(overState.result).toBeUndefined();
        expect(modal.isTop(over)).toBe(true);
        expect(modal.openCount).toBe(fails ? 2 : 1);
        await closeAll(over, dialog);
      },
    );

    it.each(['before', 'after'])(
      'one action in two stacked dialogs, the top one closed while the handler runs (executor registered %s): ' +
        'the dialog under it stays open',
      async (order) => {
        const save = new Action({ value: { label: 'Save' } });
        const executor = new Form.SubmitAction(
          () => save,
          () => respond(timing, 'stored'),
        );
        if (order === 'before') save.registerAction(executor);
        const under = modal.message('Under', 'first', { actions: { save } });
        const over = modal.message('Over', 'second', { actions: { save } });
        if (order === 'after') save.registerAction(executor);
        const underState = track(under);
        const overState = track(over);
        await flushPromises();

        button(view, 'Save').trigger('click');
        over.close('cancelled');
        await afterResponse();

        expect(overState.result).toBe('cancelled');
        expect(underState.result).toBeUndefined();
        expect(modal.isTop(under)).toBe(true);
        await closeAll(under);
      },
    );

    it('one action in two stacked dialogs: the run settles the dialog on top only', async () => {
      const save = new Action({ value: { label: 'Save' } });
      save.registerAction(new Form.ExecuteAction(() => respond(timing, 'stored')));
      const under = modal.message('Under', 'first', { actions: { save } });
      const over = modal.message('Over', 'second', { actions: { save } });
      const underState = track(under);
      const overState = track(over);
      await flushPromises();

      button(view, 'Save').trigger('click');
      await afterResponse();

      expect(overState.result).toBe(fails ? undefined : 'save');
      expect(underState.result).toBeUndefined();
      expect(modal.isTop(fails ? over : under)).toBe(true);
      await closeAll(over, under);
    });

    it('openCount follows the dialog through the run: counted until it settles, whenever that is', async () => {
      const save = new Action({ value: { label: 'Save' } });
      save.registerAction(new Form.ExecuteAction(() => respond(timing, 'stored')));
      const counts: number[] = [];
      const dialog = modal.message('Save', 'Store?', { actions: { save } });
      counts.push(modal.openCount);

      await flushPromises();
      await button(view, 'Save').trigger('click');
      await afterResponse();
      counts.push(modal.openCount);

      expect(counts).toEqual(fails ? [1, 1] : [1, 0]);
      await closeAll(dialog);
    });
  });
});
