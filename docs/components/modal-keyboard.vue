<template>
  <div class="demo-container">
    <v-row>
      <v-col cols="12" md="6">
        <v-card variant="outlined" class="pa-4">
          <v-card-title class="text-title-medium px-0">Overlays inside a dialog</v-card-title>
          <v-card-text class="px-0">
            A select, a date picker, a menu, a tooltip, a rich text editor and a dialog opened from this dialog. Escape
            closes the topmost of them.
          </v-card-text>
          <v-card-actions class="px-0">
            <v-btn color="primary" prepend-icon="mdi-layers-outline" @click="overlaysOpen = true">
              Open Overlays Dialog
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
      <v-col cols="12" md="6">
        <v-card variant="outlined" class="pa-4">
          <v-card-title class="text-title-medium px-0">Dialog without a reject action</v-card-title>
          <v-card-text class="px-0">
            Its only action is Done. It has no close button in the title bar, and Escape does nothing.
          </v-card-text>
          <v-card-actions class="px-0">
            <v-btn color="primary" prepend-icon="mdi-lock-outline" @click="doneOpen = true">Open Done Dialog</v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <v-alert v-if="lastResult" color="info" variant="tonal" class="mt-4">
      Last result:
      <strong>{{ lastResult }}</strong>
      · actions run:
      <span class="actions-run">{{ actionsRun }}</span>
    </v-alert>

    <df-modal v-model="overlaysOpen" :title="overlaysTitle" :actions="overlaysActions" size="large">
      <template #body>
        <v-row>
          <v-col cols="12" sm="6"><df-select :control="form.fields.colour" :choices="colours" /></v-col>
          <v-col cols="12" sm="6"><df-date-time :control="form.fields.due" input-type="date" /></v-col>
          <v-col cols="12"><df-rtf-editor :control="form.fields.notes" min-height="6em" /></v-col>
          <v-col cols="12" class="d-flex flex-wrap" style="gap: 0.5em">
            <v-menu>
              <template #activator="{ props: menuProps }">
                <v-btn v-bind="menuProps" variant="tonal" append-icon="mdi-menu-down">Menu</v-btn>
              </template>
              <v-list>
                <v-list-item title="First item" @click="lastResult = 'first item'" />
                <v-list-item title="Second item" @click="lastResult = 'second item'" />
              </v-list>
            </v-menu>
            <v-tooltip text="A tooltip above the dialog" location="top">
              <template #activator="{ props: tooltipProps }">
                <v-btn v-bind="tooltipProps" variant="tonal">Tooltip</v-btn>
              </template>
            </v-tooltip>
            <v-btn variant="tonal" @click="openNested">Open Nested Dialog</v-btn>
          </v-col>
        </v-row>
      </template>
      <template #actions>
        <df-actions :actions="overlaysActions" class="d-flex justify-end" style="gap: 0.5em" />
      </template>
    </df-modal>

    <df-modal v-model="doneOpen" :title="doneTitle" :actions="doneActions">
      <template #body>Escape leaves this dialog open; Done closes it.</template>
      <template #actions>
        <df-actions :actions="doneActions" class="d-flex justify-end" />
      </template>
    </df-modal>

    <!-- an application mounts <modal-view> once, in App.vue -->
    <modal-view />
  </div>
</template>

<script setup lang="ts">
import { ExecuteAction, Field, Group } from '@dynamicforms/vue-forms';
import { Action, DfActions, RenderableValue } from '@dynamicforms/vuetify-inputs';
import { ref } from 'vue';

import { DfModal, modal, ModalView } from '../../src';

const overlaysTitle = new RenderableValue('Overlays');
const doneTitle = new RenderableValue('Done only');
const lastResult = ref<string | null>(null);
const actionsRun = ref(0);
const overlaysOpen = ref(false);
const doneOpen = ref(false);

const form = new Group({
  colour: new Field({ value: 'red', label: 'Colour' }),
  due: new Field({ value: null, label: 'Due date' }),
  notes: new Field({ value: '', label: 'Notes' }),
});
const colours = ['red', 'green', 'blue'].map((colour) => ({ id: colour, text: colour }));

// an action that closes its dialog and shows its name as the result
function closingAction(name: string, label: string, flags: Record<string, boolean>, close: () => void) {
  const action = new Action({ value: { name, label, showLabel: true, ...flags } });
  action.registerAction(
    new ExecuteAction((self, supr, ...params) => {
      lastResult.value = name;
      actionsRun.value += 1;
      close();
      return supr(self, ...params);
    }),
  );
  return action;
}

const closeOverlays = () => (overlaysOpen.value = false);
const overlaysActions = [
  closingAction('cancel', 'Cancel', { defaultReject: true }, closeOverlays),
  closingAction('ok', 'OK', { defaultConfirm: true }, closeOverlays),
];

const doneActions = [closingAction('done', 'Done', { defaultConfirm: true }, () => (doneOpen.value = false))];

// a dialog from code above the template dialog: the template dialog is hidden until it closes
async function openNested() {
  lastResult.value = `nested: ${await modal.yesNo('Nested', 'A dialog opened from a dialog.')}`;
}
</script>

<style scoped>
.demo-container {
  position: relative;
}
</style>
