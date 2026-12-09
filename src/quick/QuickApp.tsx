/** Ctrl+Shift+V panel: tiny, keyboard-first, always on top. */
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  AlignLeft,
  Code2,
  FileText,
  Image as ImageIcon,
  Link2,
  Pin,
  Search,
  Star,
} from "../components/icons";
import Logo from "../components/Logo";
import { api, events, subscribe } from "../lib/api";
import { applyDocumentAppearance } from "../lib/appearance";
import { formatNumber, highlightSegments, kindLabel, timeAgo } from "../lib/format";
import { installLocaleSync, refreshLocaleFromStorage, tr, useTr } from "../lib/i18n";
import type { ClipItem, MonitoringStatus, Settings } from "../lib/types";

installLocaleSync();

function KindIcon({ item }: { item: ClipItem }) {
  const className = "h-3.5 w-3.5";
  switch (item.kind) {
    case "code":
      return <Code2 className={className} strokeWidth={1.9} />;
    case "link":
      return <Link2 className={className} strokeWidth={1.9} />;
    case "files":
      return <FileText className={className} strokeWidth={1.9} />;
    case "image":
      return <ImageIcon className={className} strokeWidth={1.9} />;
    default:
      return <AlignLeft className={className} strokeWidth={1.9} />;
  }
}

function previewText(item: ClipItem): string {
  if (item.kind === "image") {
    return `${formatNumber(item.width ?? 0)} × ${formatNumber(item.height ?? 0)} ${tr("Image")}`;
  }
  if (item.kind === "files") {
    return item.files.map((file) => file.name).join(", ");
  }
  return item.preview.replace(/\s+/g, " ").trim();
}

