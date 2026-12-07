/** Global confirm dialogs — avoids window.confirm and keeps one accessible modal. */
import { create } from "zustand";
import { tr } from "./i18n";

interface ConfirmState {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive: boolean;
  onConfirm: (() => void | Promise<void>) | null;
  ask: (options: {
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void | Promise<void>;
  }) => void;
  close: () => void;
}

export const useConfirm = create<ConfirmState>((set) => ({
  open: false,
  title: "",
  description: undefined,
  confirmLabel: "Confirm",
  cancelLabel: "Cancel",
  destructive: false,
  onConfirm: null,
  ask: (options) =>
    set({
      open: true,
      title: options.title,
      description: options.description,
      confirmLabel: options.confirmLabel ?? "Confirm",
      cancelLabel: options.cancelLabel ?? tr("Cancel"),
      destructive: options.destructive ?? false,
      onConfirm: options.onConfirm,
    }),
  close: () => set({ open: false, onConfirm: null }),
}));
