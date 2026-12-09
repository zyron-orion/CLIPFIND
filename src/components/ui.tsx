/** Small, consistent building blocks used by every screen. */
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { Check, X } from "./icons";
import { tr } from "../lib/i18n";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary:
    "sheen bg-gradient-to-b from-[rgb(72_226_148)] to-accent text-accent-ink font-semibold border border-accent/40 " +
    "shadow-[inset_0_1px_0_rgb(255_255_255/0.25),inset_0_-1px_0_rgb(0_0_0/0.12),0_6px_18px_-10px_rgb(var(--c-accent)/0.8)] " +
    "hover:brightness-[1.05] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_-1px_0_rgb(0_0_0/0.12),0_10px_26px_-10px_rgb(var(--c-accent)/0.95)] " +
    "active:translate-y-[0.5px] active:brightness-95",
  secondary:
    "bg-gradient-to-b from-surface-2/80 to-surface-2/50 text-ink/90 border border-line/80 " +
    "shadow-[inset_0_1px_0_rgb(var(--sheen)/0.045)] hover:border-line hover:from-surface-3/70 hover:to-surface-3/50 hover:text-ink " +
    "hover:shadow-[inset_0_1px_0_rgb(var(--sheen)/0.06),0_4px_12px_-10px_rgb(var(--shadow-color)/0.55)]",
  ghost: "text-muted hover:text-ink hover:bg-surface-2/60",
  danger:
    "bg-danger/[0.08] text-danger border border-danger/25 hover:bg-danger/[0.14] hover:border-danger/35",
};

const SIZES: Record<Size, string> = {
  sm: "h-7 px-2.5 text-[11.5px] rounded-md gap-1.5",
  md: "h-8 px-3.5 text-[12px] rounded-lg gap-1.5",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  loading,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={clsx(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium tracking-[-0.006em]",
        "transition-[background-color,color,transform,filter,border-color,box-shadow] duration-150",
        "active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  className,
  label,
  active,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      {...props}
      className={clsx(
        "grid h-7 w-7 place-items-center rounded-md text-muted/80 transition-[background-color,color,transform] duration-150",
        "hover:bg-surface-2 hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-40",
        active && "bg-surface-3/80 text-ink shadow-[inset_0_0_0_1px_rgb(var(--c-line)/0.9)] hover:bg-surface-3",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative inline-flex h-[20px] w-[34px] shrink-0 items-center rounded-full border transition-[background-color,border-color,box-shadow] duration-200",
        checked
          ? "border-accent/40 bg-accent/90 shadow-[0_0_0_3px_rgb(var(--c-accent)/0.08)]"
          : "border-line/90 bg-surface-3 shadow-[inset_0_1px_2px_rgb(var(--shadow-color)/0.3)]",
        disabled && "pointer-events-none opacity-40",
      )}
    >
      <span
        className={clsx(
          "ms-[2px] grid h-[14px] w-[14px] place-items-center rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-spring",
          checked ? "translate-x-[14px] rtl:-translate-x-[14px]" : "translate-x-0",
        )}
      >
        {checked ? <Check className="h-2 w-2 text-accent" strokeWidth={3.5} /> : null}
      </span>
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={clsx(
        "premium-card rounded-xl border border-line/60 backdrop-blur-[2px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  icon,
  children,
  count,
}: {
  active?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-medium tracking-[-0.006em]",
        "transition-[background-color,border-color,color,box-shadow] duration-150",
        active
          ? "border-line bg-surface-3/70 text-ink shadow-[inset_0_1px_0_rgb(var(--sheen)/0.05)] [&>svg]:text-accent"
          : "border-transparent text-muted/85 hover:bg-surface-2/60 hover:text-ink [&>svg]:text-muted/75",
      )}
    >
      {icon}
      {children}
      {typeof count === "number" ? (
        <span className={clsx("text-[10.5px] tabular-nums", active ? "text-muted/75" : "text-muted/75")}>
          {count}
        </span>
      ) : null}
    </button>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col items-center justify-center gap-3.5 px-8 py-20 text-center", className)}>
      <div className="relative">
        <div aria-hidden className="absolute inset-0 rounded-[18px] bg-accent/[0.08] blur-xl" />
        <div className="breathing-ring relative grid h-[52px] w-[52px] place-items-center rounded-[15px] border border-line/60 bg-gradient-to-b from-surface-2 to-surface/30 text-accent/80 shadow-[inset_0_1px_0_rgb(var(--sheen)/0.05)]">
          {icon}
        </div>
      </div>
      <div className="space-y-1">
        <p className="text-[13.5px] font-medium tracking-[-0.014em] text-ink">{title}</p>
        <p className="mx-auto max-w-[320px] text-[12px] leading-relaxed text-muted/80">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Modal({
  open,
  title,
  description,
  children,
  confirmLabel = "Confirm",
  cancelLabel = tr("Cancel"),
  destructive,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement as HTMLElement | null;

    const focusables = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.offsetParent !== null);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      // Keep Tab inside the dialog. Without this, focus walks into the app
      // behind the overlay while the dialog is still open.
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="animate-fade fixed inset-0 z-50 grid place-items-center bg-black/60 p-6 backdrop-blur-[4px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className="modal-card animate-pop w-full max-w-[400px] rounded-2xl border border-line/70 p-4 edge-light"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-[13.5px] font-semibold tracking-[-0.016em] text-ink">{title}</h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-[12px] leading-relaxed text-muted/90">{description}</p>
            ) : null}
          </div>
          <IconButton label={tr("Close")} onClick={onClose}>
            <X className="h-3.5 w-3.5" strokeWidth={1.9} />
          </IconButton>
        </div>
        {children ? <div className="mt-3.5">{children}</div> : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
            loading={busy}
            autoFocus
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="text-[11.5px] font-medium text-ink/90">{label}</span>
      {children}
      {hint ? <span className="text-[11px] leading-relaxed text-muted/80">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "h-8 w-full rounded-md border border-line/80 bg-surface-2/60 px-2.5 text-[12px] text-ink outline-none transition-[border-color,background-color,box-shadow] placeholder:text-muted/75 hover:bg-surface-2 focus:border-accent/45 focus:bg-surface-3/70 focus:shadow-[0_0_0_3px_rgb(var(--c-accent)/0.08)]";

export const selectClass =
  "h-7 rounded-md border border-line/70 bg-surface-2/50 px-2 text-[11.5px] text-ink/90 outline-none transition-[background-color,border-color] hover:bg-surface-2/80 focus:border-accent/45";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("h-4 w-4 animate-spin text-muted", className)} />;
}
