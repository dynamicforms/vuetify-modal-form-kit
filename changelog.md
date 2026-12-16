# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.12.7] - 2026-12-16

### Fixed

- `custom()` with `options.form` drew both its component and the layout of one input per `Field` member that
  `message()` and `yesNo()` generate from the same form, so every field appeared twice. `custom()` now draws only its
  component in the dialog body. The dialog still draws the form's own errors below the body, and the form's `Action`
  members are its buttons. A string, `MdString` or `HtmlString` written to the dialog's `props.message` gets the
  generated layout below it, as in `message()`.
- `custom()` warns in the console, once per form, when it is given an `options.form` with a member that is not an
  `Action` and `componentProps` does not hold the form: a `Field` the component does not render is not on screen,
  yet still validates and counts in `form.valid`.

## [0.12.6] - 2026-12-11

### Fixed

- An Escape pressed as an overlay opens or closes while a dialog is open reaches the topmost overlay. Vuetify acts on
  Escape for an overlay only after a timer queued when an overlay activates or deactivates, and drops an Escape
  pressed before it; the dialog dispatches such an Escape again after that timer. A menu, picker or tooltip that opens
  inside a dialog closes on it, and an application's `keydown` listener on `<df-modal>` receives it as the dialog
  opens and as an overlay above the dialog closes. One Escape still closes only the topmost overlay. A key pressed
  while such an Escape is held back releases it at once, before the key reaches the page, so the keys keep their
  order.

## [0.12.5] - 2026-12-10

### Added

- `ariaLabel`: a prop of `<df-modal>`, an option of `ModalOptions` and a property of a dialog's `props`, that names a
  dialog without a title, or one whose title does not name it, through `aria-label`.

### Fixed

- A dialog with a title has an accessible name: its `role="dialog"` element points at the title through
  `aria-labelledby`, with an id unique to the dialog. This holds for `<df-modal>` and for the dialogs of
  `modal.message()`, `modal.yesNo()` and `modal.custom()`. The icon is not part of the name.

## [0.12.4] - 2026-12-03

### Added

- Title bar actions: an action whose value states `titleBar: true` is drawn as an icon button in the dialog's title
  bar, before the close button, and not in the actions row. It runs like any other action of the dialog; the close
  button and Escape still run the `defaultReject` action, and a title bar action that is the `defaultReject` one
  replaces the close button. A dialog of the `modal` service given only title bar actions gets its default actions.
  `isTitleBarAction(action)` reads the flag.

### Changed

- The package is published from GitHub Actions through trusted publishing. The npm package carries a provenance
  statement linking it to this repository's workflow run and commit.

### Fixed

- The close button in the title bar is named: its `aria-label` and `title` are the library's translation of `Close`.
- A long dialog title is clipped before the title bar buttons instead of running under them.

## [0.12.3] - 2026-12-02

### Fixed

- While an action of a dialog runs, its other actions, Enter, Escape and the close button are disabled until it answers.

## [0.12.2] - 2026-12-01

### Fixed

- A dialog settles on the answer of the action the user ran in it also where another dialog opened above it before
  an `async` executor returned, e.g. a notice shown while a save request runs. The dialog above stays on screen. Before,
  the dialog stayed open with its action done, so the outcome depended on how fast the executor answered.
- Stacked dialogs sharing an action: the dialog that was on top when the action started settles, also where the
  `ExecuteAction` was registered after the dialogs opened.

## [0.12.1] - 2026-11-30

### Fixed

- A dialog keeps focus inside it: Tab and Shift+Tab cycle through its controls instead of reaching the page behind
  the scrim, and a click on the scrim leaves focus on the focused control.
- A dialog that closes returns focus to the element it opened from, the button pressed with a pointer included where
  the click did not focus it (macOS Safari, Firefox). Where that element is no longer on screen, the topmost dialog
  takes focus, and where there is none, focus stays where the browser put it.
- A dialog covered by a dialog above it keeps its content mounted until it closes, and when shown again focuses the
  element that was focused in it, or itself where that element is gone. A dialog from code covering another dialog from
  code focuses the dialog itself.

## [0.12.0] - 2026-11-30

### Changed

- **Breaking:** the peer dependencies are `vuetify` `^4.3.5` and `@dynamicforms/vuetify-inputs` `^0.17.0`; Vuetify 3
  is not supported.
- **Breaking:** `FormBuilder` rows: `dense` is removed; `density: 'compact'` sets the same spacing.
- `FormBuilder` rows render `align`, `align-content` and `justify` with their breakpoint variants as Vuetify's utility
  classes (`align-center`, `justify-md-space-between`), and columns render `order` with its variants and `alignSelf`
  as utility classes (`order-first`, `align-self-center`), so Vuetify reports no deprecated prop.
