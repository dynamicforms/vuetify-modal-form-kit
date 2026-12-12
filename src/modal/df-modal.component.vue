<template>
  <v-dialog
    ref="dialogRef"
    :class="overlayClass"
    :model-value="isShown"
    :width="width"
    :max-width="width"
    :fullscreen="fullScreen"
    :eager="dialogTracker.has(sym)"
    :aria-label="labelText"
    :aria-labelledby="labelText || !hasTitle() ? undefined : titleId"
    persistent
    @mousedown="onOverlayMousedown"
    @after-enter="onAfterEnter"
    @update:model-value="(value: boolean) => onModelValueUpdate(value)"
  >
    <v-card>
      <v-card-title style="padding: 0">
        <v-sheet :color="resolvedColor" class="d-flex align-center px-4 py-4" :elevation="resolvedColor ? 4 : 0">
          <!-- clips a long title before the buttons -->
          <!-- names the dialog: the icon is aria-hidden -->
          <div
            :id="titleId"
            class="df-modal-title-content d-flex align-center flex-grow-1"
            style="min-width: 0; overflow: hidden"
          >
            <v-icon v-if="icon" class="me-2" :icon="icon" />
            <slot name="title">
              <messages-widget :message="title ? [title] : []" />
            </slot>
          </div>
          <!-- no height: the buttons do not make the title bar taller; they end 0.25em from its right edge -->
          <div
            v-if="titleBarButtons.length || showsCloseButton"
            class="df-modal-title-actions d-flex align-center ms-2"
            style="flex: none; height: 0; margin-inline-end: calc(0.25em - 16px)"
          >
            <v-btn
              v-for="({ action, options }, index) in titleBarButtons"
              :key="index"
              icon
              variant="text"
              :class="{ 'd-none': action.visibility === 'hidden' }"
              :style="action.visibility === 'invisible' ? 'visibility: hidden' : undefined"
              :aria-label="options.accessibleLabel"
              :title="options.accessibleLabel"
              :disabled="!isReachable(action)"
              :loading="action.busy"
              v-bind="options.passthroughAttrs"
              @click="(e: MouseEvent) => run(action, e)"
            >
              <v-icon v-if="options.icon" :icon="options.icon" />
            </v-btn>
            <v-btn
              v-if="showsCloseButton"
              icon
              variant="text"
              :aria-label="translate('Close')"
              :title="translate('Close')"
              :disabled="busy"
              @click="(e: MouseEvent) => onClose(e)"
            >
              <v-icon icon="$close" />
            </v-btn>
          </div>
        </v-sheet>
      </v-card-title>
      <v-card-text>
        <slot name="body" :form-control="formControl" />
        <slot name="errors" :errors="formErrors" :form-control="formControl">
          <df-input-hint v-if="formErrors.length" class="df-modal-errors mt-2" :errors="formErrors" />
        </slot>
      </v-card-text>
      <v-card-actions>
        <div style="flex: 1">
          <slot name="actions" />
        </div>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import * as Form from '@dynamicforms/vue-forms';
import { DfInputHint, MessagesWidget, renderContentText, useShownErrors } from '@dynamicforms/vuetify-inputs';
import { getRenderOptionsForBreakpoint, responsiveBreakpoints, useBreakpoint } from '@dynamicforms/vuetify-inputs';
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeMount,
  onMounted,
  onUnmounted,
  ref,
  useId,
  useSlots,
  watch,
  watchEffect,
} from 'vue';
import { useDisplay } from 'vuetify';

import { DfModalProps, DfModalSlots, isTitleBarAction } from './df-modal.types';
import { focusedElement, focusWithin, holdPointerTracking, interactionElements, returnFocus } from './dialog-focus';
import { defaultDialogSize, resolveDialogSize } from './dialog-size';
import { holdEscapeDeferral } from './escape-deferral';
import modalDefaults from './modal-defaults';
import dialogTracker from './top-modal-tracker';
import { translate } from './translations';

