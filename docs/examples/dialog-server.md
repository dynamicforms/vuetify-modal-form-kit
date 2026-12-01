# Modal - Saving to a server

A form dialog whose Save action sends the form to a server. The demo's stand-in server answers at once, on the next
task, after a second or with an error, and can show a notice dialog while the request runs or ask for a confirmation
before it starts.

<modal-server/>

## Behaviour

- **While the request runs** - the Save button is busy and disabled, the form is read-only, and Enter starts no second
  request.
- **On success** - the dialog settles with `save`, however late the answer arrives, also when another dialog opened
  above it in the meantime; that dialog stays on screen. The promise's `payload` is what the action's executor returned,
  here the `SubmitResult` of the `SubmitAction`.
- **On failure** - the dialog stays open with the form editable again; the demo writes the error to the dialog's `props.message`.
- **A confirmation first** - a dialog the executor opens and awaits is answered before the request starts; any answer
  but `yes` ends the run and leaves the form dialog open.

<<< ../components/modal-server.vue#server-dialog{ts}

## See also

- [Modal](./dialog-basic) - dialogs opened from code.
- [`modal` service](/api/modal-service) - `CloseablePromise.payload` and the actions that settle a dialog.

<script setup>
import ModalServer from '../components/modal-server.vue';
</script>
