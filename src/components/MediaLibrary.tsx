/**
 * Media Library — every image CLIPFIND has captured, browsed as a thumbnail
 * grid with a full-size preview overlay, sort, and paged loading.
 */
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import clsx from "clsx";
import {
  ArrowUpDown,
  Copy,
  FolderOpen,
  ImageDuo,
  ImageOff,
  Pin,
  RefreshCw,
  Trash2,
  TriangleAlert,
  X,
} from "./icons";
import { api, errorMessage } from "../lib/api";
import { formatBytes, formatNumber, fullDate, timeAgo } from "../lib/format";
import { tr, useTr } from "../lib/i18n";
import type { ClipItem, ListQuery, SortOrder } from "../lib/types";
import { useStore } from "../store/appStore";
import { Button, Card, EmptyState, IconButton, Modal, selectClass } from "./ui";

const PAGE_SIZE = 60;
const SKELETON_COUNT = 8;
const MEDIA_URL_PREFIX = "http://clipmedia.localhost/media/";

const SORT_OPTIONS: ReadonlyArray<{ value: SortOrder; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "largest", label: "Largest" },
];

function isSortOrder(value: string): value is SortOrder {
  return SORT_OPTIONS.some((option) => option.value === value);
}

function mediaQuery(sort: SortOrder, offset: number): ListQuery {
  return {
    search: null,
    kinds: ["image"],
    dateRange: "all",
    pinnedOnly: false,
    favoritesOnly: false,
    sort,
    limit: PAGE_SIZE,
    offset,
  };
}

function dimensionLabel(item: ClipItem): string {
  if (item.width && item.height) {
    return `${formatNumber(item.width)} × ${formatNumber(item.height)}`;
  }
  return tr("Unknown size");
}

function imageAlt(item: ClipItem): string {
  if (item.width && item.height) return `Clipboard image, ${item.width} by ${item.height} pixels`;
  return "Clipboard image";
}

/** `http://clipmedia.localhost/media/<name>` → `<name>`; null when the URL is not one of ours. */
function mediaFileName(imageUrl: string | null): string | null {
  if (!imageUrl || !imageUrl.startsWith(MEDIA_URL_PREFIX)) return null;
  const encoded = imageUrl.slice(MEDIA_URL_PREFIX.length);
  if (!encoded) return null;
  try {
    const name = decodeURIComponent(encoded);
    if (!name || name.includes("/") || name.includes("\\") || name.includes("..")) return null;
    return name;
  } catch {
    return null;
  }
}

function imageCountLabel(total: number, loading: boolean): string {
  if (total === 1) return tr("1 image");
  if (total > 1) return tr("{n} images", { n: formatNumber(total) });
  return loading ? tr("Loading images…") : tr("0 images");
}

/** Images live in `<data dir>\media\<file>`; the Rust side joins the same way. */
function mediaFilePath(dataDir: string, fileName: string): string {
  const base = dataDir.replace(/[\\/]+$/, "");
  return `${base}\\media\\${fileName}`;
}