const props = withDefaults(defineProps<DfModalProps>(), {
  modelValue: false,
  size: defaultDialogSize,
  dialogId: undefined,
  formControl: undefined,
  title: undefined,
  color: undefined,
  icon: undefined,
  ariaLabel: undefined,
  actions: () => [],
});
const instance = getCurrentInstance();
const display = useDisplay();
const breakpoint = useBreakpoint();
const size = computed(() => resolveDialogSize(props.size));
// errors of the form itself, not of its members
const formErrors = useShownErrors(() => props.formControl);
const slots = useSlots();
const titleId = useId();
// a component title is taken to render text; the other forms name the dialog where their text is not blank.
// Called from the template, not a computed: `slots` is not reactive, and the render reads the slots it is given.
function hasTitle() {
  if (slots.title) return true;
  if (!props.title) return false;
  const content = props.title.resolvedText;
  return props.title.kind === 'component' || renderContentText(content).trim() !== '';
}
// a blank ariaLabel is unset: the title names the dialog
const labelText = computed(() => (props.ariaLabel?.trim() ? props.ariaLabel : undefined));
const resolvedColor = computed(() => props.color || modalDefaults.titleColor || undefined);

const fullScreen = computed(() => {
  if (size.value === 'small' && !display.smAndUp.value) return true;
  if (size.value === 'medium' && !display.mdAndUp.value) return true;
  if (size.value === 'large' && !display.lgAndUp.value) return true;
  return size.value === 'x-large' && !display.xlAndUp.value;
});

const width = computed<'unset' | number>(() => {
  if (fullScreen.value) return 'unset';
  switch (size.value) {
    case 'small':
      return 400;
    case 'medium':
      return 600;
    case 'large':
      return 800;
    case 'x-large':
      return 1140;
    default:
      return 'unset';
  }
});

// stack key of a template dialog, which has no dialogId
const ownSym = Symbol('df-dialog');
const sym = computed(() => props.dialogId ?? ownSym);
// reads `sym` on every evaluation: <modal-view> swaps `dialogId` on one <df-modal>
const isTop = computed(() => dialogTracker.currentRef.value === sym.value);
const emit = defineEmits<{
  'update:model-value': [value: boolean];
}>();

function onModelValueUpdate(value: boolean, dontEmit = false) {
  if (!props.dialogId || !value) {
    if (value) {
      dialogTracker.push(sym.value);
    } else {
      dialogTracker.remove(sym.value);
    }
  }
  if (!dontEmit) emit('update:model-value', value);
}

const isShown = computed(() => props.modelValue && isTop.value);
watch(
  () => props.modelValue,
  (newValue, oldValue) => {
    if (newValue !== oldValue) onModelValueUpdate(newValue, true);
  },
  { immediate: true },
);

const dialogRef = ref<{ contentEl?: HTMLElement }>();

// a mousedown on the scrim would move focus out of the dialog, to the document body
function onOverlayMousedown(e: MouseEvent) {
  if ((e.target as Element).classList.contains('v-overlay__scrim')) e.preventDefault();
}

// the elements the user was on when a dialog shown by this component opened
const openedFrom = new Map<symbol, HTMLElement[]>();
// the elements the user was on in a dialog when a dialog above covered it; a covered dialog's content stays mounted
const focusedWhenCovered = new Map<symbol, HTMLElement[]>();
// the elements to focus once the dialog shown again is on screen
let refocus: HTMLElement[] | undefined;
// whether a dialog shown by this component had the close button when none of its actions was running
const closeButtonWhenIdle = new Map<symbol, boolean>();

function restoreCoveredFocus() {
  if (refocus && focusWithin(dialogRef.value?.contentEl, refocus)) refocus = undefined;
}

// focuses the dialog itself unless focus is already inside it
function focusContent() {
  const content = dialogRef.value?.contentEl;
  if (!content?.contains(focusedElement() ?? null)) focusWithin(content, []);
}

function onAfterEnter() {
  restoreCoveredFocus();
  refocus = undefined;
}

