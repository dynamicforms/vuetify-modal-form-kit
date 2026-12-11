const WIDTH_FEATURE = /^\(\s*(min|max)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)$/;

function matchesWidth(query: string): boolean | undefined {
  const conditions = query.split(/\s+and\s+/i).map((condition) => WIDTH_FEATURE.exec(condition.trim()));
  if (conditions.some((condition) => !condition)) return undefined;
  const width = window.innerWidth;
  return conditions.every((condition) => {
    const [, bound, px] = condition!;
    return bound === 'min' ? width >= Number(px) : width <= Number(px);
  });
}

function staticMediaQueryList(media: string, matches: boolean): MediaQueryList {
  return {
    media,
    matches,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  };
}

/**
 * Evaluates `min-width` / `max-width` media queries against `window.innerWidth`, so that a test sets the viewport
 * width by assigning `innerWidth`. jsdom evaluates `matchMedia` against a fixed 1024 px screen, and Vuetify's display
 * resolves breakpoints through `matchMedia` where the window has it. Other queries go to jsdom's `matchMedia`, or
 * match nothing where jsdom has none.
 */
export function emulateViewportWidth() {
  const jsdomMatchMedia = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : undefined;
  window.matchMedia = (query: string) => {
    const matches = matchesWidth(query);
    if (matches !== undefined) return staticMediaQueryList(query, matches);
    return jsdomMatchMedia?.(query) ?? staticMediaQueryList(query, false);
  };
}
