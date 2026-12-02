---
description: 'Runnable examples of Vuetify dialogs opened from code and declared in templates, and of simple and responsive FormBuilder layouts.'
---

# Examples

Each example page holds a runnable demo of `@dynamicforms/vuetify-modal-form-kit` and the code it describes.

## [Modal](./dialog-basic)

Dialogs opened from code through the `modal` service, and an open dialog changed through its `props`.

## [Modal - Template Dialog](./dialog-template)

A `<df-modal>` declared in a template, with its actions rendered by `<df-actions>`.

## [Modal - Escape and overlays](./dialog-keyboard)

Escape in a dialog that holds a select, a date picker, a menu, a tooltip, a rich text editor and a dialog of its own,
and in a dialog without a reject action.

## [Modal - Focus](./dialog-focus)

Focus returned to the element a dialog opened from, and to the element focused in a dialog covered by another one, when
the dialog's rows change while it is covered, for dialogs from code and when the opener is removed.

## [Modal - Title bar actions](./dialog-title-bar)

A Minimise action drawn as an icon button in the title bar of a dialog from code and of a template dialog.

## [Modal - Saving to a server](./dialog-server)

A form dialog whose Save action waits for a server that answers at once, later or with an error.

## [FormBuilder](./form-builder)

A layout built with `FormBuilder` and rendered by `<form-render>`.

## [FormBuilder - responsive](./form-builder-responsive)

A `FormBuilder` layout that changes with the breakpoint.