// a dialog that closes returns focus to where it opened from; one shown again once the dialog above it closes
// focuses the element that was focused in it when it was covered, or its content where that element is gone
watch(
  () => (isShown.value ? sym.value : null),
  (shown, hidden) => {
    const current = interactionElements();
    const content = dialogRef.value?.contentEl;
    if (hidden) {
      if (dialogTracker.has(hidden)) {
        focusedWhenCovered.set(
          hidden,
          current.filter((el) => content?.contains(el)),
        );
      } else {
        returnFocus(openedFrom.get(hidden) ?? [], content);
        openedFrom.delete(hidden);
        focusedWhenCovered.delete(hidden);
        closeButtonWhenIdle.delete(hidden);
      }
    }
    if (shown) {
      if (focusedWhenCovered.has(shown)) {
        refocus = focusedWhenCovered.get(shown);
        focusedWhenCovered.delete(shown);
        // content that is already on screen takes focus now, other content once the dialog has entered
        nextTick(restoreCoveredFocus);
      } else {
        if (!openedFrom.has(shown)) openedFrom.set(shown, current);
        // a dialog that takes the place of another one on screen does not enter, so the dialog does not focus it
        if (hidden) nextTick(() => focusContent());
      }
    }
  },
  { immediate: true },
);

function renderOptions(action: Form.Action) {
  return getRenderOptionsForBreakpoint(action.value ?? {}, breakpoint.value);
}

// while an action of the dialog on screen runs, its other actions are not executable: the dialog settles with that
// run's answer. A covered or closed dialog holds nothing, so a dialog above it can run an action the two share.
function heldByRun(action: Form.FieldBase) {
  return isShown.value && props.actions.some((other) => other !== action && other.busy);
}

// checks heldByRun() itself: a lock registered on mount changes no state that a computed reading `executable` tracks
function isReachable(action: Form.Action) {
  return action.executable && !heldByRun(action);
}

// a rejection goes to the app's errorHandler, as it would from a template handler
function run(action: Form.Action, e: Event) {
  e.preventDefault();
  action.execute(e).catch((error: unknown) => {
    const handler = instance?.appContext.config.errorHandler;
    if (handler) handler(error, instance?.proxy ?? null, 'df-modal keyboard shortcut');
    else console.error(error);
  });
}

class BusyLock extends Form.ExecuteAction {
  canExecute(action: Form.FieldBase) {
    return !heldByRun(action);
  }
}
const busyLocks = new Map<Form.Action, BusyLock>();
function lockActions(actions: Form.Action[]) {
  busyLocks.forEach((lock, action) => {
    if (actions.includes(action)) return;
    action.unregisterAction(lock);
    busyLocks.delete(action);
  });
  actions.forEach((action) => {
    if (busyLocks.has(action)) return;
    const lock = new BusyLock((field, supr, ...params) => supr(field, ...params));
    action.registerAction(lock);
    busyLocks.set(action, lock);
  });
}
// sync: the locks are in place before the actions render. Not in setup(): a server render runs no unmount hook to
// remove them.
onBeforeMount(() => watch(() => props.actions, lockActions, { immediate: true, flush: 'sync' }));

const busy = computed(() => props.actions.some((action) => action.busy));

// an icon button shows the icon also where the action's value hides it, at any breakpoint, as it is named by the label
// whatever `showLabel` states
function titleBarOptions(action: Form.Action) {
  const value: Record<string, any> = { ...(action.value ?? {}), showIcon: true };
  responsiveBreakpoints.forEach((name) => {
    if (value[name]) value[name] = { ...value[name], showIcon: true };
  });
  return getRenderOptionsForBreakpoint(value, breakpoint.value);
}

// the actions the title bar draws before the close button, as icon buttons named by their label; a suppressed one is
// not drawn, a hidden one is `d-none` and an invisible one keeps its place, as in <df-actions>
const titleBarButtons = computed(() =>
  props.actions
    .filter((action) => isTitleBarAction(action) && action.visibility !== 'suppress')
    .map((action) => ({ action, options: titleBarOptions(action) })),
);

// the action Escape and the header's close button run
const rejectAction = computed(() =>
  props.actions.find((action) => renderOptions(action).defaultReject && isReachable(action)),
);

// a reject action drawn in the title bar is its own button there: the dialog draws no close button for it
const hasCloseButton = computed(() => rejectAction.value !== undefined && !isTitleBarAction(rejectAction.value));

