import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  Check,
  CheckCheck,
  Copy,
  FolderDuo,
  Pin,
  PinDuo,
  SearchDuo,
  Star,
  StarDuo,
  Trash2,
  X,
} from "./icons";
import { useStore } from "../store/appStore";
import {
  formatBytes,
  formatNumber,
  highlightSegments,
  kindLabel,
  languageLabel,
  timeAgo,
} from "../lib/format";
import { tr, useTr } from "../lib/i18n";
import type { ClipItem } from "../lib/types";
import { Button, EmptyState, IconButton, Spinner } from "./ui";
import { useConfirm } from "../lib/confirm";
import { useSelectionStore } from "../lib/selection";
import KindTile from "./KindTile";

type Density = "comfortable" | "compact";

const TITLES: Record<string, string> = {
  history: "Clipboard History",
  pinned: "Pinned",
  favorites: "Favorites",
  media: "Media Library",
};

function Preview({ item, query }: { item: ClipItem; query: string }) {
  if (item.kind === "files") {
    const names = item.files.slice(0, 3).map((file) => file.name);
    const extra = item.files.length - names.length;
    return (
      <p className="truncate text-[13px] text-ink" dir="auto">
        {names.join(", ")}
        {extra > 0 ? ` +${formatNumber(extra)}` : ""}
      </p>
    );
  }

  if (item.kind === "image") {
    return (
      <p className="truncate text-[13px] text-ink">
        {formatNumber(item.width ?? 0)} × {formatNumber(item.height ?? 0)} {tr("Image")}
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
  index,
  active,
  checked,
  density,
  query,
}: {
  item: ClipItem;
  index: number;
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
      id={`clip-option-${item.id}`}
      aria-selected={active}
      tabIndex={-1}
      data-clip-id={item.id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => void select(item.id)}
      onDoubleClick={() => void copyItem(item.id)}
      style={{ animationDelay: `${Math.min(index, 14) * 18}ms` }}
      className={clsx(
        "group animate-rise relative flex w-full cursor-default items-center gap-2.5 rounded-lg border px-2.5 text-start transition-[background-color,border-color,box-shadow] duration-150",
        density === "compact" ? "py-1.5" : "py-2",
        active
          ? "border-accent/20 bg-gradient-to-b from-accent/[0.06] to-surface-2/80 text-ink shadow-[inset_0_1px_0_rgb(var(--sheen)/0.06),0_10px_24px_-24px_rgb(var(--c-accent)/0.55)]"
          : "border-transparent hover:border-line/40 hover:bg-surface-2/50",
        checked && "border-accent/25 bg-accent/[0.04]",
      )}
    >
      <span
        aria-hidden
        className={clsx(
          "absolute start-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent transition-opacity duration-200",
          active ? "opacity-100 shadow-[0_0_8px_rgb(var(--c-accent)/0.55)]" : "opacity-0",
        )}
      />

      <button
        type="button"
        aria-label={tr(checked ? "Remove from selection" : "Add to selection")}
        tabIndex={active ? 0 : -1}
        onClick={(event) => {
          event.stopPropagation();
          toggleSelection(item.id);
        }}
        className={clsx(
          "relative grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[4px] border transition-all duration-150",
          "after:absolute after:-inset-[5px] after:rounded-md after:content-['']",
          checked
            ? "border-accent bg-accent text-accent-ink opacity-100"
            : clsx(
                "border-line bg-surface-2 text-transparent",
                hovered || active ? "opacity-100" : "opacity-0",
                "focus-visible:opacity-100",
              ),
        )}
      >
        <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
      </button>

      <KindTile
        kind={item.kind}
        thumb={item.thumbUrl}
        active={active}
        size={density === "compact" ? "xs" : "sm"}
      />

      <div className="min-w-0 flex-1">
        <Preview item={item} query={query} />
        <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] tracking-[0.005em] text-muted/75">
          <span>{kindLabel(item.kind)}</span>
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
              <span>{tr("{n} items", { n: formatNumber(item.files.length) })}</span>
            </>
          ) : null}
        </div>
      </div>

      <div
        className={clsx(
          "flex shrink-0 items-center gap-0.5 transition-opacity duration-150 focus-within:opacity-100",
          item.pinned || item.favorite || hovered || active ? "opacity-100" : "opacity-0",
        )}
      >
        <button
          type="button"
          aria-label={tr(item.pinned ? "Unpin item" : "Pin item")}
          tabIndex={active ? 0 : -1}
          onClick={(event) => {
            event.stopPropagation();
            void togglePin(item.id);
          }}
          className={clsx(
            "grid h-6 w-6 place-items-center rounded-md transition-colors hover:bg-surface-3",
            item.pinned ? "text-accent" : "text-muted/75 hover:text-ink",
          )}
        >
          <Pin className="h-3.5 w-3.5" strokeWidth={1.8} filled={item.pinned} />
        </button>
        <button
          type="button"
          aria-label={tr(item.favorite ? "Remove from favorites" : "Add to favorites")}
          tabIndex={active ? 0 : -1}
          onClick={(event) => {
            event.stopPropagation();
            void toggleFavorite(item.id);
          }}
          className={clsx(
            "grid h-6 w-6 place-items-center rounded-md transition-colors hover:bg-surface-3",
            item.favorite ? "text-amber-400" : "text-muted/75 hover:text-ink",
          )}
        >
          <Star className="h-3.5 w-3.5" strokeWidth={1.8} filled={item.favorite} />
        </button>
      </div>
    </div>
  );
}

