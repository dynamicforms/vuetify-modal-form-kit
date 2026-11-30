import { nextTick } from 'vue';

const focusableSelector =
  'button, [href], input, select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

// the focusable element the last pointer press landed on: macOS Safari and Firefox do not focus a button on click.
// A weak reference: a removed element, such as a button of a closed dialog, is not kept in memory.
let pressed: WeakRef<HTMLElement> | undefined;
let tracking = false;
let holders = 0;

function onPointerdown(e: Event) {
  const el = e.target instanceof Element && e.target.closest<HTMLElement>(focusableSelector);
  pressed = el ? new WeakRef(el) : undefined;
}

function onKeydown() {
  pressed = undefined;
}

/** Records the focusable element each pointer press lands on, until the next key press. Installs once. */
export function trackPointer() {
  if (tracking || typeof document === 'undefined') return;
  tracking = true;
  document.addEventListener('pointerdown', onPointerdown, true);
  document.addEventListener('keydown', onKeydown, true);
}

/** Removes the listeners `trackPointer` installed and forgets the pressed element. */
export function untrackPointer() {
  if (!tracking) return;
  tracking = false;
  pressed = undefined;
  document.removeEventListener('pointerdown', onPointerdown, true);
  document.removeEventListener('keydown', onKeydown, true);
}

/**
 * Tracks pointer presses (`trackPointer`) until every holder has released them. Returns the release function, which
 * acts once; the last release calls `untrackPointer`.
 */
export function holdPointerTracking(): () => void {
  holders += 1;
  trackPointer();
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holders -= 1;
    if (holders === 0) untrackPointer();
  };
}

/** The focused element; undefined for the document body and during server-side rendering. */
export function focusedElement(): HTMLElement | undefined {
  if (typeof document === 'undefined') return undefined;
  const el = document.activeElement;
  return el instanceof HTMLElement && el !== document.body ? el : undefined;
}

/** The elements the user is on: the focusable element of the last pointer press, then the focused element. */
export function interactionElements(): HTMLElement[] {
  const focused = focusedElement();
  const el = pressed?.deref();
  if (!el?.isConnected) pressed = undefined;
  const elements = el?.isConnected ? [el] : [];
  if (focused && focused !== el) elements.push(focused);
  return elements;
}

/** Whether the element is in the document, rendered, and not inside an inert subtree. */
export function isOnScreen(el: HTMLElement): boolean {
  return el.isConnected && el.getClientRects().length > 0 && !el.closest('[inert]');
}

function overlayZIndex(el: Element) {
  return Number.parseFloat((el as HTMLElement).style.zIndex) || 0;
}

/** The content element of the topmost `df-modal` dialog on screen. */
export function topDialogContent(): HTMLElement | undefined {
  let top: HTMLElement | undefined;
  let topZ = -Infinity;
  document.querySelectorAll<HTMLElement>('.df-modal.v-overlay--active').forEach((overlay) => {
    const content = overlay.querySelector<HTMLElement>(':scope > .v-overlay__content');
    const z = overlayZIndex(overlay);
    if (content && isOnScreen(content) && z >= topZ) {
      top = content;
      topZ = z;
    }
  });
  return top;
}

/**
 * Focuses the first of `candidates` on screen after the next render. Where none is, focuses the topmost dialog on
 * screen, and where there is none, leaves focus as it is. Does nothing when focus is already on an element on screen
 * outside `content`, the dialog that closed.
 */
export function returnFocus(candidates: HTMLElement[], content?: HTMLElement) {
  nextTick(() => {
    const focused = focusedElement();
    if (focused && isOnScreen(focused) && !content?.contains(focused)) return;
    (candidates.find(isOnScreen) ?? topDialogContent())?.focus({ preventScroll: true });
  });
}

/**
 * Focuses the first of `candidates` that is on screen inside `content`, or `content` itself where none is. Returns
 * false, focusing nothing, while `content` is not on screen.
 */
export function focusWithin(content: HTMLElement | undefined, candidates: HTMLElement[]): boolean {
  if (!content || !isOnScreen(content)) return false;
  const target = candidates.find((el) => content.contains(el) && isOnScreen(el)) ?? content;
  target.focus({ preventScroll: true });
  return true;
}