// kept, disabled, while an action runs: the dialog on screen keeps the close button it had before the run
watchEffect(() => {
  if (isShown.value && !busy.value) closeButtonWhenIdle.set(sym.value, hasCloseButton.value);
});
const showsCloseButton = computed(() =>
  busy.value ? (closeButtonWhenIdle.get(sym.value) ?? false) : hasCloseButton.value,
);

function onClose(e: MouseEvent) {
  if (rejectAction.value) run(rejectAction.value, e);
}

const overlayClass = 'df-modal';

function overlayZIndex(el: Element) {
  return Number.parseFloat((el as HTMLElement).style.zIndex) || 0;
}

// overlays with a z-index above the dialog that do not take the key: a snackbar takes neither, a tooltip closes on
// Escape but lets Enter through
function isUnstacked(el: Element, key: string) {
  return el.matches('.v-snackbar') || (key !== 'Escape' && el.matches('.v-tooltip'));
}

// true when no other active overlay that takes `key` is above this dialog's
function isTopOverlay(key: string) {
  const active = Array.from(document.querySelectorAll('.v-overlay-container .v-overlay--active')).filter(
    (el) => !isUnstacked(el, key),
  );
  const own = active.filter((el) => el.classList.contains(overlayClass));
  if (!own.length) return true;
  const top = Math.max(...active.map(overlayZIndex));
  return own.some((el) => overlayZIndex(el) >= top);
}

// keystrokes during which this dialog was the top overlay when they started: an overlay closed by a listener on the
// way to the document (a select's menu on its input's keydown) is gone from the DOM before the document sees the key
const topAtStart = new WeakSet<KeyboardEvent>();

// a key that confirms text an input method is composing belongs to the input method
function isComposing(e: KeyboardEvent) {
  return e.isComposing || e.keyCode === 229;
}

// a control in a dialog that Enter activates
const enterControls = 'button, a[href], [role="button"]';

function onKeydownCapture(e: KeyboardEvent) {
  if (isComposing(e)) return;
  if (isShown.value && isTopOverlay(e.key)) topAtStart.add(e);
}

// a rich text editor (ProseMirror) prevents the default of every Escape typed into it, handled or not
function isHandled(e: KeyboardEvent) {
  return e.defaultPrevented && !(e.key === 'Escape' && (e.target as HTMLElement).isContentEditable);
}

function onKeydown(e: KeyboardEvent) {
  if (!isShown.value || isComposing(e) || isHandled(e) || e.repeat) return;
  // the dialog must be on top both when the key starts and when it arrives: a key that closes an overlay above
  // it or opens one belongs to that overlay
  if (!topAtStart.has(e) || !isTopOverlay(e.key)) return;
  if (e.key === 'Enter') {
    const target = e.target as HTMLElement;
    if (target.tagName === 'TEXTAREA' || target.isContentEditable) return;
    if (target.closest(enterControls)?.closest(`.${overlayClass}`)) return;
    const action = props.actions.find((a) => renderOptions(a).defaultConfirm && isReachable(a));
    if (action) run(action, e);
  } else if (e.key === 'Escape') {
    if (rejectAction.value) run(rejectAction.value, e);
  }
}

let releasePointerTracking: (() => void) | undefined;
let releaseEscapeDeferral: (() => void) | undefined;

onMounted(() => {
  releasePointerTracking = holdPointerTracking();
  releaseEscapeDeferral = holdEscapeDeferral();
  window.addEventListener('keydown', onKeydownCapture, true);
  document.addEventListener('keydown', onKeydown);
});

onUnmounted(() => {
  releasePointerTracking?.();
  releaseEscapeDeferral?.();
  window.removeEventListener('keydown', onKeydownCapture, true);
  document.removeEventListener('keydown', onKeydown);
  lockActions([]);
  // an api-owned entry stays: its promise is still unsettled
  if (!props.dialogId) dialogTracker.remove(sym.value);
  // <modal-view> unmounts this component when its last dialog closes
  openedFrom.forEach((elements, key) => {
    if (!dialogTracker.has(key)) returnFocus(elements);
  });
});

defineSlots<DfModalSlots>();
</script>
