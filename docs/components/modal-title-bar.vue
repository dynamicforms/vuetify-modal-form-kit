<template>
  <div class="demo-container">
    <v-card variant="outlined" class="pa-4">
      <v-card-title class="text-title-medium px-0">Title bar actions</v-card-title>
      <v-card-text class="px-0">
        Each dialog has a Minimise action in its title bar, next to the close button. Minimise closes the dialog with
        its own result once its handler answers, and leaves it open when the handler fails; the close button and Esc run
        Cancel, Enter runs Export.
        <v-radio-group v-model="answer" label="Minimise answers" inline hide-details>
          <v-radio v-for="choice in answers" :key="choice.id" :label="choice.text" :value="choice.id" />
        </v-radio-group>
        <v-checkbox v-model="longTitle" label="Long title" hide-details />
      </v-card-text>
      <v-card-actions class="px-0">
        <v-btn color="primary" prepend-icon="mdi-export" @click="openFromCode">Export From Code</v-btn>
        <v-btn color="primary" prepend-icon="mdi-export" @click="isOpen = true">Export From Template</v-btn>
      </v-card-actions>
    </v-card>

    <v-alert v-if="lastResult" color="info" variant="tonal" class="mt-4">
      Last result:
      <strong>{{ lastResult }}</strong>
    </v-alert>
    <v-alert v-if="failure" color="error" variant="tonal" class="mt-4 minimise-failure">{{ failure }}</v-alert>

    <df-modal v-model="isOpen" :title="templateTitle" :actions="templateActions">
      <template #body>The export runs on the server and takes a while.</template>
      <template #actions>
        <df-actions :actions="templateRowActions" class="d-flex justify-end" style="gap: 0.5em" />
      </template>
    </df-modal>

    <!-- an application mounts <modal-view> once, in App.vue -->
    <modal-view />
  </div>
</template>

<script setup lang="ts">
import { ExecuteAction } from '@dynamicforms/vue-forms';
import { Action, DfActions, RenderableValue } from '@dynamicforms/vuetify-inputs';
import { computed, ref } from 'vue';

import { DfModal, isTitleBarAction, modal, ModalView } from '../../src';

type Answer = 'immediate' | 'macrotask' | 'delayed' | 'error';

const answers: { id: Answer; text: string }[] = [
  { id: 'immediate', text: 'at once' },
  { id: 'macrotask', text: 'on the next task' },
  { id: 'delayed', text: 'after 500 ms' },
  { id: 'error', text: 'with an error' },
];
const answer = ref<Answer>('delayed');
const longTitle = ref(false);
const lastResult = ref<string | null>(null);
const failure = ref<string | null>(null);
const longText = ' of every member, with their payments, events and attendance in the selected season';
const title = computed(() => `Export${longTitle.value ? longText : ''}`);
const templateTitle = new RenderableValue(() => `Export (template)${longTitle.value ? longText : ''}`);
const isOpen = ref(false);

// longer than a dialog transition: the other actions and the close button are disabled meanwhile
const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

// a stand-in for the application's call that moves the operation to the background; `undefined` answers at once
function minimiseOperation(): Promise<void> | undefined {
  switch (answer.value) {
    case 'immediate':
      return undefined;
    case 'macrotask':
      return wait(0);
    case 'delayed':
      return wait(500);
    default:
      return wait(500).then(() => {
        throw new Error('The server could not move the export to the background');
      });
  }
}

// #region title-bar-action
function exportActions(settle?: (result: string) => void) {
  const minimise = new Action({
    value: { name: 'minimise', label: 'Minimise', icon: 'mdi-window-minimize', showIcon: true, titleBar: true },
  });
  const cancel = new Action({ value: { name: 'cancel', label: 'Cancel', renderAs: 'text', defaultReject: true } });
  const run = new Action({ value: { name: 'export', label: 'Export', defaultConfirm: true } });
  // the dialog settles once the chain returns, and stays open where it throws
  minimise.registerAction(
    new ExecuteAction((action, supr, ...params) => {
      failure.value = null;
      const done = () => {
        settle?.('minimise');
        return supr(action, ...params);
      };
      const request = minimiseOperation();
      if (!request) return done();
      return request.then(done, (error: Error) => {
        failure.value = error.message;
        throw error;
      });
    }),
  );
  cancel.registerAction(
    new ExecuteAction((action, supr, ...params) => {
      settle?.('cancel');
      return supr(action, ...params);
    }),
  );
  run.registerAction(
    new ExecuteAction(async (action, supr, ...params) => {
      await wait(500);
      settle?.('export');
      return supr(action, ...params);
    }),
  );
  return { minimise, cancel, export: run };
}

async function openFromCode() {
  lastResult.value = await modal.message(title.value, 'The export runs on the server and takes a while.', {
    actions: exportActions(),
  });
}
// #endregion title-bar-action

const template = exportActions((result) => {
  lastResult.value = `${result} (template)`;
  isOpen.value = false;
});
const templateActions = [template.minimise, template.cancel, template.export];
const templateRowActions = templateActions.filter((action) => !isTitleBarAction(action));
</script>
