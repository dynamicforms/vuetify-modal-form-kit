export { default as ModalView } from './df-api.component.vue';
export { default as DfModal } from './df-modal.component.vue';
export { type DfModalProps, type DfModalSlots, isTitleBarAction } from './df-modal.types';
export {
  default as modal,
  type CloseablePromise,
  type CustomOptions,
  type DialogProps,
  type FormActions,
  type ModalOptions,
  useDialog,
} from './api';
export {
  type DialogSize,
  type DialogSizeName,
  defaultDialogSize,
  dialogSizes,
  isDialogSize,
  resolveDialogSize,
} from './dialog-size';
export { setDfModalDefaults, type DfModalDefaults } from './modal-defaults';
export { defaultDialogActions, type DialogActionFactories } from './dialog-actions';
export { defaultTranslateNamespace, type ModalTranslationSettings, translateStrings } from './translations';
