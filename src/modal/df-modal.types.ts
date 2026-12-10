import * as Form from '@dynamicforms/vue-forms';
import { RenderableValue } from '@dynamicforms/vuetify-inputs';

import type { DialogSizeName } from './dialog-size';

declare module '@dynamicforms/vuetify-inputs' {
  interface ActionRenderOptions {
    /**
     * `<df-modal>` draws the action in its title bar, as an icon button before the close button, instead of in the
     * actions row. The icon is the action's `icon`; the label is the button's `aria-label` and `title`. A flag of the
     * whole action: a breakpoint's `titleBar` is not read.
     */
    titleBar?: boolean;
  }
}

/** Whether `<df-modal>` draws `action` in its title bar: the `titleBar` flag of its value. */
export function isTitleBarAction(action: Form.Action): boolean {
  return (action.value as { titleBar?: unknown } | undefined)?.titleBar === true;
}

export interface DfModalProps {
  modelValue: boolean;
  size?: DialogSizeName;
  formControl?: Form.Group;
  dialogId?: symbol;
  title?: RenderableValue;
  color?: string;
  icon?: string;
  /**
   * The dialog's accessible name, for a dialog whose title is empty or does not name it. Where unset, the title names
   * the dialog (`aria-labelledby`).
   */
  ariaLabel?: string;
  /**
   * The actions the Enter (`defaultConfirm`) and Esc (`defaultReject`) shortcuts run, and the actions the title bar
   * draws (`titleBar`). The flags are read off the action's value, as `<df-actions>` reads them. The `actions` slot
   * renders the rest.
   */
  actions?: Form.Action[];
}

export type DfModalSlots = {
  title: () => any;
  body: (props: { formControl: Form.Group | undefined }) => any;
  errors: (props: { errors: Form.ValidationError[]; formControl: Form.Group | undefined }) => any;
  actions: () => any;
};
