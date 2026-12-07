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
} from "lucide-react";
import Logo from "../components/Logo";
import { api, events, subscribe } from "../lib/api";
import { KIND_LABEL, highlightSegments, timeAgo } from "../lib/format";
import type { ClipItem, MonitoringStatus } from "../lib/types";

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
  if (item.kind === "image") return `${item.width ?? 0} × ${item.height ?? 0} image`;
  if (item.kind === "files") {
    return item.files.map((file) => file.name).join(", ");
  }
  return item.preview.replace(/\s+/g, " ").trim();
}

export default function QuickApp() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ClipItem[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [monitoring, setMonitoring] = useState<MonitoringStatus | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (search: string) => {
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
      setItems(page.items);
      setActive(0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("");
    void api
      .getSettings()
      .then((settings) => {
        document.documentElement.dataset.theme = settings.theme === "light" ? "light" : "dark";
      })
      .catch(() => undefined);
    void api.monitoringStatus().then(setMonitoring).catch(() => undefined);
    inputRef.current?.focus();

    const dispose = subscribe([
      events.onQuickFocus(() => {
        setQuery("");
        void load("");
        void api.monitoringStatus().then(setMonitoring).catch(() => undefined);
        window.setTimeout(() => inputRef.current?.focus(), 20);
      }),
    ]);
    return () => dispose();
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(query), 140);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  const copyActive = useCallback(async () => {
    const item = items[active];
    if (!item) return;
    try {
      await api.copyItem(item.id);
    } catch {
      /* the panel closes either way */
    }
    await api.hideQuick().catch(() => undefined);
  }, [items, active]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void api.hideQuick().catch(() => undefined);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((current) => Math.min(items.length - 1, current + 1));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((current) => Math.max(0, current - 1));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        void copyActive();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items.length, copyActive]);

  return (
    <div className="quick-host h-full w-full p-2.5">
      <div className="quick-card animate-pop flex h-full flex-col overflow-hidden rounded-2xl border border-line/80 shadow-pop">
        <div className="flex items-center gap-2 border-b border-line/60 px-3.5 py-2.5">
          <Logo className="h-5 w-5" />
          <span className="text-[11px] font-semibold tracking-[0.16em] text-muted">CLIPFIND</span>
          <span
            className={clsx(
              "ml-auto flex items-center gap-1.5 text-[10.5px]",
              monitoring?.enabled ? "text-muted" : "text-amber-400/90",
            )}
          >
            <span
              className={clsx(
                "h-1.5 w-1.5 rounded-full",
                monitoring?.enabled ? "bg-accent" : "bg-amber-400/80",
              )}
            />
            {monitoring?.enabled ? "Live" : "Paused"}
          </span>
        </div>

        <div className="relative px-3 pt-3">
          <Search className="pointer-events-none absolute left-6 top-[26px] h-4 w-4 text-muted/80" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            dir="auto"
            spellCheck={false}
            placeholder="Search clipboard…"
            aria-label="Search clipboard"
            className="h-10 w-full rounded-xl border border-line/80 bg-surface-2/80 pl-9 pr-3 text-[13.5px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent/50 focus:bg-surface focus-visible:outline-none"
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
              <p className="text-[12.5px] font-medium text-ink">Nothing found</p>
              <p className="text-[11.5px] leading-relaxed text-muted">
                {query ? "Try another word." : "Copy something and it appears here."}
              </p>
            </div>
          ) : (
            items.map((item, index) => {
              const isActive = index === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => void copyActive()}
                  style={{ animationDelay: `${Math.min(index, 8) * 22}ms` }}
                  className={clsx(
                    "animate-rise flex w-full items-center gap-2.5 rounded-lg border px-2 py-1.5 text-left transition-colors duration-100",
                    isActive
                      ? "border-accent/35 bg-accent/[0.09]"
                      : "border-transparent hover:bg-surface-2/60",
                  )}
                >
                  <span
                    className={clsx(
                      "grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg border border-line/60 bg-surface-2",
                      isActive ? "text-accent" : "text-muted",
                    )}
                  >
                    {item.kind === "image" && item.thumbUrl ? (
                      <img src={item.thumbUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <KindIcon item={item} />
                    )}
                  </span>
                  <span
                    className="min-w-0 flex-1 truncate text-[12.5px] text-ink"
                    dir="auto"
                  >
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
                    <span className="hidden sm:inline">{KIND_LABEL[item.kind]}</span>
                    <span className="text-muted/40">·</span>
                    <span>{timeAgo(item.createdAt)}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-line/60 px-3 py-2 text-[10.5px] text-muted/80">
          <span className="kbd">↑</span>
          <span className="kbd">↓</span>
          <span>navigate</span>
          <span className="kbd">⏎</span>
          <span>paste</span>
          <span className="kbd">esc</span>
          <span>close</span>
          <span className="ml-auto tabular-nums">{items.length} shown</span>
        </div>
      </div>
    </div>
  );
}
