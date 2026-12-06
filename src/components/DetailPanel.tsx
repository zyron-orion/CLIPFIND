import { useEffect, useState } from "react";
import clsx from "clsx";
import {
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  Image as ImageIcon,
  Link2,
  MousePointerClick,
  Pin,
  Star,
  Trash2,
  X,
  AlignLeft,
} from "lucide-react";
import { useStore } from "../store/appStore";
import { useConfirm } from "../lib/confirm";
import { api } from "../lib/api";
import { formatBytes, formatNumber, fullDate, languageLabel, timeAgo } from "../lib/format";
import { Button, IconButton } from "./ui";
import CodeBlock from "./CodeBlock";

const TITLES: Record<string, string> = {
  text: "Text",
  code: "Code Snippet",
  link: "Link",
  image: "Image",
  files: "File",
};

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="text-[11.5px] text-muted">{label}</dt>
      <dd className="truncate text-right text-[12px] font-medium text-ink">{value}</dd>
    </div>
  );
}

export default function DetailPanel() {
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
      <aside className="hidden w-[348px] shrink-0 flex-col border-l border-line/70 bg-surface/30 min-[1000px]:flex">
        <div className="m-auto flex max-w-[220px] flex-col items-center gap-2 text-center">
          <MousePointerClick className="h-6 w-6 text-muted/60" />
          <p className="text-[12.5px] font-medium text-muted">Nothing selected</p>
          <p className="text-[11.5px] leading-relaxed text-muted/70">
            Pick an item to preview its content and details.
          </p>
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
      title: "Delete this item?",
      description: "It will be removed from your clipboard history.",
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => void deleteItems([detail.id]),
    });

  const kindIcon =
    detail.kind === "code" ? (
      <Code2 className="h-4 w-4" />
    ) : detail.kind === "link" ? (
      <Link2 className="h-4 w-4" />
    ) : detail.kind === "image" ? (
      <ImageIcon className="h-4 w-4" />
    ) : detail.kind === "files" ? (
      <FileText className="h-4 w-4" />
    ) : (
      <AlignLeft className="h-4 w-4" />
    );

  const sizeLabel =
    detail.kind === "text" || detail.kind === "code" || detail.kind === "link"
      ? `${formatBytes(detail.byteSize)} · ${formatNumber(detail.charCount ?? 0)} chars`
      : formatBytes(detail.byteSize);

  return (
    <aside className="hidden w-[348px] shrink-0 flex-col border-l border-line/70 bg-surface/30 min-[1000px]:flex">
      <div className="flex items-center gap-2 border-b border-line/60 px-4 py-3">
        <span className="grid h-7 w-7 place-items-center rounded-lg border border-line/70 bg-surface-2 text-accent">
          {kindIcon}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-semibold text-ink">{TITLES[detail.kind]}</p>
          <p className="truncate text-[10.5px] text-muted">{fullDate(detail.createdAt)}</p>
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton label="Delete item" onClick={confirmDelete}>
            <Trash2 className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton label="Clear selection" onClick={() => void select(null)}>
            <X className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {detail.kind === "image" && detail.imageUrl ? (
          <div className="overflow-hidden rounded-xl border border-line/70 bg-surface-2/60">
            <img
              src={detail.imageUrl}
              alt="Clipboard image"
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
                  className="flex items-center gap-2 rounded-lg border border-line/60 bg-surface-2/50 px-2.5 py-2"
                >
                  {file.isDir ? (
                    <Folder className="h-3.5 w-3.5 shrink-0 text-accent/80" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-muted" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] text-ink" dir="auto">
                      {file.name}
                    </p>
                    <p className="truncate text-[10.5px] text-muted/80" dir="auto">
                      {file.exists || file.archived ? formatBytes(file.size) : "missing"}
                      {file.archived ? " · archived copy" : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    title="Show in Explorer"
                    aria-label={`Show ${file.name} in Explorer`}
                    disabled={!file.exists && !file.archived}
                    onClick={() => void api.revealPath(target)}
                    className="grid h-6 w-6 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink disabled:opacity-30"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </li>
              );
            })}
            {detail.files.length > 8 ? (
              <li className="px-1 text-[11px] text-muted">+{detail.files.length - 8} more</li>
            ) : null}
          </ul>
        ) : detail.kind === "code" ? (
          <CodeBlock code={detail.content ?? detail.preview} language={detail.language} />
        ) : (
          <div className="rounded-xl border border-line/70 bg-[rgb(var(--c-bg))] p-3">
            <p
              className="max-h-[300px] overflow-auto whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-ink/90"
              dir="auto"
            >
              {detail.content ?? detail.preview}
            </p>
          </div>
        )}

        {detail.truncated ? (
          <p className="rounded-lg border border-amber-400/25 bg-amber-400/[0.07] px-2.5 py-2 text-[11px] leading-relaxed text-amber-300/90">
            This entry was very large and has been truncated to keep CLIPFIND fast.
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
            <ExternalLink className="h-3.5 w-3.5" /> Open link
          </Button>
        ) : null}

        <dl className="divide-y divide-line/50 rounded-xl border border-line/70 bg-surface-2/40 px-3 py-1">
          <MetaRow label="Type" value={TITLES[detail.kind]} />
          <MetaRow label="Copied" value={timeAgo(detail.createdAt)} />
          <MetaRow label="Usage count" value={`${detail.copyCount} ${detail.copyCount === 1 ? "time" : "times"}`} />
          <MetaRow label="Size" value={sizeLabel} />
          {detail.width && detail.height ? (
            <MetaRow label="Dimensions" value={`${detail.width} × ${detail.height}`} />
          ) : null}
        </dl>
      </div>

      <div className="space-y-2 border-t border-line/60 p-3">
        <Button variant="primary" className="w-full" onClick={() => void handleCopy()}>
          <Copy className="h-4 w-4" />
          {copied ? "Copied!" : "Copy"}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void togglePin(detail.id)}
            className={clsx("w-full", detail.pinned && "border-accent/40 text-accent")}
          >
            <Pin className="h-3.5 w-3.5" fill={detail.pinned ? "currentColor" : "none"} />
            {detail.pinned ? "Pinned" : "Pin"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void toggleFavorite(detail.id)}
            className={clsx("w-full", detail.favorite && "border-accent/40 text-accent")}
          >
            <Star className="h-3.5 w-3.5" fill={detail.favorite ? "currentColor" : "none"} />
            {detail.favorite ? "Favorited" : "Favorite"}
          </Button>
        </div>

        {detail.kind === "code" ? (
          <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted">
            <Code2 className="h-3.5 w-3.5" />
            Language <span className="text-ink/80">{languageLabel(detail.language)}</span>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
