import { effectScope, nextTick, watch, type EffectScope } from 'vue';

import dialogTracker from './top-modal-tracker';

// Vuetify acts on Escape for an overlay (closes a menu, emits the dialog's `keydown`) only while the overlay is the top
// one of its stack, which it sets in a timer queued when an overlay activates or deactivates: an Escape before that
// timer is dropped. While a dialog is open, such an Escape is held back and dispatched again after the timer, followed
// by the keys pressed after it, in order.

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

// the elements a click activates as the default action of Enter and of Space
const buttons = 'button, input[type="button" i], input[type="submit" i], input[type="reset" i], input[type="image" i]';
const enterActivates = `${buttons}, a[href], summary`;
const spaceActivates = `${buttons}, input[type="checkbox" i], input[type="radio" i], summary`;

// whether a click on the target is the default action of the key
function activates(key: string, target: EventTarget | undefined): boolean {
  if (!(target instanceof Element)) return false;
  if (key === 'Enter') return target.matches(enterActivates);
  if (key === ' ') return target.matches(spaceActivates);
  return false;
}

// the event of the key whose default action clicks: keydown for Enter, keyup for Space
const clickEvent = (key: string) => (key === ' ' ? 'keyup' : 'keydown');

interface HeldKey {
  type: string;
  init: KeyboardEventInit;
  // the copy runs the click the original's prevented default would have run
  clicks: boolean;
}

// the keys held back, in the order pressed: an Escape and every key after it
const held: HeldKey[] = [];

function release() {
  const key = held.shift();
  if (!key) return;
  const copy = new KeyboardEvent(key.type, key.init);
  redispatched.add(copy);
  // a key goes to the element focused when it is handled: the dialog that opened may have taken focus meanwhile
  const target = focusedElement();
  target.dispatchEvent(copy);
  if (key.clicks && !copy.defaultPrevented && activates(copy.key, target)) (target as HTMLElement).click();
  // the next key in a later task, after the timers Vuetify queues when this one changes an overlay
  if (held.length) {
    void nextTick(() => {
      setTimeout(release);
    });
  }
}

function hold(e: KeyboardEvent) {
  e.stopImmediatePropagation();
  // a click, which may change overlays, runs after the keys before it: the original's default is prevented and the
  // copy clicks
  const prevented = activates(e.key, e.composedPath()[0]);
  if (prevented) e.preventDefault();
  held.push({
    type: e.type,
    clicks: prevented && e.type === clickEvent(e.key),
    init: {
      key: e.key,
      code: e.code,
      keyCode: e.keyCode,
      charCode: e.charCode,
      location: e.location,
      repeat: e.repeat,
      altKey: e.altKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      bubbles: true,
      cancelable: true,
      composed: true,
    },
  });
}

function onKey(e: KeyboardEvent) {
  if (redispatched.has(e) || e.isComposing || e.keyCode === 229) return;
  if (held.length) {
    hold(e);
    return;
  }
  if (e.type !== 'keydown' || e.key !== 'Escape') return;
  // changes made in this task whose records are not delivered yet
  const pending = observer?.takeRecords();
  if (pending?.length) onMutations(pending);
  if (!settling) return;
  hold(e);
  // queued after the timers of the render that changed the overlay
  setTimeout(release);
}

const keyEvents = ['keydown', 'keypress', 'keyup'] as const;

/**
 * Holds back Escape, and the keys after it, while overlays change under an open dialog, until every holder has
 * released it. Returns the release function, which acts once.
 */
export function holdEscapeDeferral(): () => void {
  holders += 1;
  if (holders === 1) {
    keyEvents.forEach((type) => window.addEventListener(type, onKey, true));
    scope = effectScope(true);
    scope.run(() => watch(() => dialogTracker.size > 0, connect, { immediate: true, flush: 'sync' }));
  }
  let holding = true;
  return () => {
    if (!holding) return;
    holding = false;
    holders -= 1;
    if (holders > 0) return;
    keyEvents.forEach((type) => window.removeEventListener(type, onKey, true));
    scope?.stop();
    scope = undefined;
    connect(false);
  };
}
