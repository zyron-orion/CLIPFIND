import { useState } from "react";
import { Modal } from "./ui";
import { useConfirm } from "../lib/confirm";

export default function ConfirmHost() {
  const { open, title, description, confirmLabel, cancelLabel, destructive, onConfirm, close } =
    useConfirm();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!onConfirm) {
      close();
      return;
    }
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      close();
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      destructive={destructive}
      busy={busy}
      onConfirm={() => void run()}
      onClose={close}
    />
  );
}
