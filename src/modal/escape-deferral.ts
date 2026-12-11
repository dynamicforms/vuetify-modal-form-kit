import { effectScope, watch, type EffectScope } from 'vue';

import dialogTracker from './top-modal-tracker';

// Vuetify acts on Escape for an overlay (closes a menu, emits the dialog's `keydown`) only while the overlay is the top
// one of its stack, which it sets in a timer queued when the overlay activates: an Escape before that timer is
// dropped. While a dialog is open, such an Escape is held back and dispatched again after the timer.

let holders = 0;
let observer: MutationObserver | undefined;
// detached: the watcher outlives the component of the first holder
let scope: EffectScope | undefined;
// whether an overlay changed since the last macrotask
let settling = false;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
const redispatched = new WeakSet<Event>();

// a snackbar takes no keystroke
const keyOverlay = '.v-overlay--active:not(.v-snackbar)';

function activatesOverlay(record: MutationRecord) {
  if (record.type === 'childList') {
    return [...record.addedNodes].some(
      (node) => node instanceof Element && (node.matches(keyOverlay) || !!node.querySelector(keyOverlay)),
    );
  }
  const el = record.target as Element;
  return el.matches(keyOverlay) && !/(^|\s)v-overlay--active(\s|$)/.test(record.oldValue ?? '');
}

function markSettling() {
  settling = true;
  // queued after the timers Vuetify queued in the same render
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    settling = false;
  });
}

function onMutations(records: MutationRecord[]) {
  if (records.some(activatesOverlay)) markSettling();
}

function connect(open: boolean) {
  if (open) {
    observer ??= new MutationObserver(onMutations);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
      attributeOldValue: true,
    });
    // an overlay that activated before the observer started
    if (document.querySelector(keyOverlay)) markSettling();
  } else {
    observer?.disconnect();
    settling = false;
    clearTimeout(settleTimer);
  }
}

// the focused element, inside the open shadow roots that hold focus
function focusedElement(): Element {
  let el = document.activeElement ?? document.body;
  while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  // changes made in this task whose records are not delivered yet
  const pending = observer?.takeRecords();
  if (pending?.length) onMutations(pending);
  if (!settling || redispatched.has(e) || e.isComposing || e.keyCode === 229) return;
  e.stopImmediatePropagation();
  setTimeout(() => {
    const copy = new KeyboardEvent('keydown', {
      key: e.key,
      code: e.code,
      location: e.location,
      repeat: e.repeat,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    redispatched.add(copy);
    // a key goes to the element focused when it is handled: the dialog that opened may have taken focus meanwhile
    focusedElement().dispatchEvent(copy);
  });
}

/**
 * Holds back Escape while overlays change under an open dialog, until every holder has released it. Returns the
 * release function, which acts once.
 */
export function holdEscapeDeferral(): () => void {
  holders += 1;
  if (holders === 1) {
    window.addEventListener('keydown', onKeydown, true);
    scope = effectScope(true);
    scope.run(() => watch(() => dialogTracker.size > 0, connect, { immediate: true, flush: 'sync' }));
  }
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holders -= 1;
    if (holders > 0) return;
    window.removeEventListener('keydown', onKeydown, true);
    scope?.stop();
    scope = undefined;
    connect(false);
  };
}