- The fullscreen thresholds of the dialog sizes follow Vuetify 4's display breakpoints: `small` below 600px, `medium`
  below 840px, `large` below 1145px, `x-large` below 1545px.
- Buttons follow Material Design 3: their labels are not uppercase.
- The close button in a dialog's title bar draws the icon alias `$close` of the application's Vuetify icon set.

### Added

- `FormBuilder` rows: `density` (`'default'`, `'comfortable'`, `'compact'`) and `gap`, a size or `[x, y]`, with the
  variants `gap-sm` to `gap-xl`.

### Fixed

- One Escape closes one overlay: Escape over a `<df-select>` menu or a tooltip in a dialog closes the menu or the
  tooltip and leaves the dialog open. The dialog checks that it is the topmost overlay when the key is pressed, before
  the focused component closes its menu.
- Escape in a `<df-rtf-editor>` inside a dialog runs the dialog's `defaultReject` action.
- Enter on a focused button, link or `role="button"` element inside a dialog activates that control instead of running
  the dialog's `defaultConfirm` action: a menu button opens its menu, and a focused action button runs its own action.
- Enter and Escape that confirm or cancel text an input method (IME) composes do not run the dialog's actions.

## [0.11.3] - 2026-11-30

### Fixed

- `<df-modal>` without a `title` no longer fails to render its title bar.

## [0.11.2] - 2026-11-27

### Added

- `modal.openCount`: the number of dialogs on the dialog stack, those the `modal` service opened and `<df-modal>`
  dialogs whose `v-model` is `true`. Reactive.

### Changed

- `@mdi/font` is no longer a peer dependency: the default actions name `mdi-*` icons, which the application's
  Vuetify icon set draws.

## [0.11.1] - 2026-11-14

### Changed

- Requires `@dynamicforms/vuetify-inputs` 0.16.0.

## [0.11.0] - 2026-10-20

### Changed

- **Breaking:** requires `@dynamicforms/vuetify-inputs` 0.15.0 and `@dynamicforms/vue-forms` 3.0.0-alpha.3, whose
  error codes carry their library's namespace: `vue-forms.<code>` and `vuetify-inputs.<code>`.
- The documentation's `errorText` examples and demos use namespaced codes: they split a code at its last `.` and
  map the namespace through the libraries' `ERROR_NAMESPACE` constants to a translation key prefix, e.g.
  `vue-forms.required` to `libs.vue-forms.required`. The demos' own code is `app.invalid_email`.

## [0.10.0] - 2026-10-13

### Added

- The promise the `modal` service returns carries `props`: the open dialog's `title`, `message`, `size`, `form`,
  `actions`, `color`, `icon` and `components`, reactive and writable. A write changes the dialog on screen.
- `useDialog()` returns the dialog a component in its body is rendered in.
- `defaultDialogActions`, the factories of the `close`, `yes` and `no` actions of `modal.message()` and
  `modal.yesNo()`, and `setDfModalDefaults({ actions })`, which replaces them.
- The `translate` and `translateNamespace` options of the plugin and `translateStrings()` translate the labels of the
  default actions; the keys are `Close`, `Yes` and `No`, under `df_modal` by default.
- `custom()` takes a component as well as a name, and resolves a name against `options.components` before the
  globally registered components; so does a `SimpleComponentDef` at the top of `message`. `CustomOptions.model`
  binds refs to the component's props both ways.
- `useTeleportAnchors(names)`: one `useTeleportAnchor()` per name, keyed by the name.
- Server-side rendering in the documentation: the setup, what the server renders, and the state that is one per
  process.
- `<df-modal>`'s `errors` slot, below the body, draws the errors of `formControl` itself - a group validator's,
  or those a submit handler wrote to the group - through `<df-input-hint>` by default, those vuetify-inputs'
  `useShownErrors()` shows. `<modal-view>` draws them for the dialog's `form`.

### Changed

- **Breaking:** requires `@dynamicforms/vue-forms` 3.0, `@dynamicforms/vuetify-inputs` 0.14.1 and
  `@dynamicforms/translatable` 0.3. `title` and `message` take the `RenderableValue`, `MdString`, `HtmlString` and
  `SimpleComponentDef` of `@dynamicforms/vuetify-inputs`, and the dialog renders them with its `MessagesWidget`.
  HTML content is an `HtmlString`: `SimpleComponentDef` has no `componentVHtml`, and an `innerHTML` in its
  `componentProps` is dropped.
