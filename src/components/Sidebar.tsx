import clsx from "clsx";
import type { ComponentType, SVGProps } from "react";
import {
  Clock as HistoryIcon,
  Image as MediaIcon,
  Pin as PinIcon,
  Settings as SettingsIcon,
  Shield as ShieldIcon,
  Star as StarIcon,
} from "@neaticons/react/rounded-duotone";
import { Archive, Pause, Play } from "./icons";
import { useStore } from "../store/appStore";
import { formatBytes, formatNumber } from "../lib/format";
import { tr, useTr } from "../lib/i18n";
import type { View } from "../lib/types";

interface NavEntry {
  view: View;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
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
        { view: "history", label: tr("History"), icon: HistoryIcon, count: stats?.itemCount },
        { view: "pinned", label: tr("Pinned"), icon: PinIcon, count: stats?.pinnedCount },
        { view: "favorites", label: tr("Favorites"), icon: StarIcon, count: stats?.favoriteCount },
        { view: "media", label: tr("Media"), icon: MediaIcon, count: stats?.imageCount },
      ],
    },
    {
      label: tr("System"),
      items: [
        { view: "privacy", label: tr("Privacy & Storage"), icon: ShieldIcon },
        { view: "settings", label: tr("Settings"), icon: SettingsIcon },
      ],
    },
  ];

  const limitBytes = (settings?.storageLimitMb ?? 1024) * 1024 * 1024;
  const usedBytes = stats?.totalBytes ?? 0;
  const percent = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
  const enabled = monitoring?.enabled ?? settings?.monitoringEnabled ?? true;

  return (
    <nav className="flex w-[228px] shrink-0 flex-col pt-1">
      <div className="flex flex-col gap-6 px-1.5">
        {groups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="select-none px-2.5 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted/45">
              {group.label}
            </p>
            {group.items.map((entry) => {
              const active = view === entry.view;
              const Icon = entry.icon;
              return (
                <button
                  key={entry.view}
                  type="button"
                  onClick={() => setView(entry.view)}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "group relative flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-[12.5px] tracking-[-0.008em]",
                    "transition-[background-color,color,box-shadow] duration-150",
                    active
                      ? "bg-surface-2/90 text-ink shadow-[inset_0_0_0_1px_rgb(var(--c-line)/0.7),inset_0_1px_0_rgb(var(--sheen)/0.04)]"
                      : "text-muted/90 hover:bg-surface-2/45 hover:text-ink",
                  )}
                >
                  <span
                    aria-hidden
                    className={clsx(
                      "absolute start-0 top-1/2 h-3.5 w-[2px] -translate-y-1/2 rounded-full bg-accent transition-opacity duration-200",
                      active ? "opacity-100 shadow-[0_0_8px_rgb(var(--c-accent)/0.7)]" : "opacity-0",
                    )}
                  />
                  <span
                    className={clsx(
                      "relative grid h-5 w-5 shrink-0 place-items-center transition-colors duration-200",
                      active ? "text-accent" : "text-muted/55 group-hover:text-muted",
                    )}
                  >
                    <Icon
                      className="h-[16px] w-[16px] transition-transform duration-200 group-hover:scale-[1.06]"
                      aria-hidden
                    />
                  </span>
                  <span className={clsx("truncate", active ? "font-medium" : "font-normal")}>
                    {entry.label}
                  </span>
                  {typeof entry.count === "number" && entry.count > 0 ? (
                    <span
                      className={clsx(
                        "ms-auto text-[10.5px] font-medium tabular-nums",
                        active ? "text-accent/90" : "text-muted/45 group-hover:text-muted/70",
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
        <div className="rounded-lg border border-line/50 bg-surface/40 p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted/50">
              <Archive className="h-2.5 w-2.5" strokeWidth={2} aria-hidden />
              {tr("Storage")}
            </span>
            <span className="text-[10px] font-medium tabular-nums text-muted/50">
              {percent > 0 && percent < 1
                ? tr("Less than 1%")
                : `${formatNumber(Math.round(percent))}%`}
            </span>
          </div>
          <p className="mt-1.5 text-[12px] font-medium tabular-nums tracking-[-0.01em] text-ink/90">
            {formatBytes(usedBytes)}
            <span className="font-normal text-muted/45"> / {formatBytes(limitBytes)}</span>
          </p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3/80">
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
            {enabled ? (
              <span className="absolute inset-0 rounded-full bg-accent motion-safe:animate-pulse-ring" />
            ) : null}
            <span
              className={clsx("h-1.5 w-1.5 rounded-full", enabled ? "bg-accent" : "bg-muted/40")}
            />
          </span>
          <span className="flex-1 truncate text-[11px] text-muted/80">
            {enabled ? tr("Monitoring") : tr("Paused")}
          </span>
          <button
            type="button"
            onClick={() => void setMonitoring(!enabled)}
            aria-label={tr(enabled ? "Pause clipboard monitoring" : "Resume clipboard monitoring")}
            title={tr(enabled ? "Pause clipboard monitoring" : "Resume clipboard monitoring")}
            className="grid h-6 w-6 place-items-center rounded-md text-muted/60 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {enabled ? (
              <Pause className="h-3 w-3" strokeWidth={2.2} />
            ) : (
              <Play className="h-3 w-3" strokeWidth={2.2} />
            )}
          </button>
        </div>

        {info?.version ? (
          <p className="px-2 text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted/30">
            v{info.version} · {tr("Offline clipboard")}
          </p>
        ) : null}
      </div>
    </nav>
  );
}
