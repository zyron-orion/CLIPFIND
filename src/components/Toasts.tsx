import { CircleCheck, Info, TriangleAlert, X } from "./icons";
import clsx from "clsx";
import { useStore } from "../store/appStore";
import { tr, useTr } from "../lib/i18n";

export default function ToastHost() {
  useTr();
  const toasts = useStore((state) => state.toasts);
  const dismiss = useStore((state) => state.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[80] flex w-[min(420px,calc(100%-32px))] -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.kind === "error" ? "alert" : "status"}
          className={clsx(
            "animate-pop pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl border bg-surface/95 px-3.5 py-2.5 shadow-pop",
            toast.kind === "error" ? "border-danger/35" : "border-line/70",
          )}
        >
          {toast.kind === "success" ? (
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.9} />
          ) : toast.kind === "error" ? (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" strokeWidth={1.9} />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.9} />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium leading-snug text-ink">{toast.title}</p>
            {toast.detail ? (
              <p className="mt-0.5 break-words text-[11.5px] leading-snug text-muted">{toast.detail}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label={tr("Close")}
            onClick={() => dismiss(toast.id)}
            className="mt-0.5 grid h-5 w-5 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-3 w-3" strokeWidth={2.2} />
          </button>
        </div>
      ))}
    </div>
  );
}