- **Breaking:** the default actions of `modal.message()` and `modal.yesNo()` are this library's: their labels are
  its translations of `Close`, `Yes` and `No`, not vuetify-inputs', and their icons are `mdi-close` (`close`, `no`)
  and `mdi-check` (`yes`), where they were `ion-close-outline`, `ion-thumbs-up-outline` and
  `ion-thumbs-down-outline`. `yes` is drawn in the `success` color and `no` in the `error` color.
- `vue-markdown-render` is no longer a peer dependency; vuetify-inputs renders the markdown.
- A size that names none - in `ModalOptions.size`, `df-modal`'s `size` prop, `props.size` or
  `resolveDialogSize()` - is `'default'`, with a console warning, where it threw an `Error`.
- Enter and Escape reach an action only while its `executable` is `true`, so not while one of its handlers returns
  `false` from `canExecute()`, as a `SubmitAction` does on an invalid form.
- **Breaking:** a column's `offset` takes an integer 0 to 11 and its `order` an integer 0 to 12, `'first'` or
  `'last'`; another value is dropped. The `xs` variants of the per-breakpoint row and column props (`align-xs`,
  `offset-xs`, ...) are removed from the types and dropped from the props: `v-row` and `v-col` have none.
- `registerVuetifyComponents` leaves a component the app has registered under the same name registered.
- `simple()` on a `FormBuilder` adds no row for a call that throws.
- `.close(value)` on a settled dialog does nothing; it overwrote `.payload`.
- `custom()`'s `title` takes a `RenderableValue`, as the other methods' do.
- `TeleportAnchor.target` is typed `ComputedRef<string>`, and the `body` slot of `DfModalSlots` takes
  `{ formControl: Form.Group | undefined }`.

## [0.9.0] - 2026-10-01

### Changed

- **Breaking:** requires `@dynamicforms/vue-forms` 2.0.2 and `@dynamicforms/vuetify-inputs` 0.12.1
  (`peerDependencies` `^2.0.2` and `^0.12.1`). An element's `visibility` is a string - `'full'`, `'invisible'`,
  `'hidden'`, `'suppress'` - and `access` replaces writes of `enabled`; see the vue-forms migration guide.
- **Breaking:** `DialogSize` is the string type `'small' | 'medium' | 'large' | 'x-large' | 'default'` rather than an
  enum. `ModalOptions.size` and `df-modal`'s `size` take a size or one of its shorter names (`'lg'`, `'modal-lg'` ...),
  and a value that names no size throws where it fell back to the default. `DialogSize.fromString` and `.isDefined` are
  replaced by `resolveDialogSize()` and `isDialogSize()`, and `dialogSizes` lists the sizes.
- `<modal-view>` no longer warns about a nested `Group` or `List` member whose `effectiveAccess` is `'disabled'`: it
  is sent nowhere and not validated, so leaving it off the screen hides nothing the form answers for.

## [0.8.0] - 2026-09-01

### Changed

- **Breaking:** Bumps the `@dynamicforms/vue-forms` peer range to `^1.0.0` and `@dynamicforms/vuetify-inputs` to
  `^0.11.0`, both of which now depend on `@dynamicforms/translatable` for reactive string translation. Nothing in
  this package's own code or public surface changes; an application on an older release of either peer needs to
  upgrade it alongside this package.

## [0.7.8] - 2026-08-26

### Added

- `setDfModalDefaults(defaults)` sets reactive fallback values every `<df-modal>` reads for a prop it wasn't
  itself given - directly, or through the `modal` service, which renders through `<df-modal>` as well. `titleColor`
  is the first one, applied as the title bar's `color` where a dialog states none of its own.
  `DynamicFormsModalFormKit.install()` accepts the same shape under a new `modalDefaults` option, as a convenience
  for setting it once at startup; the setter itself works independently of `install()` having run.

## [0.7.7] - 2026-08-25

### Added

- `<FormRender>` emits `breakpoint` with the currently resolved breakpoint, once immediately and again on every
  change. A resolved layout can rearrange which row or column holds a `teleportAnchor()` cell between breakpoints,
  which makes Vue recreate that cell's `<div :id>` instead of patching it in place; a `<Teleport :to>` only
  re-resolves its target when the `to` string itself changes, so it otherwise keeps pointing at the removed
  element and the teleported content renders empty. Key a `<Teleport>` on this emit to force it to remount and
  re-resolve alongside the anchor.

### Changed

