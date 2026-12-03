# Modal - Title bar actions

Actions drawn as icon buttons in a dialog's title bar, before the close button: a Minimise action that closes the
dialog with its own result, in a dialog opened from code and in a `<df-modal>` declared in a template.

<modal-title-bar/>

## Behaviour

- **Clicking Minimise** - runs its handler, which answers as **Minimise answers** states; the dialog settles with
  `minimise`. While the handler runs, Cancel, Export and the close button are disabled. When it fails, the dialog
  stays open with its buttons enabled and the error is shown below the example.
- **Long title** - the title is clipped before the title bar buttons.
- **While Export runs** - Minimise is disabled.
- **The close button and Esc** - run Cancel, the `defaultReject` action. Enter runs Export, the `defaultConfirm`
  action. Neither key runs Minimise.

<<< ../components/modal-title-bar.vue#title-bar-action{ts}

<script setup>
import ModalTitleBar from '../components/modal-title-bar.vue';
</script>
