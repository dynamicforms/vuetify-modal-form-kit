<template>
  <div class="demo-container">
    <v-card variant="outlined" class="pa-4">
      <v-card-title class="text-title-medium px-0">A form dialog that saves to a server</v-card-title>
      <v-card-text class="px-0">
        <v-radio-group v-model="answer" label="The server answers" inline hide-details>
          <v-radio v-for="choice in answers" :key="choice.id" :label="choice.text" :value="choice.id" />
        </v-radio-group>
        <v-checkbox v-model="notice" label="Show a notice while the request runs" hide-details />
        <v-checkbox v-model="confirmFirst" label="Ask for a confirmation before saving" hide-details />
      </v-card-text>
      <v-card-actions class="px-0">
        <v-btn color="primary" prepend-icon="mdi-pencil" @click="editRecord">Edit Record</v-btn>
      </v-card-actions>
    </v-card>

    <v-alert v-if="lastResult" color="info" variant="tonal" class="mt-4">
      Last result:
      <strong class="last-result">{{ lastResult }}</strong>
    </v-alert>

    <!-- an application mounts <modal-view> once, in App.vue -->
    <modal-view />
  </div>
</template>

<script setup lang="ts">
import { AbortEventHandlingException, Field, Group, SubmitAction, type SubmitResult } from '@dynamicforms/vue-forms';
import { Action } from '@dynamicforms/vuetify-inputs';
import { ref } from 'vue';

import { modal, ModalView } from '../../src';

type Answer = 'immediate' | 'macrotask' | 'delayed' | 'error';

const answers: { id: Answer; text: string }[] = [
  { id: 'immediate', text: 'at once' },
  { id: 'macrotask', text: 'on the next task' },
  { id: 'delayed', text: 'after 1 s' },
  { id: 'error', text: 'with an error' },
];
const answer = ref<Answer>('delayed');
const notice = ref(false);
const confirmFirst = ref(false);
const lastResult = ref<string | null>(null);

// #region server-dialog
// a stand-in for the application's API call
function saveRecord(record: { name: string }): Promise<{ id: number; name: string }> {
  const stored = { id: 42, ...record };
  switch (answer.value) {
    case 'immediate':
      return Promise.resolve(stored);
    case 'macrotask':
      return new Promise((resolve) => setTimeout(() => resolve(stored), 0));
    case 'delayed':
      return new Promise((resolve) => setTimeout(() => resolve(stored), 1000));
    default:
      return new Promise((_, reject) => setTimeout(() => reject(new Error('The server refused the record')), 300));
  }
}

async function editRecord() {
  const save = new Action({ value: { label: 'Save', icon: 'mdi-content-save', defaultConfirm: true } });
  const cancel = new Action({ value: { label: 'Cancel', icon: 'mdi-close', defaultReject: true } });
  const form = new Group({ name: new Field({ value: 'Ana Novak', label: 'Name' }), save, cancel });

  // the form is read-only while the request runs; the dialog settles with `save` once it succeeds and stays open
  // with the error in its message when it fails
  save.registerAction(
    new SubmitAction(form, async (value: { name: string }) => {
      if (confirmFirst.value && (await modal.yesNo('Save', 'Overwrite the stored record?')) !== 'yes') {
        throw new AbortEventHandlingException('not confirmed');
      }
      dialog.props.message = '';
      const request = saveRecord(value);
      if (notice.value) modal.message('Notice', 'Your session expires in 5 minutes.');
      try {
        return await request;
      } catch (error) {
        dialog.props.message = (error as Error).message;
        throw error;
      }
    }),
  );

  // opened after the executor is registered, so the dialog's payload is what the executor answers
  const dialog = modal.message('Edit record', '', { form });
  const result = await dialog;
  // the payload is the SubmitResult: `received` is what the server answered
  const stored = (dialog.payload as SubmitResult<{ id: number; name: string }> | undefined)?.received;
  lastResult.value = stored ? `${result}: record ${stored.id}, ${stored.name}` : result;
}
// #endregion server-dialog
</script>