export default function QuickApp() {
  useTr();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ClipItem[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [monitoring, setMonitoring] = useState<MonitoringStatus | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestToken = useRef(0);

  const load = useCallback(async (search: string) => {
    const token = ++requestToken.current;
    setLoading(true);
    try {
      const page = await api.listItems({
        search: search || null,
        kinds: [],
        dateRange: "all",
        pinnedOnly: false,
        favoritesOnly: false,
        sort: "newest",
        limit: 9,
        offset: 0,
      });
      // Typing fires several loads; only the newest query may paint the list.
      if (token !== requestToken.current) return;
      setItems(page.items);
      setActive(0);
    } catch {
      if (token === requestToken.current) setItems([]);
    } finally {
      if (token === requestToken.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshLocaleFromStorage();
    void load("");

    // The quick panel shares the user's appearance settings with the main
    // window, including "System" and the reduced-motion preference.
    let appearance: Settings | null = null;
    const applySettings = (settings: Settings) => {
      appearance = settings;
      applyDocumentAppearance(settings);
    };
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemThemeChange = () => {
      if (appearance?.theme === "system") applyDocumentAppearance(appearance);
    };
    systemTheme.addEventListener("change", onSystemThemeChange);

    void api.getSettings().then(applySettings).catch(() => undefined);
    void api.monitoringStatus().then(setMonitoring).catch(() => undefined);
    inputRef.current?.focus();

    const dispose = subscribe([
      events.onSettingsChanged(applySettings),
      events.onQuickFocus(() => {
        // The Settings window may have switched language, theme or monitoring
        // since the panel was last shown.
        refreshLocaleFromStorage();
        setQuery("");
        void load("");
        void api.getSettings().then(applySettings).catch(() => undefined);
        void api.monitoringStatus().then(setMonitoring).catch(() => undefined);
        window.setTimeout(() => inputRef.current?.focus(), 20);
      }),
    ]);
    return () => {
      systemTheme.removeEventListener("change", onSystemThemeChange);
      dispose();
    };
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(query), 140);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  // Enter pastes straight into the window that was focused before the panel:
  // the Rust command copies the item, hides the panel and sends Ctrl+V.
  const pasteItem = useCallback(async (id: number) => {
    try {
      await api.pasteItem(id);
    } catch {
      await api.hideQuick().catch(() => undefined);
    }
  }, []);

  const pasteActive = useCallback(async () => {
    const item = items[active];
    if (!item) return;
    await pasteItem(item.id);
  }, [items, active, pasteItem]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void api.hideQuick().catch(() => undefined);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((current) =>
          items.length === 0 ? 0 : Math.min(items.length - 1, current + 1),
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((current) => Math.max(0, current - 1));
        return;
      }
      if (event.key === "Enter") {
        // A focused row button already pastes on Enter; don't paste twice.
        if ((event.target as HTMLElement | null)?.closest("button")) return;
        event.preventDefault();
        void pasteActive();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items.length, pasteActive]);

  return (
    <div className="quick-host h-full w-full p-2.5">
      <div className="quick-card animate-pop flex h-full flex-col overflow-hidden rounded-2xl">
        <div className="relative flex items-center gap-2 border-b border-line/40 px-3 py-2">
          <Logo className="h-[18px] w-[18px]" />
          <span className="wordmark text-[10px] font-semibold uppercase tracking-[0.2em]">Clipfind</span>
          <span
            className={clsx(
              "ms-auto flex items-center gap-1.5 text-[10.5px]",
              monitoring?.enabled ? "text-muted" : "text-amber-400/90",
            )}
          >
            <span
              className={clsx(
                "h-1.5 w-1.5 rounded-full",
                monitoring?.enabled ? "live-dot bg-accent" : "bg-amber-400/80",
              )}
            />
            {tr(monitoring?.enabled ? "Live" : "Paused")}
          </span>
        </div>

        <div className="relative px-3 pt-3">
          <Search
            className="pointer-events-none absolute start-[22px] top-[24px] h-[14px] w-[14px] text-muted/75"
            strokeWidth={1.8}
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            dir="auto"
            spellCheck={false}
            placeholder={tr("Search clipboard…")}
            aria-label={tr("Search clipboard history")}
            className="h-9 w-full rounded-xl border border-line/60 bg-surface-2/50 ps-8 pe-3 text-[12.5px] tracking-[-0.008em] text-ink outline-none transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-muted/75 hover:bg-surface-2/70 focus:border-line focus:bg-surface-2/90 focus:shadow-[inset_0_1px_0_rgb(var(--sheen)/0.06),0_0_0_3px_rgb(var(--c-accent)/0.08)] focus-visible:outline-none"
          />
        </div>

        <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-1">
          {loading && items.length === 0 ? (
            <div className="space-y-1 p-1">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex items-center gap-2.5 rounded-lg px-2 py-2" aria-hidden>
                  <div className="h-7 w-7 animate-pulse rounded-lg bg-surface-2" />
                  <div className="h-2.5 flex-1 animate-pulse rounded bg-surface-2" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 text-center">
              <p className="text-[12.5px] font-medium text-ink">{tr("Nothing found")}</p>
              <p className="text-[11.5px] leading-relaxed text-muted">
                {tr(query ? "Try another word." : "Copy something and it appears here.")}
              </p>
            </div>
          ) : (
            items.map((item, index) => {
              const isActive = index === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={-1}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => void pasteItem(item.id)}
                  style={{ animationDelay: `${Math.min(index, 8) * 22}ms` }}
                  className={clsx(
                    "animate-rise relative flex w-full items-center gap-2.5 rounded-lg border px-2 py-1.5 text-start transition-[background-color,border-color,box-shadow] duration-100",
                    isActive
                      ? "border-accent/20 bg-gradient-to-b from-accent/[0.06] to-surface-2/85 shadow-[inset_0_1px_0_rgb(var(--sheen)/0.05)]"
                      : "border-transparent hover:border-line/40 hover:bg-surface-2/45",
                  )}
                >
                  <span
                    className={clsx(
                      "grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-md border transition-colors",
                      isActive
                        ? "border-accent/25 bg-accent/[0.08] text-accent"
                        : "border-line/50 bg-surface-2/70 text-muted/80",
                    )}
                  >
                    {item.kind === "image" && item.thumbUrl ? (
                      <img src={item.thumbUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <KindIcon item={item} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink" dir="auto">
                    {highlightSegments(previewText(item), query).map((segment, segmentIndex) =>
                      segment.match ? (
                        <mark key={segmentIndex}>{segment.text}</mark>
                      ) : (
                        <span key={segmentIndex}>{segment.text}</span>
                      ),
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-[10.5px] text-muted/80">
                    {item.pinned ? <Pin className="h-2.5 w-2.5 text-accent" /> : null}
                    {item.favorite ? <Star className="h-2.5 w-2.5 text-amber-400" /> : null}
                    <span className="hidden sm:inline">{kindLabel(item.kind)}</span>
                    <span className="text-muted/40">·</span>
                    <span>{timeAgo(item.createdAt)}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-1.5 border-t border-line/40 px-2.5 py-1.5 text-[10px] text-muted/75">
          <span className="kbd">↑</span>
          <span className="kbd">↓</span>
          <span>{tr("navigate")}</span>
          <span className="kbd">⏎</span>
          <span>{tr("paste")}</span>
          <span className="kbd">esc</span>
          <span>{tr("close")}</span>
          <span className="ms-auto tabular-nums">
            {tr("{n} shown", { n: formatNumber(items.length) })}
          </span>
        </div>
      </div>
    </div>
  );
}