function MediaCard({ item, onOpen }: { item: ClipItem; onOpen: () => void }) {
  const source = item.thumbUrl ?? item.imageUrl;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${tr("Open {label}", { label: dimensionLabel(item) })} — ${formatBytes(
        item.byteSize,
      )}${item.pinned ? ` · ${tr("Pinned")}` : ""}`}
      className="group lift overflow-hidden rounded-lg border border-line/60 bg-surface-2/60 text-start shadow-[0_1px_2px_rgb(var(--shadow-color)/0.05)] hover:border-line hover:bg-surface-2/80"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-3">
        {source ? (
          <img
            src={source}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-muted/70">
            <ImageOff className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 border-t border-line/40 px-2.5 py-2">
        <span className="truncate text-[12px] font-medium tracking-[-0.01em] text-ink">
          {dimensionLabel(item)}
        </span>
        <span className="ms-auto shrink-0 text-[11px] tabular-nums text-muted/85">
          {formatBytes(item.byteSize)}
        </span>
        {item.pinned ? (
          <Pin className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
        ) : null}
      </div>
    </button>
  );
}

function SkeletonGrid() {
  return (
    <div
      className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3"
      aria-hidden="true"
    >
      {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
        <div
          key={index}
          className="skeleton overflow-hidden rounded-xl border border-line/60"
        >
          <div className="aspect-[4/3] w-full bg-surface-3/70" />
          <div className="flex items-center justify-between gap-2 px-2.5 py-2.5">
            <span className="block h-2.5 w-14 rounded-full bg-surface-3" />
            <span className="block h-2.5 w-9 rounded-full bg-surface-3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-danger/20 text-danger">
        <TriangleAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink">{tr("Images could not be loaded")}</p>
        <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-muted">{message}</p>
      </div>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        {tr("Try again")}
      </Button>
    </div>
  );
}

function PreviewOverlay({
  item,
  canReveal,
  blocked,
  copying,
  onClose,
  onCopy,
  onReveal,
  onDelete,
}: {
  item: ClipItem;
  canReveal: boolean;
  blocked: boolean;
  copying: boolean;
  onClose: () => void;
  onCopy: () => void;
  onReveal: () => void;
  onDelete: () => void;
}) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const source = item.imageUrl ?? item.thumbUrl;

  useEffect(() => {
    overlayRef.current?.focus();
  }, []);

  useEffect(() => {
    if (blocked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [blocked, onClose]);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={tr("Open {label}", { label: dimensionLabel(item) })}
      tabIndex={-1}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 grid animate-fade-in place-items-center bg-black/70 p-5 outline-none backdrop-blur-[3px] focus-visible:outline-none"
    >
      <div className="flex max-h-[calc(100vh_-_2.5rem)] w-full max-w-[880px] animate-scale-in flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <header className="flex items-start justify-between gap-4 border-b border-line/80 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-ink">{dimensionLabel(item)}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
              <span className="tabular-nums">{formatBytes(item.byteSize)}</span>
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-line" />
              <span title={fullDate(item.createdAt)}>{timeAgo(item.createdAt)}</span>
              {item.copyCount > 0 ? (
                <>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-line" />
                  <span>
                    {item.copyCount === 1
                      ? tr("1 time")
                      : tr("{n} times", { n: formatNumber(item.copyCount) })}
                  </span>
                </>
              ) : null}
              {item.pinned ? (
                <>
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-line" />
                  <span className="inline-flex items-center gap-1 text-accent">
                    <Pin className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                    {tr("Pinned")}
                  </span>
                </>
              ) : null}
            </div>
          </div>
          <IconButton label={tr("Close")} onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.75} />
          </IconButton>
        </header>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black/45 p-3">
          {source && !imageFailed ? (
            <img
              src={source}
              alt={imageAlt(item)}
              draggable={false}
              onError={() => setImageFailed(true)}
              className="max-h-[60vh] max-w-full rounded-lg object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 py-16 text-muted">
              <ImageOff className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
              <p className="text-[12.5px]">{tr("This image could not be displayed.")}</p>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line/80 px-4 py-3">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" onClick={onCopy} loading={copying}>
              <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {tr("Copy image")}
            </Button>
            {canReveal ? (
              <Button size="sm" variant="secondary" onClick={onReveal}>
                <FolderOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                {tr("Show in folder")}
              </Button>
            ) : null}
          </div>
          <Button size="sm" variant="danger" onClick={onDelete}>
            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {tr("Delete")}
          </Button>
        </footer>
      </div>
    </div>
  );
}

export default function MediaLibrary(): JSX.Element {
  useTr();
  const pushToast = useStore((state) => state.pushToast);
  const copyItem = useStore((state) => state.copyItem);
  const refreshStats = useStore((state) => state.refreshStats);

  const [sort, setSort] = useState<SortOrder>("newest");
  const [images, setImages] = useState<ClipItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ClipItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const requestToken = useRef(0);

  useEffect(() => {
    let active = true;
    const token = ++requestToken.current;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const page = await api.listItems(mediaQuery(sort, 0));
        if (!active || token !== requestToken.current) return;
        setImages(page.items);
        setTotal(page.total);
      } catch (cause) {
        if (!active || token !== requestToken.current) return;
        const message = errorMessage(cause);
        setError(message);
        pushToast({ kind: "error", title: tr("Images could not be loaded"), detail: message });
      } finally {
        if (active && token === requestToken.current) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [sort, reloadKey, pushToast]);

  const handleSortChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value;
    if (isSortOrder(next)) setSort(next);
  };

  const handleRefresh = () => {
    setReloadKey((key) => key + 1);
    void refreshStats();
  };

  const handleLoadMore = async () => {
    if (loading || loadingMore || images.length >= total) return;
    const token = requestToken.current;
    setLoadingMore(true);
    try {
      const page = await api.listItems(mediaQuery(sort, images.length));
      if (token !== requestToken.current) return;
      setImages((previous) => {
        const known = new Set(previous.map((entry) => entry.id));
        return [...previous, ...page.items.filter((entry) => !known.has(entry.id))];
      });
      setTotal(page.total);
    } catch (cause) {
      pushToast({
        kind: "error",
        title: tr("Could not load more images"),
        detail: errorMessage(cause),
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCopy = async (item: ClipItem) => {
    setCopying(true);
    try {
      await copyItem(item.id);
    } catch (cause) {
      pushToast({ kind: "error", title: tr("Could not copy image"), detail: errorMessage(cause) });
    } finally {
      setCopying(false);
    }
  };

  const handleReveal = async (item: ClipItem) => {
    const fileName = mediaFileName(item.imageUrl);
    if (!fileName) {
      pushToast({ kind: "error", title: tr("The image file could not be located") });
      return;
    }
    try {
      const info = await api.appInfo();
      await api.revealPath(mediaFilePath(info.dataDir, fileName));
    } catch (cause) {
      pushToast({
        kind: "error",
        title: tr("Could not open the media folder"),
        detail: errorMessage(cause),
      });
    }
  };

  const handleDelete = async () => {
    const target = pendingDelete;
    if (!target) return;
    setDeleting(true);
    try {
      const report = await api.deleteItems([target.id]);
      setImages((previous) => previous.filter((entry) => entry.id !== target.id));
      setTotal((previous) => Math.max(0, previous - report.removed));
      setPreviewId((current) => (current === target.id ? null : current));
      setPendingDelete(null);
      pushToast({
        kind: "success",
        title: tr(report.removed === 1 ? "Image deleted" : "Image removed"),
      });
      void refreshStats();
    } catch (cause) {
      pushToast({
        kind: "error",
        title: tr("Could not delete the image"),
        detail: errorMessage(cause),
      });
    } finally {
      setDeleting(false);
    }
  };

  const preview =
    previewId === null ? null : (images.find((entry) => entry.id === previewId) ?? null);
  const previewFile = preview ? mediaFileName(preview.imageUrl) : null;
  const hasMore = images.length < total;
  const countLabel = imageCountLabel(total, loading);

  return (
    <div className="p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[18px] font-semibold tracking-[-0.03em] text-ink">
            {tr("Media Library")}
          </h1>
          <p className="mt-1 text-[12px] text-muted/75" aria-live="polite">
            {countLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-muted">
            <ArrowUpDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <select
              aria-label={tr("Sort images")}
              className={selectClass}
              value={sort}
              onChange={handleSortChange}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {tr(option.label)}
                </option>
              ))}
            </select>
          </div>
          <IconButton label={tr("Refresh images")} onClick={handleRefresh} disabled={loading}>
            <RefreshCw
              className={clsx("h-4 w-4", loading && "animate-spin")}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </IconButton>
        </div>
      </header>

      <section className="mt-4 flex flex-col gap-3" aria-busy={loading}>
        {error ? <ErrorCard message={error} onRetry={handleRefresh} /> : null}

        {loading ? <SkeletonGrid /> : null}

        {!loading && !error && images.length === 0 ? (
          <Card className="border-dashed">
            <EmptyState
              icon={<ImageDuo className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
              title={tr("No images yet")}
              description={tr("Copy an image and CLIPFIND will keep it here, ready to paste again.")}
            />
          </Card>
        ) : null}

        {!loading && images.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
            {images.map((item) => (
              <MediaCard key={item.id} item={item} onOpen={() => setPreviewId(item.id)} />
            ))}
          </div>
        ) : null}

        {!loading && images.length > 0 && hasMore ? (
          <div className="mt-2 flex flex-col items-center gap-2">
            <Button
              variant="secondary"
              className="h-9"
              onClick={() => {
                void handleLoadMore();
              }}
              loading={loadingMore}
            >
              {tr("Load more")}
            </Button>
            <p className="text-[11.5px] tabular-nums text-muted">
              {tr("{a} of {b} shown", {
                a: formatNumber(images.length),
                b: formatNumber(total),
              })}
            </p>
          </div>
        ) : null}
      </section>

      {preview ? (
        <PreviewOverlay
          key={preview.id}
          item={preview}
          canReveal={previewFile !== null}
          blocked={pendingDelete !== null}
          copying={copying}
          onClose={() => setPreviewId(null)}
          onCopy={() => {
            void handleCopy(preview);
          }}
          onReveal={() => {
            void handleReveal(preview);
          }}
          onDelete={() => setPendingDelete(preview)}
        />
      ) : null}

      <Modal
        open={pendingDelete !== null}
        title={tr("Delete this image?")}
        description={tr(
          "The image is removed from the library and its file is deleted from disk. This cannot be undone.",
        )}
        confirmLabel={tr("Delete")}
        destructive
        busy={deleting}
        onConfirm={() => {
          void handleDelete();
        }}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
      >
        {pendingDelete ? (
          <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-surface-2 p-2">
            {pendingDelete.thumbUrl ? (
              <img
                src={pendingDelete.thumbUrl}
                alt=""
                className="h-14 w-14 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-surface-3 text-muted">
                <ImageOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">
                {dimensionLabel(pendingDelete)} · {tr("Image")}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {formatBytes(pendingDelete.byteSize)} · {timeAgo(pendingDelete.createdAt)}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
