import { responsiveBreakpoints } from '@dynamicforms/vuetify-inputs';

import { ColumnPropsPartial, RowPropsPartial } from './types';

// a FormBuilder key whose value Vuetify 4 applies through a utility class, mapped to the class's prefix
const rowClassKeys: Record<string, string> = { align: 'align', 'align-content': 'align-content', justify: 'justify' };
const columnClassKeys: Record<string, string> = { order: 'order', alignSelf: 'align-self' };

const suffixedBreakpoints = responsiveBreakpoints.filter((bp) => bp !== 'xs');

// splits `align-md` into `align` and `md`; a key without a breakpoint suffix has no breakpoint
function splitBreakpoint(key: string): [string, string | undefined] {
  const bp = suffixedBreakpoints.find((name) => key.endsWith(`-${name}`));
  return bp ? [key.slice(0, -bp.length - 1), bp] : [key, undefined];
}

function toBindings(props: Record<string, any>, classKeys: Record<string, string>): Record<string, any> {
  const bindings: Record<string, any> = {};
  const classes: string[] = [];
  Object.entries(props).forEach(([key, value]) => {
    if (key === 'class') return;
    const [base, bp] = splitBreakpoint(key);
    const prefix = classKeys[base];
    if (prefix === undefined) {
      bindings[key] = value;
    } else if (value != null) {
      classes.push(bp ? `${prefix}-${bp}-${value}` : `${prefix}-${value}`);
    }
  });
  if (classes.length || props.class != null) bindings.class = [...classes, props.class].filter((c) => c != null);
  return bindings;
}

/**
 * What a serialised row binds onto `v-row`: `align`, `align-content` and `justify` with their breakpoint variants
 * as Vuetify's utility classes (`align-center`, `justify-md-space-between`) next to the row's own `class`, the other
 * props as they are.
 */
export function rowBindings(props: RowPropsPartial): Record<string, any> {
  return toBindings(props, rowClassKeys);
}

/**
 * What a serialised column binds onto `v-col`: `order` with its breakpoint variants and `alignSelf` as Vuetify's
 * utility classes (`order-first`, `order-md-2`, `align-self-center`) next to the column's own `class`, the other
 * props as they are.
 */
export function columnBindings(props: ColumnPropsPartial): Record<string, any> {
  return toBindings(props, columnClassKeys);
}