/** Selection hook shared by every row and the window-wide Space shortcut. */
function useSelectionToggle() {
  return useSelectionStore((state) => state.toggle);
}

export default function HistoryList() {
  useTr();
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
  const setDateRange = useStore((state) => state.setDateRange);
  const clearHistory = useStore((state) => state.clearHistory);
  const deleteItems = useStore((state) => state.deleteItems);
  const mergeItems = useStore((state) => state.mergeItems);
  const pinItems = useStore((state) => state.pinItems);
  const ask = useConfirm((state) => state.ask);

  const selected = useSelectionStore((state) => state.selected);
  const clearSelection = useSelectionStore((state) => state.clear);

  const [density, setDensity] = useState<Density>("comfortable");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Any change of query or screen invalidates the checkbox selection: it would
  // otherwise stay alive on rows the user can no longer see (and "Delete"
  // would remove invisible items).
  useEffect(() => {
    clearSelection();
  }, [view, query.search, query.kind, query.dateRange, query.sort, clearSelection]);

  const onScroll = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    if (node.scrollTop + node.clientHeight > node.scrollHeight - 420) {
      if (hasMore) void loadMore();
    }
  }, [hasMore, loadMore]);

  const selectedIds = Array.from(selected);
  // The backend silently skips images, so only non-image rows can be merged.
  const mergeableCount = items.filter(
    (item) => selected.has(item.id) && item.kind !== "image",
  ).length;

  const confirmDeleteSelection = () =>
    ask({
      title: tr("Delete {n} items?", { n: formatNumber(selectedIds.length) }),
      description: tr("This removes the entries from your history. It cannot be undone."),
      confirmLabel: tr("Delete"),
      destructive: true,
      onConfirm: async () => {
        await deleteItems(selectedIds);
        clearSelection();
      },
    });

  const confirmClear = () =>
    ask({
      title: tr("Clear clipboard history?"),
      description: tr(
        "Every unpinned entry will be deleted, including stored images. Pinned items stay.",
      ),
      confirmLabel: tr("Clear history"),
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
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2 pt-2.5">
        <h1 className="text-[13.5px] font-semibold tracking-[-0.014em] text-ink">
          {tr(TITLES[view] ?? "Clipboard History")}
        </h1>
        <span className="rounded-full border border-line/50 bg-surface-2/40 px-1.5 py-0.5 text-[10.5px] tabular-nums text-muted/80">
          {total === 1 ? tr("1 item") : tr("{n} items", { n: formatNumber(total) })}
        </span>

        <div className="ms-auto flex items-center gap-0.5">
          <IconButton
            label={tr(density === "comfortable" ? "Compact rows" : "Comfortable rows")}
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
            <IconButton label={tr("Clear history")} onClick={confirmClear}>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} />
            </IconButton>
          ) : null}
        </div>
      </div>

      {selectedIds.length > 0 ? (
        <div className="animate-fade mx-3 mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-accent/20 bg-gradient-to-b from-accent/[0.075] to-accent/[0.03] px-2.5 py-1.5 shadow-[inset_0_1px_0_rgb(var(--sheen)/0.05),0_10px_24px_-24px_rgb(var(--c-accent)/0.55)]">
          <CheckCheck className="h-3.5 w-3.5 text-accent" strokeWidth={1.9} />
          <span className="text-[12px] font-medium text-ink">
            {tr("{n} selected", { n: formatNumber(selectedIds.length) })}
          </span>
          {mergeableCount >= 2 ? (
            <button
              type="button"
              onClick={() => {
                void mergeItems(selectedIds);
                clearSelection();
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <Copy className="h-3 w-3" strokeWidth={1.9} /> {tr("Merge")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              void pinItems(selectedIds).then((pinned) => {
                if (pinned) clearSelection();
              });
            }}
            className="ms-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <Pin className="h-3 w-3" strokeWidth={1.9} /> {tr("Pin")}
          </button>
          <button
            type="button"
            onClick={confirmDeleteSelection}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-danger/90 transition-colors hover:bg-danger/10"
          >
            <Trash2 className="h-3 w-3" strokeWidth={1.9} /> {tr("Delete")}
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="ms-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-3 w-3" strokeWidth={2} /> {tr("Clear")}
          </button>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        onScroll={onScroll}
        role="listbox"
        aria-label={tr("Clipboard items")}
        aria-orientation="vertical"
        aria-activedescendant={selectedId !== null ? `clip-option-${selectedId}` : undefined}
        tabIndex={0}
        className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3 focus-visible:outline-offset-[-2px]"
      >
        {loading && items.length === 0 ? (
          <div className="space-y-0.5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2.5"
                aria-hidden
              >
                <div className="skeleton h-[34px] w-[34px] rounded-[9px]" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-2.5 w-2/3 rounded" />
                  <div className="skeleton h-2 w-1/3 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          searching ? (
            <EmptyState
              icon={<SearchDuo className="h-5 w-5" strokeWidth={1.6} />}
              title={tr("No results for “{q}”", { q: query.search })}
              description={tr(
                "Try a different word, or clear the filters to see your whole history.",
              )}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setKind("all");
                    setDateRange("all");
                  }}
                >
                  {tr("Clear search")}
                </Button>
              }
            />
          ) : view === "pinned" ? (
            <EmptyState
              icon={<PinDuo className="h-5 w-5" strokeWidth={1.6} />}
              title={tr("No pinned items")}
              description={tr(
                "Pin the things you paste all the time and they will stay at the top of your history.",
              )}
            />
          ) : view === "favorites" ? (
            <EmptyState
              icon={<StarDuo className="h-5 w-5" strokeWidth={1.6} />}
              title={tr("No favorites yet")}
              description={tr(
                "Star an item to keep it close. Favorites are never removed by clean-up rules.",
              )}
            />
          ) : filtering ? (
            <EmptyState
              icon={<SearchDuo className="h-5 w-5" strokeWidth={1.6} />}
              title={tr("Nothing matches these filters")}
              description={tr("Try another content type or a wider date range.")}
            />
          ) : (
            <EmptyState
              icon={<FolderDuo className="h-5 w-5" strokeWidth={1.6} />}
              title={tr("Your clipboard is empty")}
              description={tr(
                "Copy text, code, an image or a file anywhere in Windows — CLIPFIND will catch it here.",
              )}
            />
          )
        ) : (
          items.map((item, index) => (
            <Row
              key={item.id}
              index={index}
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
          <p className="pt-3 text-center text-[11px] text-muted/75">{tr("End of history")}</p>
        ) : null}
      </div>

      {items.length > 0 ? (
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line/40 px-3 py-1.5 text-[10px] text-muted/75">
          <span className="kbd">↑</span>
          <span className="kbd">↓</span>
          <span className="me-1.5">{tr("navigate")}</span>
          <span className="kbd">⏎</span>
          <span className="me-1.5">{tr("Copy")}</span>
          <span className="kbd">P</span>
          <span>{tr("Pin")}</span>
          <span className="kbd ms-1.5">F</span>
          <span>{tr("Favorite")}</span>
          <span className="ms-auto tabular-nums">
            {tr("{n} shown", { n: formatNumber(items.length) })}
          </span>
        </div>
      ) : null}
    </section>
  );
}
