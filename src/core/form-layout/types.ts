import { BreakpointNames, BreakpointsJSON, DfInputComponentTag } from '@dynamicforms/vuetify-inputs';

/**
 * The tag of a component `@dynamicforms/vuetify-inputs` draws with, which is what a field states in order to be
 * drawn as something other than `df-input`.
 */
// re-exported so the emitted declarations of the `Extras` augmentation import it
export type { DfInputComponentTag };

export const FormBuilderName = Symbol('FormBuilder');
export const FormBuilderBodyProp = Symbol('FormBuilderBodyProp');

// v-row and v-col have no xs variant of a per-breakpoint prop or class
type BaseBkpt = Exclude<BreakpointNames, 'xs'> | 'base';

export interface FormJSON {
  rows: RowJSON[];
}
// what a form breakpoint serialises to: it states only what it changes, so a missing `rows` inherits the list
// from the breakpoint below it, while an empty one states that the form has no rows there
export type FormJSONBreakpoint = Partial<FormJSON>;
export type FormJSONResponsive = BreakpointsJSON<FormJSON, FormJSONBreakpoint>;

// row declarations
interface CSSProperties {
  [key: string]: string | number;
}

// align, align-content and justify render as Vuetify's utility classes align-<value> / align-<bp>-<value> and the
// like on the v-row
type Align = 'start' | 'center' | 'end' | 'baseline' | 'stretch';
type AlignProps = { [K in BaseBkpt as K extends 'base' ? 'align' : `align-${K}`]?: Align };

type AlignContent = 'start' | 'center' | 'end' | 'stretch' | 'space-between' | 'space-around' | 'space-evenly';
type AlignContentProps = {
  [K in BaseBkpt as K extends 'base' ? 'align-content' : `align-content-${K}`]?: AlignContent;
};

type Justify = 'start' | 'center' | 'end' | 'space-between' | 'space-around' | 'space-evenly';
type JustifyProps = { [K in BaseBkpt as K extends 'base' ? 'justify' : `justify-${K}`]?: Justify };

/** A gap between columns: one size for both directions, or `[x, y]`; a number is in pixels. */
export type RowGap = number | string | [number | string, number | string];
type GapProps = { [K in BaseBkpt as K extends 'base' ? 'gap' : `gap-${K}`]?: RowGap };

/** The spacing between a row's columns that `v-row`'s `density` sets: 24px, 16px or 8px. */
export type RowDensity = 'default' | 'comfortable' | 'compact';

export interface RowProps extends AlignProps, AlignContentProps, JustifyProps, GapProps {
  density?: RowDensity;
  noGutters?: boolean;
  class?: string | Record<string, boolean> | string[];
  style?: string | CSSProperties | (string | CSSProperties)[];
}

export type RowPropsPartial = Partial<RowProps>;

export interface RowJSON {
  props: RowPropsPartial;
  columns: ColumnJSON[];
}
// what a row breakpoint serialises to: it states only what it changes, so a missing `columns` inherits the list
// from the breakpoint below it, while an empty one states that the row has no columns there
export type RowJSONBreakpoint = Omit<RowJSON, 'columns'> & { columns?: ColumnJSON[] };
export type RowJSONResponsive = BreakpointsJSON<RowJSON, RowJSONBreakpoint>;

// column declarations

// no `cols-<bp>` variant: v-col takes per-breakpoint widths as the props sm/md/lg/xl/xxl, so a `cols-md` key would
// only ever land as an inert DOM attribute. Per-breakpoint widths go through Column.breakpoint().
interface ColsProps {
  cols?: number | 'auto' | boolean;
}
// an offset renders as v-col's class `v-col--offset-<value>` / `v-col--offset-<bp>-<value>`, an order as the
// utility class `order-<value>` / `order-<bp>-<value>`, so what they take is what Vuetify's stylesheet declares a
// class for: 0 through 11 for `offset`, 0 through 12 and the two named positions for `order`
type OffsetProps = { [K in BaseBkpt as K extends 'base' ? 'offset' : `offset-${K}`]?: number };
type OrderProps = { [K in BaseBkpt as K extends 'base' ? 'order' : `order-${K}`]?: number | 'first' | 'last' };

export interface ColumnProps extends ColsProps, OffsetProps, OrderProps {
  // renders as the utility class `align-self-<value>`
  alignSelf?: 'start' | 'end' | 'center' | 'auto' | 'baseline' | 'stretch';
  class?: string | Record<string, boolean> | string[];
  style?: string | CSSProperties | (string | CSSProperties)[];
}
export type ColumnPropsPartial = Partial<ColumnProps>;

export interface ColumnJSON {
  props: ColumnPropsPartial;
  components: ComponentJSON[];
}
// what a column breakpoint serialises to: it states only what it changes, so a missing `components` inherits the
// list from the breakpoint below it, while an empty one states that the column has none there
export type ColumnJSONBreakpoint = Omit<ColumnJSON, 'components'> & { components?: ComponentJSON[] };
export type ColumnJSONResponsive = BreakpointsJSON<ColumnJSON, ColumnJSONBreakpoint>;

// component declarations
export type ComponentProps<T extends Record<string | symbol, any> = Record<string | symbol, any>> = T & {
  toJSON?: (breakpoint?: BreakpointNames) => any;
};

export interface ComponentJSON<T extends ComponentProps = ComponentProps> {
  name: string | symbol;
  props: T | null;
}

export type TwelveDivisible = 1 | 2 | 3 | 4 | 6 | 12;
