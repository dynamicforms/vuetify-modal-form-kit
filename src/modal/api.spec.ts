import * as Form from '@dynamicforms/vue-forms';
import { Action, ActionRenderOptions, RenderableValue } from '@dynamicforms/vuetify-inputs';
import { vi } from 'vitest';
import { computed, nextTick } from 'vue';

import modal, { currentModal, mountedViews } from './api';

// the promise is resolved from a nextTick callback, so one flush is not enough to see it settle
async function settled<T>(promise: Promise<T>): Promise<T> {
  await nextTick();
  await nextTick();
  return promise;
}

describe('modal service', () => {
  // no view is mounted here, so every dialog this spec opens warns about it
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens a message dialog with a single close action', async () => {
    const promise = modal.message('Done', 'Your changes have been saved.');

    const current = currentModal.value!;
    expect(current.props.title).toBeInstanceOf(RenderableValue);
    expect(current.props.message).toBeInstanceOf(RenderableValue);
    expect(current.props.size).toBe('default');
    expect(Object.keys(current.props.drawn.actions)).toEqual(['close']);
    expect(modal.isTop(promise)).toBe(true);

    current.props.drawn.actions.close.execute(null);
    expect(await settled(promise)).toBe('close');
    expect(currentModal.value).toBeNull();
  });

  it('opens a yes / no dialog and resolves with the key of the action pressed', async () => {
    const promise = modal.yesNo('Delete item', 'This cannot be undone. Continue?');

    const actions = currentModal.value!.props.drawn.actions;
    expect(Object.keys(actions)).toEqual(['yes', 'no']);
    // the flags are the action's value, which is where <df-actions> and <df-modal>'s keyboard read them
    expect((<ActionRenderOptions>actions.yes.value).defaultConfirm).toBe(true);
    expect((<ActionRenderOptions>actions.no.value).defaultReject).toBe(true);

    actions.no.execute(null);
    expect(await settled(promise)).toBe('no');
  });

  it('takes the actions off the form instead of adding a default one', async () => {
    const submit = new Action({ value: { label: 'Send', defaultConfirm: true } });
    const form = new Form.Group({ email: new Form.Field({ value: '' }), submit });

    const promise = modal.message('Subscribe', 'Enter your email address:', { form, size: 'large' });

    const current = currentModal.value!;
    expect(current.props.size).toBe('large');
    expect(Object.keys(current.props.drawn.actions)).toEqual(['submit']);
    expect(current.props.form).toBe(form);

    submit.execute(null);
    expect(await settled(promise)).toBe('submit');
  });

  it('states a default action where the only one the form declares cannot be reached', async () => {
    const submit = new Action({
      value: { label: 'Send', defaultConfirm: true },
      visibility: 'suppress',
    });
    const form = new Form.Group({ submit });

    // <df-actions> draws nothing for an action at SUPPRESS, so a dialog counting it would be on screen with no
    // button on it and no keyboard route out
    const suppressed = modal.message('Subscribe', 'Enter your email address:', { form });
    expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['close', 'submit']);

    currentModal.value!.props.drawn.actions.close.execute(null);
    expect(await settled(suppressed)).toBe('close');

    // the same form with the action drawn: the caller states the way out, and the dialog adds none
    submit.visibility = 'full';
    const drawn = modal.message('Subscribe', 'Enter your email address:', { form });
    expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['submit']);

    await submit.execute(null);
    expect(await settled(drawn)).toBe('submit');
  });

  it('states its yes / no where every action the caller passed is suppressed', async () => {
    const later = new Action({ value: { label: 'Later' }, visibility: 'suppress' });

    const promise = modal.yesNo('Delete item', 'This cannot be undone. Continue?', { actions: { later } });
    expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['yes', 'no', 'later']);

    currentModal.value!.props.drawn.actions.no.execute(null);
    expect(await settled(promise)).toBe('no');
  });

  it('states a default action for one drawn where no click or keystroke reaches it', async () => {
    // <df-actions> draws a 'hidden' action as `d-none` and an 'invisible' one as `visibility: hidden`, and the
    // keyboard answers 'full' alone: a dialog counting either would be on screen with no way out of it
    for (const visibility of ['hidden', 'invisible'] as const) {
      const later = new Action({ value: { label: 'Later' }, visibility });

      const promise = modal.yesNo('Delete item', 'This cannot be undone. Continue?', { actions: { later } });
      expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['yes', 'no', 'later']);

      currentModal.value!.props.drawn.actions.no.execute(null);
      expect(await settled(promise)).toBe('no');
    }
  });

  it('states its default actions where the caller passed only title bar actions', async () => {
    // Escape and the close button run the defaultReject action, never a title bar one
    const minimise = new Action({ value: { name: 'minimise', label: 'Minimise', icon: 'mdi-x', titleBar: true } });

    const message = modal.message('Export', 'Exporting', { actions: { minimise } });
    expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['close', 'minimise']);
    currentModal.value!.props.drawn.actions.close.execute(null);
    expect(await settled(message)).toBe('close');

    const yesNo = modal.yesNo('Export', 'Export now?', { form: new Form.Group({ minimise }) });
    expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['yes', 'no', 'minimise']);
    await minimise.execute(null);
    expect(await settled(yesNo)).toBe('minimise');
  });

  it('carries what the settling action returned, beside the key it resolved with', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    submit.registerAction(new Form.ExecuteAction(async () => ({ id: 42, stored: true })));
    const form = new Form.Group({ submit });

    const dialog = modal.message('Subscribe', 'Enter your email address:', { form });
    await submit.execute(null);

    // the dialog resolves with the key, which stays a string a switch reads; the payload is beside it
    expect(await settled(dialog)).toBe('submit');
    expect(dialog.payload).toEqual({ id: 42, stored: true });
  });

  it('carries no payload where the action produced none, or the dialog was closed from outside', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    const form = new Form.Group({ submit });

    const answered = modal.message('Subscribe', 'again', { form });
    await submit.execute(null);
    await settled(answered);
    expect(answered.payload).toBeUndefined();

    const closed = modal.message('Working', 'Please wait...');
    closed.close('cancelled');
    await settled(closed);
    expect(closed.payload).toBeUndefined();
  });

  it('keeps the payload of the action that settled it when closed again', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    submit.registerAction(new Form.ExecuteAction(async () => ({ id: 7 })));
    const form = new Form.Group({ submit });

    const dialog = modal.message('Subscribe', 'once', { form });
    await submit.execute(null);
    dialog.close('cancelled');

    expect(await settled(dialog)).toBe('submit');
    expect(dialog.payload).toEqual({ id: 7 });
  });

  it('closes from the outside through the returned promise', async () => {
    const promise = modal.message('Working', 'Please wait...');
    expect(currentModal.value).not.toBeNull();

    promise.close('cancelled');

    expect(await settled(promise)).toBe('cancelled');
    expect(currentModal.value).toBeNull();
  });

  it('keeps a suspended dialog on the stack until the one on top of it closes', async () => {
    const first = modal.message('First', 'first');
    const second = modal.message('Second', 'second');

    // the most recently opened dialog is the one on screen
    expect(currentModal.value!.dialogId).toBe(second.dialogId);
    expect(modal.isTop(first)).toBe(false);
    expect(modal.isTop(second)).toBe(true);

    second.close('close');
    await settled(second);

    // the first one is uncovered, not lost
    expect(currentModal.value!.dialogId).toBe(first.dialogId);
    expect(modal.isTop(first)).toBe(true);

    first.close('close');
    await settled(first);
    expect(currentModal.value).toBeNull();
  });

  it('takes the dialog off the stack when it is resolved through its own record', async () => {
    const promise = modal.message('Working', 'Please wait...');

    currentModal.value!.resolve('done');

    expect(await settled(promise)).toBe('done');
    expect(currentModal.value).toBeNull();
  });

  it('renders a custom component as the dialog body', async () => {
    const promise = modal.custom('Settings', 'MySettingsPanel', { userId: 42 });

    const message = currentModal.value!.props.message;
    expect(message.kind).toBe('component');
    expect(message.componentName).toBe('MySettingsPanel');
    expect(message.componentBindings).toEqual({ userId: 42 });

    promise.close('close');
    await settled(promise);
  });

  it('warns about the missing view only while none is installed', async () => {
    const warn = vi.mocked(console.warn);

    const unrendered = modal.message('Nobody home', 'no view is mounted');
    await nextTick();
    expect(warn).toHaveBeenCalledOnce();

    warn.mockClear();
    mountedViews.value = [Symbol('view')];
    const rendered = modal.message('On screen', 'a view is mounted');
    await nextTick();
    expect(warn).not.toHaveBeenCalled();
    mountedViews.value = [];

    rendered.close('close');
    await settled(rendered);
    unrendered.close('close');
    await settled(unrendered);
  });

  it('settles only the dialog whose action was executed, over two bindings of one form', async () => {
    // an action's registrations belong to its declaration, so both bindings of `template` share one chain:
    // without the per-dialog removal, executing one dialog's action settles the other's promise as well
    const template = new Form.Group({
      email: new Form.Field({ value: '' }),
      submit: new Action({ value: { label: 'Send' } }),
    });
    const first = modal.message('First', 'first', { form: template.bind({ email: 'a@example.com' }) });
    const second = modal.message('Second', 'second', { form: template.bind({ email: 'b@example.com' }) });

    let firstSettled = false;
    first.then(() => {
      firstSettled = true;
    });

    await (<Action>currentModal.value!.props.drawn.actions.submit).execute(null);
    expect(await settled(second)).toBe('submit');
    expect(firstSettled).toBe(false);

    // and the dialog underneath is still the one it was, with an action that still settles it
    expect(currentModal.value!.dialogId).toBe(first.dialogId);
    await (<Action>currentModal.value!.props.drawn.actions.submit).execute(null);
    expect(await settled(first)).toBe('submit');
  });

  it('leaves the action it borrowed with no registration of its own', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    const form = new Form.Group({ submit });

    for (let i = 0; i < 3; i++) {
      const promise = modal.message('Subscribe', 'again', { form });
      await submit.execute(null);
      expect(await settled(promise)).toBe('submit');
    }

    // nothing accumulated: an execute() outside any dialog reaches no resolver, so no dialog is opened or settled
    await submit.execute(null);
    expect(currentModal.value).toBeNull();
  });

  it('answers with what the action chain returned', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    submit.registerAction(new Form.ExecuteAction(async () => ({ id: 42 })));
    const form = new Form.Group({ submit });

    const promise = modal.message('Subscribe', 'Enter your email address:', { form });

    expect(await submit.execute(null)).toEqual({ id: 42 });
    expect(await settled(promise)).toBe('submit');
  });

  it('answers with an abort and leaves the dialog open', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    submit.registerAction(
      new Form.ExecuteAction(() => {
        throw new Form.AbortEventHandlingException('not yet');
      }),
    );
    const form = new Form.Group({ submit });

    const promise = modal.message('Subscribe', 'Enter your email address:', { form });

    const answer = await submit.execute(null);
    expect(answer).toBeInstanceOf(Form.AbortEventHandlingException);
    expect(currentModal.value!.dialogId).toBe(promise.dialogId);

    promise.close('close');
    await settled(promise);
  });

  it('leaves the dialog under it open when a dialog over the same action aborts', async () => {
    // one Action instance handed to two dialogs registers a resolver per dialog on the one chain the declaration
    // holds, so the outer one reads what the inner one answered: an abort has to stay an abort on the way out
    const submit = new Action({ value: { label: 'Send' } });
    submit.registerAction(
      new Form.ExecuteAction(() => {
        throw new Form.AbortEventHandlingException('not yet');
      }),
    );

    const under = modal.message('Under', 'first', { actions: { submit } });
    const over = modal.message('Over', 'second', { actions: { submit } });

    const answer = await submit.execute(null);

    expect(answer).toBeInstanceOf(Form.AbortEventHandlingException);
    // neither settled: the dialog on top is still the one on top, and the one under it is still on the stack
    expect(currentModal.value!.dialogId).toBe(over.dialogId);

    over.close('close');
    await settled(over);
    expect(currentModal.value!.dialogId).toBe(under.dialogId);
    under.close('close');
    await settled(under);
  });

  it('lets an ordinary failure reject, and leaves the dialog open', async () => {
    const failure = new Error('the backend said no');
    const submit = new Action({ value: { label: 'Send' } });
    submit.registerAction(
      new Form.ExecuteAction(() => {
        throw failure;
      }),
    );
    const form = new Form.Group({ submit });

    const promise = modal.message('Subscribe', 'Enter your email address:', { form });

    // only an abort is an answer; anything else is the caller's to handle, and settles nothing
    await expect(submit.execute(null)).rejects.toBe(failure);
    expect(currentModal.value!.dialogId).toBe(promise.dialogId);

    promise.close('close');
    await settled(promise);
  });

  it('renders an action declared as a vue-forms Action', async () => {
    const warn = vi.mocked(console.warn);
    // <df-actions> draws a button from the action's value, so the subclass @dynamicforms/vuetify-inputs exports
    // is what an action needs to render responsively, not what it needs to be drawn
    const submit = new Form.Action({ value: { label: 'Send' } });
    const form = new Form.Group({ submit });

    const promise = modal.message('Subscribe', 'Enter your email address:', { form });

    expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['submit']);
    expect(currentModal.value!.props.drawn.actions.submit).toBe(submit);
    expect(warn).not.toHaveBeenCalled();

    await submit.execute(null);
    expect(await settled(promise)).toBe('submit');
  });

  it('settles the dialog its action ran in, though another opened over it before the executor returned', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    let release: (value: string) => void = () => {};
    submit.registerAction(
      new Form.ExecuteAction(
        () =>
          new Promise<string>((resolve) => {
            release = resolve;
          }),
      ),
    );
    const form = new Form.Group({ submit });

    const first = modal.message('Subscribe', 'Enter your email address:', { form });
    const running = submit.execute(null);

    // a second dialog opens while the executor runs, so the first is no longer on top when it returns
    const second = modal.message('Second', 'on top');
    release('stored');
    expect(await running).toBe('stored');

    expect(await settled(first)).toBe('submit');
    expect(first.payload).toBe('stored');
    expect(currentModal.value!.dialogId).toBe(second.dialogId);

    second.close('close');
    await settled(second);
    expect(currentModal.value).toBeNull();
  });

  it('does not settle a dialog under the one on screen when an action they share runs', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    const under = modal.message('Under', 'first', { actions: { submit } });
    const over = modal.message('Over', 'second', { actions: { submit } });

    await submit.execute(null);

    expect(await settled(over)).toBe('submit');
    expect(currentModal.value!.dialogId).toBe(under.dialogId);
    under.close('close');
    await settled(under);
  });

  it('settles the dialog on top where the one under it took the shared action after the top one opened', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    const under = modal.message('Under', 'first');
    const over = modal.message('Over', 'second', { actions: { submit } });
    under.props.actions = { submit };

    await submit.execute(null);

    expect(await settled(over)).toBe('submit');
    expect(currentModal.value!.dialogId).toBe(under.dialogId);
    under.close('close');
    await settled(under);
  });

  it('settles the dialog on the run that succeeds, where another run of its action fails meanwhile', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    const releases: ((ok: boolean) => void)[] = [];
    const dialog = modal.message('Send', 'twice', { actions: { submit } });
    submit.registerAction(
      new Form.ExecuteAction(async (field, supr, ...params) => {
        const ok = await new Promise<boolean>((resolve) => {
          releases.push(resolve);
        });
        if (!ok) throw new Error('refused');
        await supr(field, ...params);
        return 'sent';
      }),
    );

    const first = submit.execute(null);
    const second = submit.execute(null);
    releases[1](true);
    expect(await second).toBe('sent');
    releases[0](false);
    await expect(first).rejects.toThrow('refused');

    expect(await settled(dialog)).toBe('submit');
  });

  it('settles the dialog a run started in, where a run in a same-action dialog opened above is refused', async () => {
    const save = new Action({ value: { label: 'Save' } });
    let release!: () => void;
    save.registerAction(
      new Form.SubmitAction(
        () => save,
        () =>
          new Promise<string>((resolve) => {
            release = () => resolve('stored');
          }),
      ),
    );
    const under = modal.message('Under', 'first', { actions: { save } });
    const first = save.execute(null);
    await nextTick();
    const over = modal.message('Over', 'second', { actions: { save } });

    expect(await save.execute(null)).toBeInstanceOf(Form.SubmitRefusedException);
    release();
    await first;

    expect(await settled(under)).toBe('save');
    expect(currentModal.value!.dialogId).toBe(over.dialogId);
    over.close('close');
    await settled(over);
  });

  it('settles the dialog opened above on its own run, where the run started under it fails', async () => {
    const save = new Action({ value: { label: 'Save' } });
    const releases: ((ok: boolean) => void)[] = [];
    save.registerAction(
      new Form.ExecuteAction(async () => {
        const ok = await new Promise<boolean>((resolve) => {
          releases.push(resolve);
        });
        if (!ok) throw new Error('refused');
        return 'stored';
      }),
    );
    const under = modal.message('Under', 'first', { actions: { save } });
    const first = save.execute(null);
    await nextTick();
    const over = modal.message('Over', 'second', { actions: { save } });
    const second = save.execute(null);
    releases[1](true);
    expect(await second).toBe('stored');
    releases[0](false);
    await expect(first).rejects.toThrow('refused');

    expect(await settled(over)).toBe('save');
    expect(currentModal.value!.dialogId).toBe(under.dialogId);
    under.close('close');
    await settled(under);
  });

  it('registers one resolver on an action the form and the caller both name', async () => {
    const submit = new Action({ value: { label: 'Send' } });
    const form = new Form.Group({ submit });
    const runs: string[] = [];
    submit.registerAction(
      new Form.ExecuteAction((field, supr, ...params) => {
        runs.push('executor');
        return supr(field, ...params);
      }),
    );

    // the same instance, reachable under the form's field name and under the caller's key
    const promise = modal.message('Subscribe', 'again', { form, actions: { submit } });
    await submit.execute(null);

    expect(runs).toEqual(['executor']);
    expect(await settled(promise)).toBe('submit');
    expect(currentModal.value).toBeNull();
  });

  it('stays silent when a view is installed within the same tick as the open', async () => {
    const warn = vi.mocked(console.warn);

    const promise = modal.message('Opened first', 'the view mounts right after');
    mountedViews.value = [Symbol('view')];
    await nextTick();
    expect(warn).not.toHaveBeenCalled();

    mountedViews.value = [];
    promise.close('close');
    await settled(promise);
  });

  describe('props', () => {
    it('holds what the dialog was opened with', async () => {
      const form = new Form.Group({ name: new Form.Field({ value: '' }) });
      const promise = modal.message('Details', 'fill this in', { form, size: 'lg', color: 'primary', icon: 'mdi-pen' });

      expect(promise.props).toBe(currentModal.value!.props);
      expect(promise.props.title.resolvedText).toBe('Details');
      expect(promise.props.message.resolvedText).toBe('fill this in');
      expect(promise.props.size).toBe('large');
      expect(promise.props.form).toBe(form);
      expect(Object.keys(promise.props.actions)).toEqual(['close']);
      expect(promise.props.color).toBe('primary');
      expect(promise.props.icon).toBe('mdi-pen');

      promise.close('close');
      await settled(promise);
    });

    it('is reactive, and takes render content and size names', async () => {
      const promise = modal.message('Details', 'fill this in');
      const size = computed(() => currentModal.value?.props.size);
      const title = computed(() => currentModal.value?.props.title.resolvedText);

      promise.props.size = 'sm';
      promise.props.title = 'Step 2';
      expect(size.value).toBe('small');
      expect(title.value).toBe('Step 2');
      expect(promise.props.title).toBeInstanceOf(RenderableValue);

      const message = new RenderableValue('kept as given');
      promise.props.message = message;
      expect(promise.props.message).toBe(message);

      promise.close('close');
      await settled(promise);
    });

    it('draws a size that names none at the default', async () => {
      const promise = modal.message('Details', 'fill this in', { size: 'huge' });
      expect(promise.props.size).toBe('default');

      promise.props.size = 'large';
      promise.props.size = 'enormous';
      expect(promise.props.size).toBe('default');
      expect(vi.mocked(console.warn)).toHaveBeenCalledWith(expect.stringContaining("'enormous' is not a dialog size"));

      promise.close('close');
      await settled(promise);
    });

    it('settles with the actions written to it, and no longer with the ones it replaced', async () => {
      const promise = modal.message('Details', 'fill this in');
      const close = promise.props.actions.close;
      const save = new Action({ value: { label: 'Save' } });

      promise.props.actions = { save };
      expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['save']);

      await close.execute(null);
      await nextTick();
      expect(currentModal.value?.dialogId).toBe(promise.dialogId);

      await save.execute(null);
      expect(await settled(promise)).toBe('save');
    });

    it('draws the actions of a form written to it', async () => {
      const submit = new Action({ value: { label: 'Send' } });
      const promise = modal.message('Details', 'fill this in');

      promise.props.form = new Form.Group({ name: new Form.Field({ value: '' }), submit });
      expect(Object.keys(currentModal.value!.props.drawn.actions)).toEqual(['close', 'submit']);

      await submit.execute(null);
      expect(await settled(promise)).toBe('submit');
    });

    it('attaches nothing once the dialog has settled', async () => {
      const promise = modal.message('Details', 'fill this in');
      promise.close('close');
      await settled(promise);

      const save = new Action({ value: { label: 'Save' } });
      const register = vi.spyOn(save, 'registerAction');
      promise.props.actions = { save };

      expect(register).not.toHaveBeenCalled();
    });
  });

  it('stays open while a submit is refused or fails, and settles with its result', async () => {
    const name = new Form.Field({ value: '', validators: [new Form.Validators.Required()] });
    const save = new Action({ value: { label: 'Save' } });
    const form = new Form.Group({ name, save });
    let fail = true;
    save.registerAction(
      new Form.SubmitAction(form, async (value: any) => {
        if (fail) throw new Error('server');
        return { id: 1, ...value };
      }),
    );
    const dialog = modal.message('Edit', '', { form });

    expect(await save.execute(null)).toBeInstanceOf(Form.SubmitRefusedException);
    await nextTick();
    expect(currentModal.value?.dialogId).toBe(dialog.dialogId);

    name.value = 'Ann';
    expect(await save.execute(null)).toBeInstanceOf(Form.SubmitFailedException);
    await nextTick();
    expect(currentModal.value?.dialogId).toBe(dialog.dialogId);

    fail = false;
    await save.execute(null);
    expect(await settled(dialog)).toBe('save');
    expect((dialog.payload as Form.SubmitResult).received).toEqual({ id: 1, name: 'Ann' });
  });
});
