# `<df-modal>`

The dialog component. Use it to declare a dialog in a template, opened and closed with `v-model` (see
[Template Dialog](/examples/dialog-template)). [`<modal-view>`](./modal-view) renders it for the dialogs of the
[`modal` service](./modal-service); those need no `<df-modal>` of your own.

```vue
<!-- title is a RenderableValue: const title = new RenderableValue('Log in') -->
<df-modal v-model="isOpen" :title="title" :actions="actions" icon="mdi-login">
  <template #body>...</template>
  <template #actions>
    <df-actions :actions="actions" class="d-flex justify-end" style="gap: 0.5em" />
  </template>
</df-modal>
```

## Props

`DfModalProps` and `DfModalSlots` are exported, for a component that wraps `<df-modal>` and forwards its props and
slots.

| Prop | Type | Default | Description |
| ------ | ------ | --------- | ------------- |
| `modelValue` | `boolean` | `false` | Controls visibility. Use with `v-model`. |
| `size` | `DialogSizeName` | `'default'` | `'small'`, `'medium'`, `'large'` or `'x-large'`, or one of their shorter names (see [`DialogSize`](./modal-service#dialogsize)). Each of those switches to fullscreen below its own breakpoint; `'default'` sizes itself to its content and never does. Anything else is `'default'`, with a console warning. |
| `formControl` | `Form.Group` | — | Passed to the `body` slot as `formControl`. `df-modal` renders no form from it. |
| `dialogId` | `symbol` | — | The stack entry of a dialog of the `modal` service, set by `<modal-view>`. Leave it unset for a template dialog. `df-modal` pushes and removes the entry of a template dialog only; one it was given a `dialogId` for stays on the stack when it unmounts. A `model-value` going false removes the entry in both cases. |
| `title` | `RenderableValue` | — | Dialog title. Accepts plain text, Markdown (`MdString`), HTML (`HtmlString`), or a custom component. The `title` slot replaces its rendering. |
| `color` | `string` | — | Title bar background colour. Falls back to the global default set through [`setDfModalDefaults`](#global-defaults) where unset. |
| `icon` | `string` | — | Icon shown next to the title. |
| `ariaLabel` | `string` | — | The dialog's accessible name, in place of the title - see [Accessible name](#accessible-name). |
| `actions` | `Form.Action[]` | `[]` | The actions the [keyboard shortcuts](#keyboard-shortcuts) and the close button reach. `df-modal` draws the [title bar actions](#title-bar-actions) among them; render the others through `<df-actions>` in the `actions` slot. |

## Emits

| Event | Payload | Description |
| ------- | --------- | ------------- |
| `update:model-value` | `boolean` | The dialog opens (`true`) or closes (`false`). Used by `v-model`. |

## Slots

| Slot | Scope | Description |
| ------ | ------- | ------------- |
| `title` | — | Overrides the default title rendering (a `MessagesWidget` fed from the `title` prop). |
| `body` | `{ formControl }` | The dialog's content. |
| `errors` | `{ errors, formControl }` | Below the body. `errors` are the errors of `formControl` itself, such as a group validator's or those a submit handler wrote to it; the errors of its members are not included. They are filtered by vuetify-inputs' `useShownErrors()`: an error of origin `'server'` always, any other once the form is `touched`. By default a `<df-input-hint>` draws them; nothing is drawn where there are none. |
| `actions` | — | The dialog's buttons. Render the `actions` prop's array, without its [title bar actions](#title-bar-actions), here through `<df-actions>` rather than with `v-btn`s, so a click and a keystroke reach the same action - see [Template Dialog → Keep actions consistent](/examples/dialog-template#keep-actions-consistent-always-render-them-through-df-actions), and [`@dynamicforms/vuetify-inputs`](:vuetify-inputs:) for the `Action` / `df-actions` API. |

Dialogs share one stack, and a `df-modal` is shown only while its entry is on top, so of several open
`<df-modal>`s one is on screen. A template dialog's entry is pushed when `model-value` goes true and removed when it
goes false or the component unmounts. A dialog of the [`modal` service](./modal-service) is pushed and removed by
the service and stays on the stack when the `df-modal` drawing it unmounts; the next
[`<modal-view>`](./modal-view) that mounts draws it again.

## Global defaults

`setDfModalDefaults(defaults: Partial<DfModalDefaults>)` sets the values a `<df-modal>` uses for a prop it is not
given, directly or through the [`modal` service](./modal-service)'s `ModalOptions`:

```typescript
import { setDfModalDefaults } from '@dynamicforms/vuetify-modal-form-kit';

setDfModalDefaults({ titleColor: 'primary' });
```

| Default | Falls back for | Description |
| --- | --- | --- |
| `titleColor` | `color` | Title bar background colour applied where a dialog states none of its own. |
| `actions` | the default actions of the `modal` service | `Partial<DialogActionFactories>`: factories that replace the built-in `close`, `yes` and `no` of `modal.message()` and `modal.yesNo()` - see [Default actions](./modal-service#default-actions). |

The defaults are reactive: a later call changes every open and future dialog that states no `color` of its own.
`DynamicFormsModalFormKit.install()` takes the same object as `modalDefaults` (see
[Getting Started](/guide/getting-started)). `setDfModalDefaults` does not depend on `install()`: a `<df-modal>`
used without `app.use(DynamicFormsModalFormKit)` reads the defaults as well.

## Title bar actions

An action of the `actions` prop whose value states `titleBar: true` is drawn by `df-modal` in the title bar, as an
icon button before the [close button](#the-close-button):

- The button shows the action's `icon`, also where `showIcon` is false. Its `label` is the button's `aria-label` and
  `title`, also where `showLabel` is false, and its `passthroughAttrs` are bound to the button.
- The action's `visibility` applies as in `<df-actions>`: `'suppress'` draws no button, `'hidden'` hides it (`d-none`)
  and `'invisible'` keeps its place empty.
- A click runs the action's `execute()`, as a click on a `<df-actions>` button does. In a dialog of the
  [`modal` service](./modal-service), the action settles the dialog with its name.
- The button is disabled while the action is not [reachable](#keyboard-shortcuts): while another action of the
  dialog runs, and while the action itself runs.
- Enter and Escape do not run a title bar action unless it also states `defaultConfirm` or `defaultReject`. A title bar
  action that states `defaultReject` is the dialog's [close button](#the-close-button): the dialog draws its own button
  for it, with its icon, and no `x`.
- A long title is clipped before the buttons. The buttons do not make the title bar taller.
- `titleBar` is a flag of the whole action, like `defaultConfirm`: a breakpoint's `titleBar` is not read. The package
  adds it to the `ActionRenderOptions` type of `@dynamicforms/vuetify-inputs`; `isTitleBarAction(action)` reads it.

A title bar action is an ordinary action of the dialog, not its reject action: the close button and Escape still run
the `defaultReject` action. Use it for a button that closes the dialog with a result of its own, e.g. a Minimise
button that leaves a long operation running and hides its dialog:

```typescript
import { ExecuteAction } from '@dynamicforms/vue-forms';
import { Action } from '@dynamicforms/vuetify-inputs';
import { isTitleBarAction } from '@dynamicforms/vuetify-modal-form-kit';

const minimise = new Action({
  value: { name: 'minimise', label: 'Minimise', icon: 'mdi-window-minimize', titleBar: true },
});
const cancel = new Action({ value: { name: 'cancel', label: 'Cancel', defaultReject: true } });
const actions = [minimise, cancel];
const rowActions = actions.filter((action) => !isTitleBarAction(action));
minimise.registerAction(new ExecuteAction(() => { isOpen.value = false; }));
cancel.registerAction(new ExecuteAction(() => { isOpen.value = false; }));
```

```vue
<df-modal v-model="isOpen" :title="title" :actions="actions">
  <template #body>...</template>
  <template #actions>
    <df-actions :actions="rowActions" class="d-flex justify-end" style="gap: 0.5em" />
  </template>
</df-modal>
```

`df-modal` does not draw the `actions` slot's content in the title bar, so the `<df-actions>` of a template dialog
gets the actions without the title bar ones; otherwise the action has a second button in the actions row.
[`<modal-view>`](./modal-view) leaves them out of its `<df-actions>` itself. The
[Title bar actions](/examples/dialog-title-bar) example runs both.

## The close button

The `x` in the title bar runs the action Escape runs: the `defaultReject` action of the `actions` prop that is
[reachable](#keyboard-shortcuts). The dialog draws the `x` only while there is such an action and it is not a
[title bar action](#title-bar-actions). Its `aria-label` and `title` are the library's
[translation](/guide/getting-started#translating-the-library-s-strings) of `Close`. A dialog of the
`modal` service therefore settles from the `x` with that action's key - `'close'` from `modal.message()`, `'no'`
from `modal.yesNo()`.

To give a dialog an `x`, give it a `defaultReject` action, e.g. `defaultDialogActions.close()`; the same action answers
Escape. There is no prop for the `x`: the button and the keystroke are present or absent together.

## Accessible name

The element with `role="dialog"` is named by the title: its `aria-labelledby` points at the title bar's title, whose
id is unique to the `df-modal`. The name is the text of the `title` prop, or of the `title` slot where it is given;
the icon is not part of it. A `title` of plain text, Markdown or HTML whose text is blank names nothing, and the dialog
has no `aria-labelledby`; a `title` that is a component is taken to render text.

`ariaLabel` names the dialog instead: the dialog gets `aria-label` and no `aria-labelledby`. Set it for a dialog
without a title, and for one whose title does not say what the dialog is for. A dialog of the
[`modal` service](./modal-service) takes it from `ModalOptions.ariaLabel`.

## Focus

A shown dialog keeps focus inside it:

- Tab and Shift+Tab cycle through the dialog's controls: Tab on the last one moves to the first, Shift+Tab on the
  first to the last. Controls of the page behind the scrim are not reached.
- A click on the scrim leaves focus on the focused control.
- A select menu, a date picker, a `v-menu` or a dialog opened from the dialog takes focus while it is open. Tab in a
  `<df-select>` with its menu open moves on to the next control of the dialog.
- A dialog that closes returns focus to the element it opened from: the focusable element last pressed with a pointer
  since the last key press (macOS Safari and Firefox do not focus a button on click), else the element focused when it
  opened. Where focus has meanwhile moved to an element on screen outside the dialog, it stays there. Where the element
  it opened from is no longer on screen (removed, or hidden by `display: none`), the topmost dialog on screen takes
  focus; where there is no dialog, focus stays where the browser put it.
- A dialog covered by a dialog opened above it keeps its content mounted, hidden, until it closes. When it is shown
  again, it focuses the element that was focused in it when it was covered, the same element even where its content
  changed in the meantime. Where that element is gone or not on screen, the dialog itself takes focus.
- A dialog from code covering another dialog from code takes the place of that dialog in `<modal-view>`, which renders
  the body anew for each dialog: the dialog itself takes focus, both when the dialog above opens and when it closes.

## Keyboard shortcuts

`df-modal` listens to `keydown` on the document while it is mounted, and acts on a key only while it is shown and
its overlay is the topmost one:

- **Enter** executes the reachable action of the `actions` prop whose value states `defaultConfirm: true`. It does
  nothing while focus is in a `<textarea>` or a `contenteditable` element, which take Enter as a newline, or on a
  button, a link or a `role="button"` element inside a dialog, which Enter activates: a focused action button runs its
  own action, a menu button opens its menu. Enter in a text field that opens a picker, such as `<df-date-time>`,
  executes the action; a `<df-select>` takes Enter itself and opens its menu.
- **Escape** executes the reachable action whose value states `defaultReject: true`. The dialog is `persistent`, so
  without such an action Escape does nothing.

Key repeats and keys pressed while an input method composes text are ignored. Keystrokes whose default was already
prevented are ignored too: one press starts one run. Escape from a `contenteditable` element is the exception: a rich
text editor (ProseMirror, used by `<df-rtf-editor>`) prevents the default of every Escape typed into it, so the
prevented default does not mean the editor used the key. A component inside such an editor that takes Escape for
itself stops its propagation.

One Escape closes one overlay, the topmost one. An overlay above the dialog - a `<df-select>` menu, a `<df-date-time>`
picker, a `v-menu`, a tooltip, a dialog opened from this dialog - takes the key, and the dialog stays open; the next
Escape reaches the dialog. The dialog's overlay root has the class `df-modal`, and Enter and Escape act only while an
overlay of that class has the highest z-index of the active overlays in `.v-overlay-container`, both when the key is
pressed and when it reaches the document. The first check runs in the capture phase on `window`, before the
component that has focus sees the key: a select closes its menu on its input's `keydown`, and the menu is gone by the
time the key reaches the document. The second check leaves a key that opens an overlay to that overlay. Snackbars
are not counted; tooltips are counted for Escape, which closes them, and not for Enter.

Vuetify gives each overlay the next z-index of its stack when the overlay activates, so the active overlay with the
highest z-index is the topmost one on screen and the one a click reaches. The keyboard reaches the same dialog as the
mouse.

Vuetify acts on Escape for an overlay - closes a menu, picker or tooltip, emits the dialog's `keydown` event - only once
the overlay is the top one of its stack, which it sets in a timer queued when an overlay activates or deactivates, and
drops an Escape pressed before that timer. While a dialog is open, `df-modal` holds such an Escape back in the capture
phase on `window` and dispatches it again after the timer, to the element focused at that time (inside an open shadow
root, the focused element of the shadow root). An Escape pressed right after a dialog opens, right after a menu opens
inside it, or right after an overlay above it closes, reaches the topmost overlay, under the rules above. Enter on its
own is not held back: Vuetify answers Enter without the timer. The held-back Escape is stopped, not prevented: the
browser's default actions of the key run when it is pressed, and `preventDefault()` on the copy does not cancel them.

The keys pressed after a held-back Escape (their `keydown`, `keypress` and `keyup`) are held back with it and dispatched
again after it, in the order pressed, each in its own task and to the element focused at that time. Their default
actions run when they are pressed, except a click: Enter on a button, a link or a `<summary>`, and Space on a button, a
checkbox, a radio button or a `<summary>`, have their default prevented, and their copy clicks the element focused when
it is dispatched, unless a listener prevents the copy's default. The keys dispatched again are not `isTrusted`, and a
`window` capture listener registered while no `df-modal` is mounted receives each held-back key twice: the listener
`df-modal` adds when the first one mounts is removed when the last one unmounts.

An action is reachable while its [`executable`](:vue-forms:/api/action.html) is `true`, that is when all of these
hold:

| Read | Reachable when |
| --- | --- |
| `effectiveEnabled` | `true`: the action and every container above it have `access` `'editable'`. A `Group` that is not editable takes all its actions out of reach. |
| `visibility` | `'full'`. An action at `'hidden'`, `'invisible'` or `'suppress'` is not on screen and not reachable. |
| `busy` | `false`. `busy` is `true` from the call to `execute()` until the run settles, so a second Enter does not start a second run. |
| `canExecute()` | `true` for every `ExecuteAction` registered on the action. A `SubmitAction` returns `false` while its target is invalid or a validation is running. |

`<df-actions>` disables a button while its action is not `executable`, and shows it `loading` while the action is
busy. While an action of the `actions` prop is busy, the dialog takes its other actions, its
[title bar actions](#title-bar-actions) among them, and the close button out of reach, so it settles only with that
action's answer.

A handler that rejects is passed to `app.config.errorHandler`, with `'df-modal keyboard shortcut'` as the info
string, or to `console.error` where the app has no handler; a document listener has no Vue error handling of its
own. A handler that ends the run with an `AbortEventHandlingException` does not reject: `execute()` resolves with the
exception, for a synchronous and an `async` handler alike, and neither route is used.

`defaultConfirm` and `defaultReject` are set on the action's `value`. In `<df-actions>` they also set the button's
colour, `primary` and `secondary` (see [`@dynamicforms/vuetify-inputs`](:vuetify-inputs:)):

```typescript
const loginAction = new Action({ value: { name: 'login', label: 'Log in', defaultConfirm: true /* ... */ } });
```

The dialog reads the two flags with vuetify-inputs' `getRenderOptionsForBreakpoint()`, the function `<df-actions>`
draws the button with. `ActionBreakpointRenderOptions` does not include them, so a flag stated inside a breakpoint is
a type error, and the screen width does not change which action Enter or Escape runs.

Enter and Escape call `execute()` on the same `Action` instance a click on the `<df-actions>` button does. This holds
for `<df-modal>` in a template (see [Template Dialog](/examples/dialog-template#keyboard-shortcuts)) and for the
dialogs of the `modal` service, where [`<modal-view>`](./modal-view) passes the actions to both.
