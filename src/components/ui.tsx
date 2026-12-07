/** Small, consistent building blocks used by every screen. */
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Check, Loader2, X } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary:
    "sheen bg-accent text-accent-ink font-semibold shadow-[0_10px_30px_-14px_rgb(var(--c-accent)/0.9)] hover:brightness-[1.06] active:brightness-95",
  secondary:
    "bg-surface-2 text-ink border border-line hover:bg-surface-3 hover:border-line/80",
  ghost: "text-muted hover:text-ink hover:bg-surface-2",
  danger: "bg-danger/10 text-danger border border-danger/30 hover:bg-danger/15",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[12px] rounded-lg gap-1.5",
  md: "h-9.5 px-4 text-[13px] rounded-xl gap-2",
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
        "inline-flex select-none items-center justify-center whitespace-nowrap transition-[background-color,color,transform,filter,border-color] duration-150",
        "active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45",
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
        "grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors duration-150",
        "hover:bg-surface-2 hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-40",
        active && "bg-accent/12 text-accent hover:bg-accent/16 hover:text-accent",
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
        "relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full border transition-colors duration-200",
        checked ? "border-accent/50 bg-accent/85" : "border-line bg-surface-3",
        disabled && "pointer-events-none opacity-40",
      )}
    >
      <span
        className={clsx(
          "ml-[2px] grid h-[16px] w-[16px] place-items-center rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[16px]" : "translate-x-0",
        )}
      >
        {checked ? <Check className="h-2.5 w-2.5 text-accent" strokeWidth={3.5} /> : null}
      </span>
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={clsx(
        "rounded-2xl border border-line/90 bg-surface/70 shadow-panel backdrop-blur-[2px]",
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
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors duration-150",
        active
          ? "border-accent/40 bg-accent/15 text-accent"
          : "border-line/80 bg-surface/60 text-muted hover:border-line hover:bg-surface-2 hover:text-ink",
      )}
    >
      {icon}
      {children}
      {typeof count === "number" ? (
        <span className={clsx("text-[11px]", active ? "text-accent/80" : "text-muted/80")}>{count}</span>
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
    <div className={clsx("flex flex-col items-center justify-center gap-3 px-8 py-16 text-center", className)}>
      <div className="breathing-ring grid h-14 w-14 place-items-center rounded-2xl border border-line/70 bg-surface-2/70 text-muted/80">
        {icon}
      </div>
      <div className="space-y-1">
        <p className="text-[14px] font-semibold text-ink">{title}</p>
        <p className="mx-auto max-w-[360px] text-[12.5px] leading-relaxed text-muted">{description}</p>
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
  cancelLabel = "Cancel",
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
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-6 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[420px] animate-scale-in rounded-2xl border border-line bg-surface p-5 shadow-pop">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            {description ? (
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{description}</p>
            ) : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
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
      <span className="text-[12px] font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="text-[11.5px] leading-relaxed text-muted/90">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "h-9 w-full rounded-lg border border-line bg-surface-2 px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent/60 focus:bg-surface-3";

export const selectClass =
  "h-8 rounded-lg border border-line bg-surface-2 px-2 text-[12.5px] text-ink outline-none transition-colors hover:bg-surface-3 focus:border-accent/60";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("h-4 w-4 animate-spin text-muted", className)} />;
}
