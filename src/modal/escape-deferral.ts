import { effectScope, watch, type EffectScope } from 'vue';

import dialogTracker from './top-modal-tracker';

// Vuetify acts on Escape for an overlay (closes a menu, emits the dialog's `keydown`) only while the overlay is the top
// one of its stack, which it sets in a timer queued when an overlay activates or deactivates: an Escape before that
// timer is dropped. While a dialog is open, such an Escape is held back and dispatched again after the timer, or at
// once when another key is pressed before it.

let holders = 0;
let observer: MutationObserver | undefined;
// detached: the watcher outlives the component of the first holder
let scope: EffectScope | undefined;
// whether an overlay became active or inactive since the last macrotask
let settling = false;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
const redispatched = new WeakSet<Event>();

// a snackbar takes no keystroke
const keyOverlay = '.v-overlay--active:not(.v-snackbar)';

const isActive = (classes: string | null) => /(^|\s)v-overlay--active(\s|$)/.test(classes ?? '');

// whether an overlay became active or inactive
function changesOverlay(record: MutationRecord) {
  if (record.type === 'childList') {
    return [...record.addedNodes, ...record.removedNodes].some(
      (node) => node instanceof Element && (node.matches(keyOverlay) || !!node.querySelector(keyOverlay)),
    );
  }
  const el = record.target as Element;
  return (
    el.matches('.v-overlay:not(.v-snackbar)') &&
    el.classList.contains('v-overlay--active') !== isActive(record.oldValue)
  );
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
  if (records.some(changesOverlay)) markSettling();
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

// the Escape held back, dispatched again in a timer
let held: KeyboardEventInit | undefined;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;

function release() {
  clearTimeout(releaseTimer);
  const init = held;
  held = undefined;
  if (!init) return;
  const copy = new KeyboardEvent('keydown', init);
  redispatched.add(copy);
  // a key goes to the element focused when it is handled: the dialog that opened may have taken focus meanwhile
  focusedElement().dispatchEvent(copy);
}

function onKeydown(e: KeyboardEvent) {
  if (redispatched.has(e)) return;
  // a key pressed after a held Escape: the Escape reaches the page first, the key goes on unchanged
  release();
  if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229) return;
  // changes made in this task whose records are not delivered yet
  const pending = observer?.takeRecords();
  if (pending?.length) onMutations(pending);
  if (!settling) return;
  e.stopImmediatePropagation();
  held = {
    key: e.key,
    code: e.code,
    keyCode: e.keyCode,
    location: e.location,
    repeat: e.repeat,
    altKey: e.altKey,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    shiftKey: e.shiftKey,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  // queued after the timers of the render that changed the overlay
  releaseTimer = setTimeout(release);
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
  let holding = true;
  return () => {
    if (!holding) return;
    holding = false;
    holders -= 1;
    if (holders > 0) return;
    window.removeEventListener('keydown', onKeydown, true);
    scope?.stop();
    scope = undefined;
    connect(false);
  };
}
