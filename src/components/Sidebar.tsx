import clsx from "clsx";
import { CirclePause, CirclePlay } from "lucide-react";
import {
  Clock as HistoryIcon,
  Image as MediaIcon,
  Pin as PinIcon,
  Settings as SettingsIcon,
  Shield as ShieldIcon,
  Star as StarIcon,
} from "@neaticons/react/rounded-duotone";
import type { ComponentType, SVGProps } from "react";
import { useStore } from "../store/appStore";
import { formatBytes } from "../lib/format";
import type { View } from "../lib/types";

interface NavEntry {
  view: View;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  count?: number;
}

export default function Sidebar() {
  const view = useStore((state) => state.view);
  const setView = useStore((state) => state.setView);
  const stats = useStore((state) => state.stats);
  const monitoring = useStore((state) => state.monitoring);
  const settings = useStore((state) => state.settings);
  const setMonitoring = useStore((state) => state.setMonitoring);

  const nav: NavEntry[] = [
    { view: "history", label: "History", icon: HistoryIcon, count: stats?.itemCount },
    { view: "pinned", label: "Pinned", icon: PinIcon, count: stats?.pinnedCount },
    { view: "favorites", label: "Favorites", icon: StarIcon, count: stats?.favoriteCount },
    { view: "media", label: "Media Library", icon: MediaIcon, count: stats?.imageCount },
    { view: "privacy", label: "Privacy & Storage", icon: ShieldIcon },
    { view: "settings", label: "Settings", icon: SettingsIcon },
  ];

  const limitBytes = (settings?.storageLimitMb ?? 1024) * 1024 * 1024;
  const usedBytes = stats?.totalBytes ?? 0;
  const percent = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
  const enabled = monitoring?.enabled ?? settings?.monitoringEnabled ?? true;

  return (
    <nav className="flex w-[232px] shrink-0 flex-col border-r border-line/70 bg-surface/40">
      <div className="flex flex-col gap-0.5 px-2.5 pt-3">
        {nav.map((entry) => {
          const active = view === entry.view;
          const Icon = entry.icon;
          return (
            <button
              key={entry.view}
              type="button"
              onClick={() => setView(entry.view)}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[12.8px] transition-colors duration-150",
                active
                  ? "bg-surface-2/90 bg-gradient-to-r from-accent/[0.10] to-transparent text-ink shadow-[inset_0_0_0_1px_rgb(var(--c-line)/0.7)]"
                  : "text-muted hover:bg-surface-2/60 hover:text-ink",
              )}
            >
              <span
                className={clsx(
                  "absolute inset-y-[9px] left-0 w-[2px] origin-top rounded-full bg-gradient-to-b from-accent to-accent/30 transition-transform duration-200 ease-out",
                  active ? "scale-y-100" : "scale-y-0",
                )}
              />
              <Icon
                className={clsx("h-[15px] w-[15px] shrink-0 transition-transform duration-200 group-hover:scale-110", active ? "text-accent" : "text-muted group-hover:text-ink")}
                strokeWidth={1.8}
              />
              <span className="truncate">{entry.label}</span>
              {typeof entry.count === "number" && entry.count > 0 ? (
                <span
                  className={clsx(
                    "ml-auto rounded-md px-1.5 py-0.5 text-[10.5px] tabular-nums",
                    active ? "bg-accent/12 text-accent" : "text-muted/70",
                  )}
                >
                  {entry.count > 999 ? "999+" : entry.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-auto space-y-2 p-3">
        <div className="rounded-xl border border-line/70 bg-surface-2/50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted/80">Storage used</span>
            <span className="text-[10.5px] tabular-nums text-muted/70">{Math.round(percent)}%</span>
          </div>
          <p className="mt-1 text-[12.5px] font-medium text-ink">
            {formatBytes(usedBytes)}
            <span className="text-muted/70"> / {formatBytes(limitBytes)}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div
              className={clsx("h-full rounded-full transition-[width] duration-500", percent > 90 ? "bg-danger" : "bg-accent")}
              style={{ width: `${Math.max(percent, usedBytes > 0 ? 2 : 0)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-line/70 bg-surface-2/50 px-2.5 py-2">
          <span
            className={clsx(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              enabled ? "bg-accent motion-safe:animate-pulse-ring" : "bg-muted/60",
            )}
          />
          <span className="flex-1 truncate text-[11.5px] text-muted">
            {enabled ? "Monitoring active" : "Monitoring paused"}
          </span>
          <button
            type="button"
            onClick={() => void setMonitoring(!enabled)}
            aria-label={enabled ? "Pause clipboard monitoring" : "Resume clipboard monitoring"}
            title={enabled ? "Pause clipboard monitoring" : "Resume clipboard monitoring"}
            className="grid h-6 w-6 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink"
          >
            {enabled ? <CirclePause className="h-3.5 w-3.5" /> : <CirclePlay className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </nav>
  );
}
