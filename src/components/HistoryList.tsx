import { useCallback, useEffect, useRef, useState } from "react";
import { create } from "zustand";
import clsx from "clsx";
import {
  AlignLeft,
  Check,
  CheckCheck,
  Code2,
  FileText,
  Folder,
  Link2,
  Pin,
  SearchX,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "../store/appStore";
import { KIND_LABEL, formatBytes, highlightSegments, languageLabel, timeAgo } from "../lib/format";
import type { ClipItem } from "../lib/types";
import { EmptyState, IconButton, Spinner } from "./ui";
import { useConfirm } from "../lib/confirm";
import { api } from "../lib/api";

type Density = "comfortable" | "compact";

const TITLES: Record<string, string> = {
  history: "Clipboard History",
  pinned: "Pinned",
  favorites: "Favorites",
  media: "Media Library",
};

function KindIcon({ kind }: { kind: ClipItem["kind"] }) {
  const className = "h-[17px] w-[17px]";
  switch (kind) {
    case "code":
      return <Code2 className={className} strokeWidth={1.9} />;
    case "link":
      return <Link2 className={className} strokeWidth={1.9} />;
    case "files":
      return <FileText className={className} strokeWidth={1.9} />;
    case "image":
      return <span className="text-[10px] font-semibold tracking-wide">IMG</span>;
    default:
      return <AlignLeft className={className} strokeWidth={1.9} />;
  }
}

function Preview({ item, query }: { item: ClipItem; query: string }) {
  if (item.kind === "files") {
    const names = item.files.slice(0, 3).map((file) => file.name);
    const extra = item.files.length - names.length;
    return (
      <p className="truncate text-[13px] text-ink" dir="auto">
        {names.join(", ")}
        {extra > 0 ? ` +${extra}` : ""}
      </p>
    );
  }

  if (item.kind === "image") {
    return (
      <p className="truncate text-[13px] text-ink">
        {item.width ?? 0} × {item.height ?? 0} image
        <span className="text-muted"> · {formatBytes(item.byteSize)}</span>
      </p>
    );
  }

  const segments = highlightSegments(item.preview, query);
  return (
    <p
      className={clsx(
        "break-words text-[13px] leading-[1.5] text-ink",
        item.kind === "code" ? "whitespace-pre-wrap font-mono text-[11.5px] leading-[1.55]" : "",
        "line-clamp-2",
      )}
      dir="auto"
    >
      {segments.map((segment, index) =>
        segment.match ? <mark key={index}>{segment.text}</mark> : <span key={index}>{segment.text}</span>,
      )}
    </p>
  );
}

function Row({
  item,
  active,
  checked,
  density,
  query,
}: {
  item: ClipItem;
  active: boolean;
  checked: boolean;
  density: Density;
  query: string;
}) {
  const select = useStore((state) => state.select);
  const copyItem = useStore((state) => state.copyItem);
  const togglePin = useStore((state) => state.togglePin);
  const toggleFavorite = useStore((state) => state.toggleFavorite);
  const [hovered, setHovered] = useState(false);
  const toggleSelection = useSelectionToggle();

  return (
    <div
      role="option"
      aria-selected={active}
      tabIndex={-1}
      data-clip-id={item.id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => void select(item.id)}
      onDoubleClick={() => void copyItem(item.id)}
      className={clsx(
        "group relative flex w-full cursor-default items-center gap-3 rounded-xl border px-3 text-left transition-[background-color,border-color,box-shadow] duration-150",
        density === "compact" ? "py-2" : "py-2.5",
        active
          ? "border-accent/35 bg-surface-2/85 shadow-[0_0_0_1px_rgb(var(--c-accent)/0.18)]"
          : "border-transparent hover:border-line/60 hover:bg-surface-2/45",
        checked && "border-accent/50 bg-accent/[0.06]",
      )}
    >
      <span
        className={clsx(
          "absolute inset-y-2.5 left-0 w-[2px] rounded-full bg-accent transition-opacity",
          active ? "opacity-100" : "opacity-0",
        )}
      />

      <button
        type="button"
        aria-label={checked ? "Remove from selection" : "Add to selection"}
        onClick={(event) => {
          event.stopPropagation();
          toggleSelection(item.id);
        }}
        className={clsx(
          "grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition-all duration-150",
          checked
            ? "border-accent bg-accent text-accent-ink opacity-100"
            : clsx(
                "border-line bg-surface-2 text-transparent",
                hovered || active ? "opacity-100" : "opacity-0",
              ),
        )}
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </button>

      <div
        className={clsx(
          "grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line/70 bg-surface-2/80 text-muted",
          density === "compact" ? "h-9 w-9" : "h-10 w-10",
        )}
      >
        {item.kind === "image" && item.thumbUrl ? (
          <img src={item.thumbUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <KindIcon kind={item.kind} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <Preview item={item} query={query} />
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
          <span>{KIND_LABEL[item.kind] ?? item.kind}</span>
          {item.kind === "code" && item.language ? (
            <>
              <span className="text-muted/40">·</span>
              <span>{languageLabel(item.language)}</span>
            </>
          ) : null}
          <span className="text-muted/40">·</span>
          <span>{timeAgo(item.createdAt)}</span>
          {item.files.length > 1 ? (
            <>
              <span className="text-muted/40">·</span>
              <span>{item.files.length} items</span>
            </>
          ) : null}
        </div>
      </div>

      <div
        className={clsx(
          "flex shrink-0 items-center gap-0.5 transition-opacity duration-150",
          item.pinned || item.favorite || hovered || active ? "opacity-100" : "opacity-0",
        )}
      >
        <button
          type="button"
          aria-label={item.pinned ? "Unpin" : "Pin"}
          onClick={(event) => {
            event.stopPropagation();
            void togglePin(item.id);
          }}
          className={clsx(
            "grid h-7 w-7 place-items-center rounded-md transition-colors hover:bg-surface-3",
            item.pinned ? "text-accent" : "text-muted hover:text-ink",
          )}
        >
          <Pin className="h-3.5 w-3.5" fill={item.pinned ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
          onClick={(event) => {
            event.stopPropagation();
            void toggleFavorite(item.id);
          }}
          className={clsx(
            "grid h-7 w-7 place-items-center rounded-md transition-colors hover:bg-surface-3",
            item.favorite ? "text-amber-400" : "text-muted hover:text-ink",
          )}
        >
          <Star className="h-3.5 w-3.5" fill={item.favorite ? "currentColor" : "none"} />
        </button>
      </div>
    </div>
  );
}

/** Module-level selection store shared by every row. */
const useSelectionStore = create<{
  selected: Set<number>;
  toggle: (id: number) => void;
  clear: () => void;
  set: (ids: number[]) => void;
}>((set, get) => ({
  selected: new Set(),
  toggle: (id) => {
    const next = new Set(get().selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set({ selected: next });
  },
  clear: () => set({ selected: new Set() }),
  set: (ids) => set({ selected: new Set(ids) }),
}));

function useSelectionToggle() {
  return useSelectionStore((state) => state.toggle);
}

export default function HistoryList() {
  const items = useStore((state) => state.items);
  const total = useStore((state) => state.total);
  const loading = useStore((state) => state.loading);
  const loadingMore = useStore((state) => state.loadingMore);
  const hasMore = useStore((state) => state.hasMore);
  const loadMore = useStore((state) => state.loadMore);
  const view = useStore((state) => state.view);
  const query = useStore((state) => state.query);
  const selectedId = useStore((state) => state.selectedId);
  const setKind = useStore((state) => state.setKind);
  const setSearch = useStore((state) => state.setSearch);
  const clearHistory = useStore((state) => state.clearHistory);
  const deleteItems = useStore((state) => state.deleteItems);
  const ask = useConfirm((state) => state.ask);

  const selected = useSelectionStore((state) => state.selected);
  const clearSelection = useSelectionStore((state) => state.clear);

  const [density, setDensity] = useState<Density>("comfortable");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    clearSelection();
    // The store refetches on view change; only the local selection resets here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const onScroll = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    if (node.scrollTop + node.clientHeight > node.scrollHeight - 420) {
      if (hasMore) void loadMore();
    }
  }, [hasMore, loadMore]);

  const selectedIds = Array.from(selected);

  const confirmDeleteSelection = () =>
    ask({
      title: `Delete ${selectedIds.length} item${selectedIds.length === 1 ? "" : "s"}?`,
      description: "This removes the entries from your history. It cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: async () => {
        await deleteItems(selectedIds);
        clearSelection();
      },
    });

  const confirmClear = () =>
    ask({
      title: "Clear clipboard history?",
      description:
        "Every unpinned entry will be deleted, including stored images. Pinned items stay in your history.",
      confirmLabel: "Clear history",
      destructive: true,
      onConfirm: async () => {
        await clearHistory(true);
        clearSelection();
      },
    });

  const searching = query.search.trim().length > 0;
  const filtering = query.kind !== "all" || query.dateRange !== "all";

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 px-5 pb-2 pt-3.5">
        <h1 className="text-[13.5px] font-semibold text-ink">{TITLES[view] ?? "History"}</h1>
        <span className="text-[12px] tabular-nums text-muted">
          ({total} {total === 1 ? "item" : "items"})
        </span>

        <div className="ml-auto flex items-center gap-1">
          <IconButton
            label={density === "comfortable" ? "Compact rows" : "Comfortable rows"}
            onClick={() => setDensity(density === "comfortable" ? "compact" : "comfortable")}
            active={density === "compact"}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
              {density === "compact" ? (
                <>
                  <rect x="2" y="3" width="12" height="1.6" rx="0.8" />
                  <rect x="2" y="7.2" width="12" height="1.6" rx="0.8" />
                  <rect x="2" y="11.4" width="12" height="1.6" rx="0.8" />
                </>
              ) : (
                <>
                  <rect x="2" y="2.5" width="12" height="4.2" rx="1" />
                  <rect x="2" y="9.3" width="12" height="4.2" rx="1" />
                </>
              )}
            </svg>
          </IconButton>
          {view === "history" && total > 0 ? (
            <IconButton label="Clear history" onClick={confirmClear}>
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          ) : null}
        </div>
      </div>

      {selectedIds.length > 0 ? (
        <div className="mx-4 mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-accent/25 bg-accent/[0.07] px-3 py-2 animate-fade-in">
          <CheckCheck className="h-3.5 w-3.5 text-accent" />
          <span className="text-[12px] font-medium text-ink">{selectedIds.length} selected</span>
          <button
            type="button"
            onClick={() => {
              void Promise.all(selectedIds.map((id) => api.togglePin(id, true)))
                .then(() => {
                  clearSelection();
                  return useStore.getState().refresh({ keepSelection: true });
                })
                .catch(() => undefined);
            }}
            className="ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <Pin className="h-3 w-3" /> Pin
          </button>
          <button
            type="button"
            onClick={confirmDeleteSelection}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-danger/90 transition-colors hover:bg-danger/10"
          >
            <Trash2 className="h-3 w-3" /> Delete
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        onScroll={onScroll}
        role="listbox"
        aria-label="Clipboard items"
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-6"
      >
        {loading && items.length === 0 ? (
          <div className="space-y-1">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 rounded-xl px-3 py-3"
                aria-hidden
              >
                <div className="h-10 w-10 animate-pulse rounded-xl bg-surface-2" />
                <div className="flex-1 space-y-2">
                  <div className="h-2.5 w-2/3 animate-pulse rounded bg-surface-2" />
                  <div className="h-2 w-1/3 animate-pulse rounded bg-surface-2/70" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          searching ? (
            <EmptyState
              icon={<SearchX className="h-6 w-6" />}
              title={`No results for “${query.search}”`}
              description="Try a different word, or clear the filters to see your whole history."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setKind("all");
                  }}
                  className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  Clear search
                </button>
              }
            />
          ) : view === "pinned" ? (
            <EmptyState
              icon={<Pin className="h-6 w-6" />}
              title="No pinned items"
              description="Pin the things you paste all the time and they will stay at the top of your history."
            />
          ) : view === "favorites" ? (
            <EmptyState
              icon={<Star className="h-6 w-6" />}
              title="No favorites yet"
              description="Star an item to keep it close. Favorites are never removed by clean-up rules."
            />
          ) : filtering ? (
            <EmptyState
              icon={<SearchX className="h-6 w-6" />}
              title="Nothing matches these filters"
              description="Try another content type or a wider date range."
            />
          ) : (
            <EmptyState
              icon={<Folder className="h-6 w-6" />}
              title="Your clipboard is empty"
              description="Copy text, code, an image or a file anywhere in Windows — CLIPFIND will catch it here."
            />
          )
        ) : (
          items.map((item) => (
            <Row
              key={item.id}
              item={item}
              active={item.id === selectedId}
              checked={selected.has(item.id)}
              density={density}
              query={query.search}
            />
          ))
        )}

        {loadingMore ? (
          <div className="flex items-center justify-center py-4">
            <Spinner />
          </div>
        ) : null}
        {!hasMore && items.length > 30 ? (
          <p className="pt-3 text-center text-[11px] text-muted/60">End of history</p>
        ) : null}
      </div>
    </section>
  );
}
