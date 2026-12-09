import clsx from "clsx";
import type { ComponentType, SVGProps } from "react";
import {
  Clock as HistoryIcon,
  Image as MediaIcon,
  Pin as PinIcon,
  Settings as SettingsIcon,
  Shield as ShieldIcon,
  Star as StarIcon,
} from "@neaticons/react/rounded-stroke";
import {
  Clock as HistoryActiveIcon,
  Image as MediaActiveIcon,
  Pin as PinActiveIcon,
  Settings as SettingsActiveIcon,
  Shield as ShieldActiveIcon,
  Star as StarActiveIcon,
} from "@neaticons/react/rounded-solid";
import { Archive, Pause, Play } from "./icons";
import { useStore } from "../store/appStore";
import { formatBytes, formatNumber } from "../lib/format";
import { tr, useTr } from "../lib/i18n";
import type { View } from "../lib/types";

interface NavEntry {
  view: View;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  activeIcon: ComponentType<SVGProps<SVGSVGElement>>;
  count?: number;
}

export default function Sidebar() {
  useTr();
  const view = useStore((state) => state.view);
  const setView = useStore((state) => state.setView);
  const stats = useStore((state) => state.stats);
  const monitoring = useStore((state) => state.monitoring);
  const settings = useStore((state) => state.settings);
  const info = useStore((state) => state.info);
  const setMonitoring = useStore((state) => state.setMonitoring);

  const groups: Array<{ label: string; items: NavEntry[] }> = [
    {
      label: tr("Library"),
      items: [
        { view: "history", label: tr("History"), icon: HistoryIcon, activeIcon: HistoryActiveIcon, count: stats?.itemCount },
        { view: "pinned", label: tr("Pinned"), icon: PinIcon, activeIcon: PinActiveIcon, count: stats?.pinnedCount },
        { view: "favorites", label: tr("Favorites"), icon: StarIcon, activeIcon: StarActiveIcon, count: stats?.favoriteCount },
        { view: "media", label: tr("Media"), icon: MediaIcon, activeIcon: MediaActiveIcon, count: stats?.imageCount },
      ],
    },
    {
      label: tr("System"),
      items: [
        { view: "privacy", label: tr("Privacy & Storage"), icon: ShieldIcon, activeIcon: ShieldActiveIcon },
        { view: "settings", label: tr("Settings"), icon: SettingsIcon, activeIcon: SettingsActiveIcon },
      ],
    },
  ];

  const limitBytes = (settings?.storageLimitMb ?? 1024) * 1024 * 1024;
  const usedBytes = stats?.totalBytes ?? 0;
  const percent = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
  const enabled = monitoring?.enabled ?? settings?.monitoringEnabled ?? true;
  const active = enabled && (monitoring?.active ?? true);
  const statusLabel = !enabled ? tr("Paused") : active ? tr("Connected") : tr("Monitoring error");

  return (
    <nav className="flex w-[200px] shrink-0 flex-col pt-1">
      <div className="flex flex-col gap-4 px-1.5">
        {groups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="select-none px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.17em] text-muted/75">
              {group.label}
            </p>
            {group.items.map((entry) => {
              const active = view === entry.view;
              const Glyph = active ? entry.activeIcon : entry.icon;
              return (
                <button
                  key={entry.view}
                  type="button"
                  onClick={() => setView(entry.view)}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "group relative flex h-[34px] w-full items-center gap-2 rounded-lg px-1.5 text-[12px] tracking-[-0.008em]",
                    "transition-[background-color,color,box-shadow] duration-150",
                    active
                      ? "bg-gradient-to-b from-surface-2/95 to-surface/60 text-ink shadow-[inset_0_0_0_1px_rgb(var(--c-line)/0.8),inset_0_1px_0_rgb(var(--sheen)/0.06),0_8px_18px_-18px_rgb(var(--shadow-color)/0.9)]"
                      : "text-muted/90 hover:bg-surface-2/45 hover:text-ink",
                  )}
                >
                  <span
                    aria-hidden
                    className={clsx(
                      "absolute start-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-gradient-to-b from-accent to-accent/35 transition-opacity duration-200",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span
                    className={clsx(
                      "relative grid h-[28px] w-[28px] shrink-0 place-items-center rounded-[9px] border transition-[background-color,color,border-color] duration-200",
                      active
                        ? "border-accent/35 bg-gradient-to-b from-accent-2/25 to-accent/10 text-accent"
                        : "border-line/65 bg-surface-3/55 text-muted/85 group-hover:border-line/80 group-hover:bg-surface-3/80 group-hover:text-ink",
                    )}
                  >
                    <Glyph
                      className="h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-[1.06]"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  </span>
                  <span className={clsx("truncate", active ? "font-medium" : "font-normal")}>
                    {entry.label}
                  </span>
                  {typeof entry.count === "number" && entry.count > 0 ? (
                    <span
                      className={clsx(
                        "ms-auto rounded-full px-1.5 py-px text-[10px] font-medium tabular-nums transition-colors",
                        active
                          ? "bg-accent/[0.10] text-accent/90"
                          : "text-muted/75 group-hover:bg-surface-3/50 group-hover:text-muted/90",
                      )}
                    >
                      {entry.count > 999 ? "999+" : formatNumber(entry.count)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-auto space-y-1.5 p-1.5 pt-3">
        <div className="premium-card rounded-xl border border-line/50 p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/80">
              <Archive className="h-2.5 w-2.5" strokeWidth={2} aria-hidden />
              {tr("Storage")}
            </span>
            <span className="text-[10px] font-medium tabular-nums text-muted/80">
              {percent > 0 && percent < 1
                ? tr("Less than 1%")
                : `${formatNumber(Math.round(percent))}%`}
            </span>
          </div>
          <p className="mt-1.5 text-[12px] font-medium tabular-nums tracking-[-0.01em] text-ink/90">
            {formatBytes(usedBytes)}
            <span className="font-normal text-muted/75"> / {formatBytes(limitBytes)}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(var(--shadow-color)/0.35)]">
            <div
              className={clsx(
                "h-full rounded-full transition-[width] duration-500 ease-out",
                percent > 90 ? "bg-danger" : "meter-fill",
              )}
              style={{ width: `${Math.max(percent, usedBytes > 0 ? 2 : 0)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 px-2 py-1">
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span
              className={clsx(
                "h-1.5 w-1.5 rounded-full",
                !enabled ? "bg-muted/40" : active ? "live-dot bg-accent" : "bg-danger",
              )}
            />
          </span>
          <span className="flex-1 truncate text-[11px] text-muted/80" title={monitoring?.lastError ?? undefined}>
            {statusLabel}
          </span>
          <button
            type="button"
            onClick={() => void setMonitoring(!enabled)}
            aria-label={tr(enabled ? "Pause clipboard monitoring" : "Resume clipboard monitoring")}
            title={monitoring?.lastError
              ? tr("Last error: {message}", { message: monitoring.lastError })
              : tr(enabled ? "Pause clipboard monitoring" : "Resume clipboard monitoring")}
            className="grid h-6 w-6 place-items-center rounded-md text-muted/75 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {enabled ? (
              <Pause className="h-3 w-3" strokeWidth={2.2} />
            ) : (
              <Play className="h-3 w-3" strokeWidth={2.2} />
            )}
          </button>
        </div>

        {info?.version ? (
          <p className="px-2 text-[10px] font-medium uppercase tracking-[0.12em] text-muted/75">
            v{info.version} · {tr("Offline clipboard")}
          </p>
        ) : null}
      </div>
    </nav>
  );
}
