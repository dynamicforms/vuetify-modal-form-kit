<template>
  <div class="demo-container">
    <v-row>
      <v-col cols="12" md="6">
        <v-card variant="outlined" class="pa-4">
          <v-card-title class="text-title-medium px-0">Rows</v-card-title>
          <v-card-text class="px-0">
            Rows with the same labels. Insert, or Enter in a Name field, opens the Changes dialog, which changes the
            rows while it covers this one.
          </v-card-text>
          <v-card-actions class="px-0">
            <v-btn color="primary" prepend-icon="mdi-table-row" @click="rowsOpen = true">Open Rows Dialog</v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
      <v-col cols="12" md="6">
        <v-card variant="outlined" class="pa-4">
          <v-card-title class="text-title-medium px-0">Dialogs from code</v-card-title>
          <v-card-text class="px-0">
            A message, and a message with a button that opens a second message above it.
          </v-card-text>
          <v-card-actions class="px-0 flex-wrap" style="gap: 0.5em">
            <v-btn color="primary" prepend-icon="mdi-message-outline" @click="openMessage">Open Message</v-btn>
            <v-btn color="primary" prepend-icon="mdi-layers-outline" @click="openStacked">Open Stacked Messages</v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
      <v-col cols="12" md="6">
        <v-card variant="outlined" class="pa-4">
          <v-card-title class="text-title-medium px-0">Opener removed on close</v-card-title>
          <v-card-text class="px-0">The button that opens this dialog is removed when the dialog closes.</v-card-text>
          <v-card-actions class="px-0" style="gap: 0.5em">
            <v-btn
              v-if="!onceUsed"
              color="primary"
              prepend-icon="mdi-numeric-1-circle-outline"
              @click="onceOpen = true"
            >
              Open Once
            </v-btn>
            <v-btn v-else variant="tonal" @click="onceUsed = false">Restore Open Once</v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <v-alert v-if="lastResult" color="info" variant="tonal" class="mt-4">
      Last result:
      <strong>{{ lastResult }}</strong>
    </v-alert>

    <df-modal v-model="rowsOpen" :title="rowsTitle" :actions="rowsActions" size="large">
      <template #body>
        <div v-for="row in rows" :key="row.id" class="d-flex align-center demo-row" :data-row="row.id" style="gap: 1em">
          <strong style="min-width: 4em">Row {{ row.id }}</strong>
          <v-text-field
            v-model="row.name"
            label="Name"
            density="compact"
            hide-details
            @keydown.enter.prevent="changesOpen = true"
          />
          <v-btn variant="tonal" @click="changesOpen = true">Insert</v-btn>
        </div>
      </template>
      <template #actions>
        <df-actions :actions="rowsActions" class="d-flex justify-end" style="gap: 0.5em" />
      </template>
    </df-modal>

    <df-modal v-model="changesOpen" :title="changesTitle" :actions="changesActions">
      <template #body>
        <div class="d-flex flex-wrap" style="gap: 0.5em">
          <v-btn variant="tonal" @click="rows.reverse()">Reverse Rows</v-btn>
          <v-btn variant="tonal" @click="rows.shift()">Remove First Row</v-btn>
        </div>
      </template>
      <template #actions>
        <df-actions :actions="changesActions" class="d-flex justify-end" />
      </template>
    </df-modal>

    <df-modal v-model="onceOpen" :title="onceTitle" :actions="onceActions">
      <template #body>Closing this dialog removes the button that opened it.</template>
      <template #actions>
        <df-actions :actions="onceActions" class="d-flex justify-end" />
      </template>
    </df-modal>

    <!-- an application mounts <modal-view> once, in App.vue -->
    <modal-view />
  </div>
</template>

<script setup lang="ts">
import { ExecuteAction } from '@dynamicforms/vue-forms';
import { Action, RenderableValue } from '@dynamicforms/vuetify-inputs';
import { reactive, ref } from 'vue';

import { DfModal, modal, ModalView } from '../../src';

const rowsTitle = new RenderableValue('Rows');
const changesTitle = new RenderableValue('Changes');
const onceTitle = new RenderableValue('Once');
const lastResult = ref<string | null>(null);
const rowsOpen = ref(false);
const changesOpen = ref(false);
const onceOpen = ref(false);
const onceUsed = ref(false);

const rows = reactive(['A', 'B', 'C'].map((id) => ({ id, name: '' })));

// an action that closes its dialog and shows its name as the result
function closingAction(name: string, label: string, flags: Record<string, boolean>, close: () => void) {
  const action = new Action({ value: { name, label, showLabel: true, ...flags } });
  action.registerAction(
    new ExecuteAction((self, supr, ...params) => {
      lastResult.value = name;
      close();
      return supr(self, ...params);
    }),
  );
  return action;
}

const rowsActions = [closingAction('close', 'Close', { defaultReject: true }, () => (rowsOpen.value = false))];
const changesActions = [closingAction('done', 'Done', { defaultReject: true }, () => (changesOpen.value = false))];
const onceActions = [
  closingAction('close', 'Close', { defaultReject: true }, () => {
    onceOpen.value = false;
    onceUsed.value = true;
  }),
];

async function openMessage() {
  lastResult.value = `message: ${await modal.message('Message', 'A dialog opened from code.')}`;
}

async function openSecond() {
  lastResult.value = `second: ${await modal.message('Second', 'A dialog from code above a dialog from code.')}`;
}

async function openStacked() {
  const body = { componentName: 'v-btn', componentProps: { text: 'Open Second Message', onClick: openSecond } };
  lastResult.value = `first: ${await modal.message('First', body)}`;
}
</script>

<style scoped>
.demo-container {
  position: relative;
}

.demo-row + .demo-row {
  margin-top: 0.5em;
}
</style>
