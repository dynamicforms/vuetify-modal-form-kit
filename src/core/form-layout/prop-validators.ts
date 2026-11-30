import { responsiveBreakpoints } from '@dynamicforms/vuetify-inputs';
import { isArray, isNumber, isObjectLike, isString } from 'lodash-es';

/**
 * The keys a per-breakpoint layout prop is written under: the plain name and one `<name>-<breakpoint>` per
 * breakpoint from `sm` up. `v-row` and `v-col` have no `xs` variant; the plain name applies there.
 */
export function withBreakpointVariants(...keys: string[]): string[] {
  const breakpoints = responsiveBreakpoints.filter((bp) => bp !== 'xs');
  return [...keys, ...breakpoints.flatMap((bp) => keys.map((key) => `${key}-${bp}`))];
}

/** A class binding is a string, a list of strings or a class-to-flag object. */
export function isValidClass(v: unknown): boolean {
  return isString(v) || (isArray(v) && v.every((i) => isString(i))) || (isObjectLike(v) && !isArray(v));
}

/**
 * A style binding is a string, a property-to-value object, or a list of either; a property holds a string or a
 * number.
 */
export function isValidStyle(v: unknown): boolean {
  if (isString(v)) return true;
  if (isArray(v)) return v.every(isValidStyle);
  if (isObjectLike(v)) {
    return Object.entries(<object>v).every(([key, val]) => isString(key) && (isString(val) || isNumber(val)));
  }
  return false;
}

const isGapSize = (v: unknown): boolean => (isNumber(v) && Number.isFinite(v) && v >= 0) || (isString(v) && v !== '');

/** A row gap is a size - a non-negative number of pixels or a CSS length - or a pair of sizes, `[x, y]`. */
export function isValidGap(v: unknown): boolean {
  if (isArray(v)) return v.length === 2 && v.every(isGapSize);
  return isGapSize(v);
}
