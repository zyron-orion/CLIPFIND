import { useEffect, useState } from "react";
import clsx from "clsx";
import {
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  MousePointerClick,
  Pin,
  Star,
  Trash2,
  X,
} from "./icons";
import { useStore } from "../store/appStore";
import { useConfirm } from "../lib/confirm";
import { api } from "../lib/api";
import { formatBytes, formatNumber, fullDate, languageLabel, timeAgo } from "../lib/format";
import { tr, useTr } from "../lib/i18n";
import { Button, IconButton } from "./ui";
import CodeBlock from "./CodeBlock";
import KindTile from "./KindTile";

const TITLES: Record<string, string> = {
  text: "Text",
  code: "Code Snippet",
  link: "Link",
  image: "Image",
  files: "File",
};

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-2.5 py-[7px]">
      <dt className="shrink-0 text-[11px] text-muted/75">{label}</dt>
      <dd className="truncate text-end text-[11.5px] font-medium tabular-nums text-ink/90">{value}</dd>
    </div>
  );
}

export default function DetailPanel() {
  useTr();
  const detail = useStore((state) => state.detail);
  const copyItem = useStore((state) => state.copyItem);
  const togglePin = useStore((state) => state.togglePin);
  const toggleFavorite = useStore((state) => state.toggleFavorite);
  const deleteItems = useStore((state) => state.deleteItems);
  const select = useStore((state) => state.select);
  const ask = useConfirm((state) => state.ask);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [detail?.id]);

  if (!detail) {
    return (
      <aside className="relative hidden w-[320px] shrink-0 flex-col border-s border-line/50 bg-surface-2/[0.14] min-[960px]:flex">
        <div className="m-auto flex max-w-[210px] flex-col items-center gap-3 text-center">
          <div className="grid h-10 w-10 place-items-center rounded-[13px] border border-line/50 bg-surface-2/40 text-muted/40">
            <MousePointerClick className="h-4 w-4" strokeWidth={1.6} aria-hidden />
          </div>
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-muted/80">{tr("Nothing selected")}</p>
            <p className="text-[11px] leading-relaxed text-muted/75">
              {tr("Pick an item to preview its content.")}
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const handleCopy = async () => {
    await copyItem(detail.id);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const confirmDelete = () =>
    ask({
      title: tr("Delete this item?"),
      description: tr("It will be removed from your clipboard history."),
      confirmLabel: tr("Delete"),
      destructive: true,
      onConfirm: () => void deleteItems([detail.id]),
    });

  const title = tr(TITLES[detail.kind] ?? "Text");
  const sizeLabel =
    detail.kind === "text" || detail.kind === "code" || detail.kind === "link"
      ? `${formatBytes(detail.byteSize)} · ${tr("{n} chars", {
          n: formatNumber(detail.charCount ?? 0),
        })}`
      : formatBytes(detail.byteSize);

  return (
    <aside
      className="absolute inset-y-0 end-0 z-30 flex w-[300px] max-w-[86%] flex-col border-s border-line/70 bg-surface shadow-pop min-[960px]:relative min-[960px]:z-auto min-[960px]:w-[296px] min-[960px]:max-w-none min-[960px]:border-line/50 min-[960px]:bg-surface-2/[0.22] min-[960px]:shadow-none"
    >
      <div className="flex items-center gap-2.5 border-b border-line/40 bg-gradient-to-b from-surface-2/35 to-transparent px-3 py-3">
        <KindTile kind={detail.kind} size="sm" active />
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold tracking-[-0.012em] text-ink">{title}</p>
          <p className="truncate text-[10.5px] text-muted/75">{fullDate(detail.createdAt)}</p>
        </div>
        <div className="ms-auto flex items-center gap-0.5">
          <IconButton label={tr("Delete item")} onClick={confirmDelete}>
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} />
          </IconButton>
          <IconButton label={tr("Clear selection")} onClick={() => void select(null)}>
            <X className="h-3.5 w-3.5" strokeWidth={1.9} />
          </IconButton>
        </div>
      </div>

      <div key={detail.id} className="animate-panel min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {detail.kind === "image" && detail.imageUrl ? (
          <div className="image-stage overflow-hidden rounded-xl border border-line/60 shadow-card">
            <img
              src={detail.imageUrl}
              alt={tr("Image")}
              width={detail.width ?? undefined}
              height={detail.height ?? undefined}
              style={
                detail.width && detail.height
                  ? { aspectRatio: `${detail.width} / ${detail.height}` }
                  : undefined
              }
              className="max-h-[300px] w-full object-contain"
            />
          </div>
        ) : detail.kind === "files" ? (
          <ul className="space-y-1.5">
            {detail.files.slice(0, 8).map((file) => {
              const target = file.archived ?? file.path;
              return (
                <li
                  key={file.path}
                  className="lift flex items-center gap-2 rounded-lg border border-line/50 bg-surface-2/40 px-2.5 py-2 hover:bg-surface-2/70"
                >
                  {file.isDir ? (
                    <Folder className="h-3.5 w-3.5 shrink-0 text-accent/80" strokeWidth={1.8} />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.8} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] text-ink" dir="auto">
                      {file.name}
                    </p>
                    <p className="truncate text-[10.5px] text-muted/80" dir="auto">
                      {file.exists || file.archived ? formatBytes(file.size) : tr("missing")}
                      {file.archived ? ` · ${tr("archived copy")}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    title={tr("Show in Explorer")}
                    aria-label={`${tr("Show in Explorer")}: ${file.name}`}
                    disabled={!file.exists && !file.archived}
                    onClick={() => void api.revealPath(target)}
                    className="grid h-6 w-6 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink disabled:opacity-30"
                  >
                    <ExternalLink className="h-3 w-3" strokeWidth={1.9} />
                  </button>
                </li>
              );
            })}
            {detail.files.length > 8 ? (
              <li className="px-1 text-[11px] text-muted">
                {tr("+{n} more", { n: formatNumber(detail.files.length - 8) })}
              </li>
            ) : null}
          </ul>
        ) : detail.kind === "code" ? (
          <CodeBlock code={detail.content ?? detail.preview} language={detail.language} />
        ) : (
          <div className="premium-card rounded-xl border border-line/60 p-3">
            <p
              className="max-h-[300px] overflow-auto whitespace-pre-wrap break-words text-[12.5px] leading-[1.65] text-ink/90"
              dir="auto"
            >
              {detail.content ?? detail.preview}
            </p>
          </div>
        )}

        {detail.truncated ? (
          <p className="rounded-lg border border-warning/30 bg-warning/[0.07] px-2.5 py-2 text-[11px] leading-relaxed text-warning">
            {tr("This entry was very large and has been truncated to keep CLIPFIND fast.")}
          </p>
        ) : null}

        {detail.kind === "link" && detail.content ? (
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => {
              void import("@tauri-apps/plugin-opener")
                .then((module) => module.openUrl(detail.content as string))
                .catch(() => undefined);
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.9} /> {tr("Open link")}
          </Button>
        ) : null}

        <dl className="divide-y divide-line/35 overflow-hidden rounded-xl border border-line/50 bg-surface-2/25 shadow-[inset_0_1px_0_rgb(var(--sheen)/0.035)]">
          <MetaRow label={tr("Type")} value={title} />
          <MetaRow label={tr("Copied")} value={timeAgo(detail.createdAt)} />
          <MetaRow
            label={tr("Usage count")}
            value={
              detail.copyCount === 1
                ? tr("1 time")
                : tr("{n} times", { n: formatNumber(detail.copyCount) })
            }
          />
          <MetaRow label={tr("Size")} value={sizeLabel} />
          {detail.width && detail.height ? (
            <MetaRow
              label={tr("Dimensions")}
              value={`${formatNumber(detail.width)} × ${formatNumber(detail.height)}`}
            />
          ) : null}
        </dl>
      </div>

      <div className="space-y-1.5 border-t border-line/40 bg-surface/70 p-2.5">
        <Button variant="primary" className="w-full" onClick={() => void handleCopy()}>
          <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          {tr(copied ? "Copied!" : "Copy")}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void togglePin(detail.id)}
            className={clsx("w-full", detail.pinned && "border-accent/40 text-accent")}
          >
            <Pin
              className="h-3.5 w-3.5"
              strokeWidth={1.9}
              filled={detail.pinned}
            />
            {tr(detail.pinned ? "Pinned" : "Pin")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void toggleFavorite(detail.id)}
            className={clsx("w-full", detail.favorite && "border-accent/40 text-accent")}
          >
            <Star
              className="h-3.5 w-3.5"
              strokeWidth={1.9}
              filled={detail.favorite}
            />
            {tr(detail.favorite ? "Favorited" : "Favorite")}
          </Button>
        </div>

        {detail.kind === "code" ? (
          <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted">
            <Code2 className="h-3.5 w-3.5" strokeWidth={1.8} />
            {tr("Language")} <span className="text-ink/80">{languageLabel(detail.language)}</span>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
