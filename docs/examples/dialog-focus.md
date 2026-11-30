# Focus in a dialog

A dialog that closes returns focus to the element it opened from. A dialog shown again when the dialog above it
closes focuses the element that was focused in it when it was covered, even where its content changed in the meantime.

<modal-focus/>

## What the demo shows

- **Rows** - each row has a Name field and an Insert button with the same labels as in the other rows. Insert, or
  Enter in a Name field, opens the Changes dialog above the Rows dialog. Reverse Rows or Remove First Row changes the
  rows while they are covered; closing the Changes dialog focuses the same Insert button or Name field, wherever its
  row now is. Where the row was removed, the Rows dialog itself takes focus.
- **Dialogs from code** - closing Message focuses Open Message. Open Second Message in the First dialog opens a dialog
  above it; closing the second dialog focuses the First dialog, and closing that one focuses Open Stacked Messages.
- **Opener removed on close** - closing the Once dialog removes Open Once, and focus stays where the browser puts it.

[`<df-modal>`](/api/df-modal#focus) lists the rules.

<script setup>
import ModalFocus from '../components/modal-focus.vue';
</script>
