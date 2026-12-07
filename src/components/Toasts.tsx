import {
  AlertTriangle,
  CheckCircle as CheckCircle2,
  Close as X,
  InfoCircle as Info,
} from "@neaticons/react/rounded-duotone";
import clsx from "clsx";
import { useStore } from "../store/appStore";

export default function ToastHost() {
  const toasts = useStore((state) => state.toasts);
  const dismiss = useStore((state) => state.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[330px] flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={clsx(
            "pointer-events-auto flex animate-pop items-start gap-2.5 rounded-xl border bg-surface/95 px-3 py-2.5 shadow-pop backdrop-blur",
            toast.kind === "error" ? "border-danger/35" : "border-line/80",
          )}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          ) : toast.kind === "error" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium leading-snug text-ink">{toast.title}</p>
            {toast.detail ? (
              <p className="mt-0.5 break-words text-[11.5px] leading-snug text-muted">{toast.detail}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
            className="mt-0.5 grid h-5 w-5 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