- The peer dependency moves to `vue` `^3.5.32`: keying a `<Teleport defer>` on the new `breakpoint` emit needs
  [vuejs/core#14642](https://github.com/vuejs/core/pull/14642), which fixed a deferred `Teleport` losing its
  content when it updates - here, remounts on a new key - before its deferred mount runs.

## [0.7.6] - 2026-08-25

### Added

- `VuetifyInputsComponentBuilder.dfImage(props)`, typed to `DfInputComponentProps.DfImageProps`, for the
  `df-image` component `@dynamicforms/vuetify-inputs` 0.10.1 adds. The peer dependency moves to `^0.10.1`.

## [0.7.5] - 2026-08-25

### Added

- `ComponentBuilderBase.teleportAnchor(idRef)` adds a `<div>` anchor to the layout and writes the id it generates
  into an empty `idRef`, reusing what's already there otherwise, for a consumer's own template to target with
  Vue's `<Teleport>`. A field's actual markup and `v-model` then live in the template, while `FormBuilder` still
  supplies where it lands in the layout - including across the field's own breakpoint redeclarations, which pass
  the same ref.
- `useTeleportAnchor()` pairs an id ref with the `'#'`-prefixed Teleport target string built from it, ready to
  hand to `<Teleport :to="...">`.
- `<FormRender>` warns if the layout it is about to render carries the same id on more than one component, since
  a `<Teleport :to="'#' + id">` only ever reaches the first element bearing it.

## [0.7.4] - 2026-08-22

### Changed

- The peer dependency moves to `@dynamicforms/vuetify-inputs` `^0.10.0`.

## [0.7.3] - 2026-08-21

### Added

- A field states the component it is drawn as. `new Form.Field({ value: false, component: 'df-checkbox' })` is a
  checkbox in the layout `modal.message()` / `modal.yesNo()` generate, where every `Field` was a `<df-input>`
  whatever it held. `component` is a key this library declares on `@dynamicforms/vue-forms`' `Extras`, so every
  element carries it, and it takes `DfInputComponentTag` - the tag of any component
  `@dynamicforms/vuetify-inputs` draws with. A field that states none is drawn as a `<df-input>`.
- `VuetifyInputsComponentBuilder.byTag(tag, props)` builds the component a tag names, through the `df*` method
  that owns the tag where there is one and through `generic(tag, props)` where there is none. A layout built from
  data - one that reads the tag rather than writing it - therefore produces exactly what the hand-written method
  produces, and a tag the peer gains before this builder has a method for it still reaches the layout.
- `VuetifyInputsComponentBuilder.dfInputHint(props)` and `.dfLabel(props)`, typed to
  `DfInputComponentProps.DfInputHintProps` and `DfLabelProps`, which `@dynamicforms/vuetify-inputs` 0.9.2 exports.
  The builder has one method per component that library draws with; the two had to go through `generic()` with
  `props: any`.

### Changed (breaking)

- `ColumnProps.offset` is `number` and `ColumnProps.order` is `number | 'first' | 'last'`, where both were
  declared `number | 'auto' | boolean`. `<v-col>` renders each into the class `offset-<value>` / `order-<value>`,
  and Vuetify's stylesheet declares neither `offset-auto` nor `order-auto` nor a boolean form, so the declared
  type is now what the serialized props keep. `order: 'first'` and `order: 'last'` are real classes and survive
  where they were dropped silently; an `'auto'` or a boolean, which rendered nothing either way, is a compile
  error rather than a value that vanishes.
- A form breakpoint serializes as `FormJSONBreakpoint` (`Partial<FormJSON>`), reached through
  `FormLayout.FormJSONBreakpoint`, where it was typed as a whole `FormJSON`. A breakpoint states only what it
  changes, so one that says nothing about the rows omits the key, and stating it that way needed a cast. `rows`
  is optional on a read breakpoint with it: `json.md.rows.length` compiled and does not, and reads
  `json.md?.rows ?? []`.

### Changed

- The peer floors move to `@dynamicforms/vue-forms` `^0.17.1` and `@dynamicforms/vuetify-inputs` `^0.9.2`. Both
  releases exist to close findings this library raised, and the workarounds they replace are gone: nothing this
  library exports was renamed or removed, and the two peers are one upgrade.
- `<modal-view>` supplies `@dynamicforms/vuetify-inputs`' own `dfInputComponentsByTag` as the map a dialog body
  resolves component names against, in place of a nine-name list written out here. The caller's `options.components`
  still win over it, and a component the peer gains is drawable in a dialog the moment the peer is upgraded -
  `df-label` and `df-input-hint` are two the list did not name.

### Fixed

- An `AbortEventHandlingException` raised by an asynchronous handler is an answer, as one raised by a synchronous
  handler already was: `action.execute()` resolves with the exception, the dialog stays open, and a keyboard
  shortcut reports nothing to `app.config.errorHandler`. Every handler that awaited `supr` - which is every
  handler wrapping an asynchronous executor - rejected instead, and the dialog resolver caught the abort itself to
  restore the contract. `@dynamicforms/vue-forms` 0.17.1 converts it at the trigger, and that catch is gone.
- `<df-modal>` reads an action's render options through `getRenderOptionsForBreakpoint()`, the resolution
  `<df-actions>` draws the button from, rather than casting the raw value for `defaultConfirm` / `defaultReject`.
  The button and the keystroke now answer one reading of the action. The resolver dropped both flags before
  `@dynamicforms/vuetify-inputs` 0.9.2, which is why the cast was there.
- An action option that only a breakpoint states is resolved at that breakpoint, so a dialog button stating
  `md: { icon: 'save-outline', showIcon: true }` over a value that names no icon draws one from `md` up. The
  cascade read the fields taking part in it off the base, and an action's value carries each option as a member
  of its own, so an option the base did not name was dropped at every width. A row, column or form layout is
  unaffected: each of those carries its children under one key the base always states.

## [0.7.2] - 2026-08-21

### Added

- `ModalOptions.components` states components the dialog body may name, over the nine `df-*` ones `<modal-view>`
  supplies. A component the application wrote reaches `modal.custom()` and a `FormBuilder` layout without being
  registered globally, and a built-in name given here is replaced for that dialog alone.
- `CloseablePromise.payload` carries what the executor of the action that settled the dialog returned. The promise
  goes on resolving with the action's key, which stays a `string` a `switch` reads; the payload is read off the
  promise after awaiting it. A dialog closed through `close(value)`, or settled by an action that produced
  nothing, carries none.
- `<df-modal>` draws the header close button for the action Escape reaches, and a click on it runs that action.
  A dialog opened through the `modal` service therefore settles with the action's own key - `'close'` from
  `message()`, `'no'` from `yesNo()` - where the button used to emit `update:model-value(false)`, which takes a
  service-owned dialog off the screen and leaves its caller's promise waiting.

### Changed (breaking)

- `<df-modal>`'s `closable` prop is gone. Whether the header carries an `x` is the same question as whether
  Escape reaches an action: the button is that action's click-target, so a dialog that states a reachable
  `defaultReject` action carries one and a dialog that states none carries nothing the button could do. A
  template dialog that passed `closable` and states no such action states `Action.closeAction()` instead, which
  answers both the button and the keystroke.

### Changed

- One `<modal-view>` draws the dialog stack. A second mounted view warns, as it did, and now renders nothing
  rather than drawing the same dialog over a second overlay; it takes the drawing over if the view that had it
  unmounts, so a route transition with both briefly mounted shows one dialog throughout.

### Fixed

- The `modal` service carries `options.components` onto the dialog it records, so what the caller states reaches
  the view that draws it.
- CI states that `changelog.md` names the version in `package.json`. A release carries both, written by hand in
  the pull request that makes it, and `changelog.md` ships inside the tarball, so a heading that was never
  bumped shipped notes for the release before it.

## [0.7.1] - 2026-08-21

### Added

- `DfModalProps`, `DfModalSlots`, `FormRenderProps` and `ComponentRenderProps` are top-level exports. All four were
  declared in `dist/index.d.ts`, where the components' own declarations refer to them, and exported from nothing, so
  a component wrapping `<df-modal>`, `<form-render>` or `<component-render>` had no name for the props it forwards.
- CI type-checks `dist/index.d.ts` against the lowest `vue` the declared peer range admits, and builds the package and
  loads the built artifact on the node floor `engines.node` states. The declarations name Vue's own types, whose
  arity moves between Vue patch releases, so what the tarball ships can need a newer Vue than the range promises
  without a single source file saying so.
- `changelog.md` ships in the tarball, alongside `dist`, the readme and the licence.

### Fixed

- An Escape that a non-persistent overlay above the dialog consumes does not also reject the dialog. Vuetify's
  `VOverlay` closes a `<df-select>` menu or a `<df-date-time>` picker from a `window` keydown listener of its own and
  never calls `preventDefault()`, so the one keystroke closed the menu and rejected the dialog behind it. The dialog's
  overlay root carries a `df-modal` class, and Enter and Escape reach an action only while an overlay of the dialog's
  own holds the highest z-index in `.v-overlay-container` - the reach a click has.
- Unmounting the `<modal-view>` a dialog is drawn in leaves that dialog on the stack, and a `<modal-view>` mounted
  afterwards shows it, still settling the promise its caller holds. `<df-modal>` owns the stack entry of a template
  dialog alone - one it was given no `dialogId` for - which is the rule it already applied when its `model-value`
  changed; on unmount it removed the entry whoever owned it, so an api-owned dialog left the stack while its
  definition and its unsettled promise stayed behind and nothing could reach it again.
- A dialog opens with a button that can settle it where every action the caller states is at `DisplayMode.SUPPRESS`.
  `<df-actions>` draws no button for a suppressed action, so such a dialog reached the screen with nothing on it and
  no keyboard route out of it. The default `close`, or `yes` / `no`, is stated where nothing the caller passed in
  `options.actions` or declared on `options.form` is drawn. The read is the one the actions carry as the dialog
  opens: an action raised to `FULL` or dropped to `SUPPRESS` afterwards neither removes the dialog's own buttons nor
  adds them.
- `FormBuilder.simple()`, `Row.simple()` and `Column.simple()` answer `undefined` for a key a runtime probes a value
  with - every symbol, plus `then`, `toString`, `valueOf` and `toJSON` - where they answered a component-adding
  function for every key. Returning a layout built through `simple()` out of an `async` function awaited it, which
  reads `then`: that opened a row and a column and called `then` on the component builder, which declares no such
  method, so the `await` threw `TypeError: cmpt[prop] is not a function` over builder methods the caller never
  called. `JSON.stringify()` of the proxy and a console inspection of it built the same phantom row.
- `ComponentJSON.props` is `T | null`, which is what `Component.toJSON()` emits for a component carrying no props.
  The serialized output is unchanged; TypeScript code reading a prop off a serialized component narrows the `null`.
- The readme, the getting-started guide and the migration guide state what a CommonJS consumer needs. Node supports
  `require()` of an ES module from 22.12, which `engines.node` states, but this package imports Vuetify's component
  entries - directly and through `@dynamicforms/vuetify-inputs` - and each of those imports its own stylesheet: the
  path runs through a bundler that answers for `.css`, not through plain node.

## [0.7.0] - 2026-08-20

### Changed (breaking)

- The peer dependencies move to `@dynamicforms/vue-forms` `^0.17.0`, `@dynamicforms/vuetify-inputs` `^0.9.1` and `vue`
  `^3.5.2`, and `engines.node` is `>=22.12`. `lodash-es` moves to `^4.17.21`: 4.17.12, which the declared range
  admitted, throws `ReferenceError: root is not defined` out of `_createRound.js` the moment anything imports it.
  The first three go together: vuetify-inputs requires vue-forms 0.17.0, and the vue and node floors are
  what those two libraries themselves demand. Nothing this library exports was renamed or
  removed; the work is in the consuming application's own use of the peers, which
  [the migration guide](/guide/migration) points at.
- The package is ESM-only. The UMD artifact, the `main` field, the `require` export condition and `dist/index.d.cts`
  are gone, and with the UMD the `window` global it defined, for which there is no replacement. Neither entry point it
  named could be loaded. Loaded through `require()` it requires `@dynamicforms/vue-forms`, and that package has shipped
  no CommonJS build since its 0.12.0. The script-tag path put the library at
  `window['dynamicforms-vuetify-modal-form-kit']['[name]']`, because `lib.name` was written with a `[name]` placeholder
  that nothing interpolates, and read every peer off a global none of them defines. A CommonJS consumer reaches the ESM
  build through `require()` of an ES module, which node supports from 22.12. A TypeScript consumer that emits CommonJS
  needs `moduleResolution: nodenext` on TypeScript 5.8 or later, which is where `require()` of an ES module is typed;
  `node16` reports `TS1479`, which is what `dist/index.d.cts` answered. `build.target` is `es2022`.
- `FormActions` and `<df-modal>`'s `actions` prop are `@dynamicforms/vue-forms`' `Action`, where they were the
  subclass `@dynamicforms/vuetify-inputs` exports. Both widen, so nothing that compiled stops compiling. What the
  dialog reads off an action is its value - `defaultConfirm` and `defaultReject` are members of `ActionRenderOptions`,
  which is where `<df-actions>` reads them too - so the subclass is what an action needs in order to render
  responsively, not what it needs to be a dialog button. Code that read `action.defaultConfirm` through the subclass
  accessor reads `(action.value as ActionRenderOptions).defaultConfirm`. This needs
  `@dynamicforms/vuetify-inputs` `^0.9.1`, which is where `<df-actions>` draws an action of either class; against
  0.9.0 it threw `TypeError: action.getBreakpointValue is not a function` as it drew the buttons.

### Added

- `<modal-view>` warns, once per form, about a member of the form it has no layout for. The layout it generates is one
  `<df-input>` per `Field`; a nested `Group` or `List` is not on screen, while still validating and still counted by
  `form.valid`. The warning names the members and points at passing a `FormBuilder` layout of your own.
- `scripts/verify-artifact.mjs`, which CI runs after the build. It imports the built ESM artifact, asserts the export
  list and the members of the `FormLayout` namespace, and exercises the fluent builder, a breakpoint and the JSON round
  trip. The specs import `src/`, so this is the only thing that loads what the package publishes.
- A `prepack` script that builds the package, so `npm pack` and `npm publish` ship what the current source compiles to.

### Fixed

- Executing an action settles the dialog it was opened into and no other. A registration belongs to an element's
  declaration, so one action chain serves every binding of that element and every dialog opened over one: the resolver
  answers only for the element it was registered on, and only while its own dialog is the one on screen. Two dialogs
  opened over two bindings of a single form each settle on their own.
- Nothing accumulates on the caller's actions. The resolver is dropped with `unregisterAction()` when the dialog
  settles. Opening N dialogs over the same `Action` instance - a module-level action, or a form kept across openings -
  used to leave N handlers registered on it, each holding a settled promise and a dead dialog id, and all of them ran
  on every later click.
- `await action.execute()` answers what the action's own chain returned. The resolver awaited the chain and returned
  nothing, so an executor's return value never reached the caller.
- An `AbortEventHandlingException` is an answer. `execute()` resolves with the exception rather than rejecting on it,
  the run ends, and the dialog stays open - an action that refuses to settle the dialog states so by aborting.
- A failing keyboard shortcut reaches `app.config.errorHandler`, with `df-modal keyboard shortcut` as its context.
  `execute()` is asynchronous and the Enter/Esc listener is on the document, so nothing wraps it the way Vue wraps a
  template handler and a rejecting handler surfaced as an unhandled rejection.
- Enter and Esc reach an action that is enabled all the way up, not one that merely carries `enabled` itself.
  Reachability reads `effectiveEnabled`, which is false where the action or any container above it is disabled.
  `<df-actions>` disables the button on the same read from `@dynamicforms/vuetify-inputs` 0.9.1, so a click and a
  keystroke reach the same set.
- A held Enter starts one run. `onKeydown` returns on a repeat event, and an action that is still running is
  unreachable while `busy`, so the second keystroke no longer starts a second run of a handler that has yet to settle.
- The generated layout keeps a label the element carries. `@dynamicforms/vuetify-inputs` 0.9.0 declares `label` on
  vue-forms' `Extras`, and a prop wins over what the element carries, so a generated `label` prop would override the
  one the caller declared on the field. The name-derived label is stated only for a field that carries none.
- A form member at `DisplayMode.SUPPRESS` is left out of the generated layout. It rendered nothing while still taking
  a row and a column of its own, which reached the screen as an empty gutter gap.
- `<component-render>` resolves the nested-form renderer in a `computed`. It read the `components` map once during
  setup, so a map that gains the renderer afterwards left the nested form rendering `undefined`.

## [0.6.1] - 2026-08-16

### Fixed

- `<form-render>` renders a plain JSON layout, which its `layout` prop has always declared it takes. The prop
  wrapped anything that was not a `FormBuilder` in `new FormBuilder(json)`, which kept the plain objects, so the
  first `row.toJSON()` threw `TypeError: row.toJSON is not a function`. A `FormBuilder` and the JSON its
  `toJSON()` produces now render the same thing, breakpoints and all.
- `.nestedForm(inner)` renders. `<component-render>` consulted the component map before the nested-form branch,
  and the renderer registers itself in that map under `FormBuilderName`, so the map always won and the nested
  layout was spread onto `<form-render>` as attrs instead of reaching its `layout` prop. Nested forms inherit the
  `components` map and resolve their own breakpoints, at any depth.
- `<df-modal>` binds its `<v-dialog>` one way. `v-model` wrote to a computed that has no setter; the update now
  travels through `onModelValueUpdate`.
- `FormBuilder.toJSON()` on a form with no rows produces a layout `<form-render>` renders.
- A breakpoint that states nothing about its children serializes without the key. `Row.toJSON()` omits `columns`
  and `Column.toJSON()` omits `components` for such a breakpoint, and `FormBuilder.toJSON()` leaves the
  breakpoint out entirely. An empty list is how a breakpoint states that it has none, so emitting one where the
  breakpoint said nothing erased what the breakpoint inherits the moment the JSON was read back.
- `DialogSize.isDefined(size)` reports whether the value names a size. It was `true` for every string, because
  the check routed through `fromString()`, whose fallback `DEFAULT` is itself a member of the enum. `fromString()`
  is unchanged and still returns `defaultDialogSize` for anything it does not recognise: a size handed to a dialog
  that is about to render ignores invalid values, while a caller asking whether a string names a size gets the
  truth. `DEFAULT` has no string identifier, so `isDefined('default')` is `false`.
- `cols-<breakpoint>` is gone from `ColumnProps`, and `Column.toJSON()` drops the key. `<v-col>` names
  per-breakpoint widths `sm` / `md` / `lg` / `xl` / `xxl`, so `cols-md` only ever reached the DOM as an inert
  attribute; naming one is now a type error rather than a layout that silently ignores it. Per-breakpoint widths
  go through `Column.breakpoint(name, colCallback)`. `offset-<bp>` and `order-<bp>` camelize onto real `<v-col>`
  props and are untouched.

### Added

- `FormBuilder.fromJSON()`, `Row.fromJSON()`, `Column.fromJSON()` and `Component.fromJSON()` lift a serialized
  layout into instances, and leave one that is already an instance alone. `Row` and `Column` constructors take
  either their props or their JSON.
- `modal.yesNo()`, `modal.message()` and `modal.custom()` warn when no `<modal-view>` is mounted by the end of
  the tick. The dialog goes onto the stack with nothing rendering it, so no action can resolve it and the
  returned promise settles only through its own `.close(value)`. A dialog opened before a sibling `<modal-view>`
  mounts is supported and does not warn.

## [0.6.0] - 2026-08-15

### Changed (breaking)

- The peer dependencies move to `@dynamicforms/vue-forms` `^0.6.0`, `@dynamicforms/vuetify-inputs` `^0.8.1` and
  `vuetify` `^3.9`. The three go together: vuetify-inputs 0.8.1 requires the other two, and its 0.7.x line cannot be
  combined with vue-forms 0.6.0. Nothing this library exports was renamed or removed; the work is in the consuming
  application's own use of the peers, where `Field.create()`, `Action.create()`, `reactiveValue` and `IField` are gone.
- `package.json` `exports` declares a `types` condition per branch and the build emits `dist/index.d.cts` beside
  `dist/index.d.ts`. A consumer on `moduleResolution: bundler` / `node16` / `nodenext` resolved this package's types as
  `any` before, and a CommonJS consumer on `node16` reported TS1479.

### Added

- A migration guide at `/guide/migration`.
- `ModalOptions` and `FormActions` are exported as types. They are the parameter types of `modal.message()`,
  `modal.yesNo()` and `modal.custom()`, and could not be named by a consumer.
- `VBtn` to the components `registerVuetifyComponents: true` registers. `<df-modal closable>` renders one for its
  close button.

### Fixed

- A dialog opened while another is on screen is displayed. `<modal-view>` keeps one `<df-modal>` alive and swaps its
  `dialogId`; the component compared the stack against the id it was created with, so every dialog after the first
  stayed invisible and its promise could not settle.
- Row and column breakpoints reach the rendered grid. `<form-render>` resolved the form-level breakpoint only and
  serialized the rest without one, so `Row.breakpoint()` and `Column.breakpoint()` changed nothing. What such a
  breakpoint inherits follows from `@dynamicforms/vuetify-inputs` 0.8.1, which this release requires: props merge
  key by key, and columns or components come from the nearest smaller breakpoint that adds any. A breakpoint that
  adds none used to render an empty row or column; assigning an empty list is now the way to state that.
- A `Column` given no width no longer serializes `cols: false`. `<v-col>` defaults `cols` to `false` on its own,
  while stating it kept the column from inheriting a width at any breakpoint. `toJSON()` output changes
  accordingly: `props` is `{}` where it used to be `{ cols: false }`.
- Row props are bound onto `<v-row>`. `dense`, `align`, `align-content` and `justify` were serialized and dropped.
- `noGutters` survives the row props filter, which whitelisted the key under the spelling `no-gutters` while
  the value was written under `noGutters`.
- `align-content` is validated against the alignments it accepts. `space-between`, `space-around` and `space-evenly`
  were checked against `align`'s values and discarded, both for the base key and its breakpoint variants.
- Enter and Esc reach only the actions a click could reach. A `defaultConfirm` / `defaultReject` action that is
  disabled, or hidden through its `visibility`, is no longer executed from the keyboard.
- `ModalData.resolve` closes the dialog it settles. It held the bare promise resolver, so calling it left the dialog
  on the stack and on screen.
- `modal.isInstalled()` counts mounted `<modal-view>` instances instead of holding a flag that any one of them
  cleared on unmount.
- `vuetify` is external to the bundle. Only its subpaths were, so the library shipped a copy of the display
  composable.
- The `<v-col>` breakpoint demo in the documentation writes `col.props.cols`, which is where a column's Vuetify props
  live; `col.cols` was read by nothing.
- The documented plugin registration passes `{ registerComponents: true }`, without which `<modal-view />` does not
  resolve, and the stylesheet import points at `@dynamicforms/vuetify-inputs/styles.css` — this package emits no CSS
  and exposes no such subpath.
- The repository, issue and documentation links point at `github.com/dynamicforms/vuetify-modal-form-kit`. The
  previous URLs resolved to no repository.
