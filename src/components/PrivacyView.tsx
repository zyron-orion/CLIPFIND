/** Privacy and storage screen: where the data lives, how big it is, how to remove it. */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  Archive,
  ArchiveDuo,
  Check,
  Copy,
  Database,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  LockKeyhole,
  Plus,
  RotateCcw,
  ShieldDuo,
  Trash2,
  UserX,
  WifiOff,
} from "./icons";
import { Button, Card, EmptyState, Modal, Spinner, selectClass } from "./ui";
import { api, errorMessage } from "../lib/api";
import { formatBytes, formatNumber, fullDate } from "../lib/format";
import { tr, useTr } from "../lib/i18n";
import { useStore } from "../store/appStore";
import type { BackupInfo } from "../lib/types";

const PRIVACY_POINTS: ReadonlyArray<{ title: string; text: string; icon: ReactNode }> = [
  {
    title: "100% offline",
    text: "The app makes no network requests, so nothing can be uploaded.",
    icon: <WifiOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    title: "No account",
    text: "There is no sign-in, no license server and no sync.",
    icon: <UserX className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    title: "No telemetry or analytics",
    text: "Usage is never measured, collected or sent anywhere.",
    icon: <LockKeyhole className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    title: "Local SQLite database",
    text: "Every clip is a row in clipfind.db inside your user data folder.",
    icon: <Database className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    title: "Local media folder",
    text: "Images are written as PNG files beside the database, never in the cloud.",
    icon: <ImageIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
  },
];

const PURGE_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "1 year" },
];

function Panel({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-md border border-line/60 bg-surface-2/60 text-accent/80">
            {icon}
          </span>
          <h2 className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            {title}
          </h2>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-3">{children}</div>
    </Card>
  );
}

export default function PrivacyView(): JSX.Element {
  useTr();
  const stats = useStore((state) => state.stats);
  const pushToast = useStore((state) => state.pushToast);
  const refreshStats = useStore((state) => state.refreshStats);
  const clearHistory = useStore((state) => state.clearHistory);

  const [purgeDays, setPurgeDays] = useState<number>(30);
  const [purgeOpen, setPurgeOpen] = useState<boolean>(false);
  const [purgeBusy, setPurgeBusy] = useState<boolean>(false);

  const [clearOpen, setClearOpen] = useState<boolean>(false);
  const [clearBusy, setClearBusy] = useState<boolean>(false);
  const [keepPinned, setKeepPinned] = useState<boolean>(true);

  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [backupsLoading, setBackupsLoading] = useState<boolean>(true);
  const [creating, setCreating] = useState<boolean>(false);
  const [restoreTarget, setRestoreTarget] = useState<BackupInfo | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BackupInfo | null>(null);
  const [actionBusy, setActionBusy] = useState<boolean>(false);
  const [importPath, setImportPath] = useState<string | null>(null);
  const [cleaning, setCleaning] = useState<boolean>(false);
  const [rebuilding, setRebuilding] = useState<boolean>(false);

  const [opening, setOpening] = useState<"data" | "backups" | null>(null);
  const [copying, setCopying] = useState<boolean>(false);

  const loadBackups = useCallback(async (): Promise<void> => {
    setBackupsLoading(true);
    try {
      setBackups(await api.backupList());
    } catch (error) {
      pushToast({
        kind: "error",
        title: tr("Could not read the backups folder"),
        detail: errorMessage(error),
      });
    } finally {
      setBackupsLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  if (!stats) {
    return (
      <div className="mx-auto w-full max-w-[760px] px-5 py-5">
        <header className="mb-5">
          <h1 className="text-[18px] font-semibold tracking-[-0.03em] text-ink">
            {tr("Privacy & Storage")}
          </h1>
          <p className="mt-1 text-[12px] text-muted/75">{tr("Everything stays on this device.")}</p>
        </header>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-[12.5px] text-muted">
            <Spinner />
            {tr("Reading storage details…")}
          </div>
        </Card>
      </div>
    );
  }

  const backupDir = `${stats.dataDir.replace(/[\\/]+$/, "")}\\backups`;

  const copyPath = async (): Promise<void> => {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(stats.dataDir);
      pushToast({ kind: "success", title: tr("Data folder path copied") });
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not copy the path"), detail: errorMessage(error) });
    } finally {
      setCopying(false);
    }
  };

  const openFolder = async (path: string, target: "data" | "backups"): Promise<void> => {
    setOpening(target);
    try {
      await api.openPath(path);
    } catch (error) {
      pushToast({
        kind: "error",
        title: tr(
          target === "data" ? "Could not open the data folder" : "Could not open the backups folder",
        ),
        detail: errorMessage(error),
      });
    } finally {
      setOpening(null);
    }
  };

  const createBackup = async (): Promise<void> => {
    setCreating(true);
    try {
      const backup = await api.backupCreate();
      pushToast({
        kind: "success",
        title: tr("Backup created"),
        detail: tr("{n} items, {a}", {
          n: formatNumber(backup.items),
          a: formatBytes(backup.bytes),
        }),
      });
      await loadBackups();
      await refreshStats();
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not create a backup"), detail: errorMessage(error) });
    } finally {
      setCreating(false);
    }
  };

  const confirmPurge = async (): Promise<void> => {
    setPurgeBusy(true);
    try {
      const report = await api.purgeOlderThan(purgeDays);
      setPurgeOpen(false);
      pushToast({
        kind: report.removed === 0 ? "info" : "success",
        title:
          report.removed === 0
            ? tr("No items were that old")
            : tr("{n} old items deleted", { n: formatNumber(report.removed) }),
        detail:
          report.bytesFreed > 0
            ? tr("{a} freed", { a: formatBytes(report.bytesFreed) })
            : undefined,
      });
      await refreshStats();
      await useStore.getState().refresh();
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not delete old items"), detail: errorMessage(error) });
    } finally {
      setPurgeBusy(false);
    }
  };

  const confirmClear = async (): Promise<void> => {
    setClearBusy(true);
    try {
      await clearHistory(keepPinned);
      setClearOpen(false);
    } catch (error) {
      pushToast({
        kind: "error",
        title: tr("Could not clear the history"),
        detail: errorMessage(error),
      });
    } finally {
      setClearBusy(false);
    }
  };

  const confirmRestore = async (): Promise<void> => {
    if (!restoreTarget) return;
    setActionBusy(true);
    try {
      const report = await api.backupRestore(restoreTarget.path);
      pushToast({
        kind: "success",
        title: tr("Backup restored"),
        detail: tr("{n} items and {m} images recovered", {
          n: formatNumber(report.items),
          m: formatNumber(report.mediaFiles),
        }),
      });
      setRestoreTarget(null);
      await refreshStats();
      await useStore.getState().refresh();
      await useStore.getState().refreshSettings();
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not restore the backup"), detail: errorMessage(error) });
    } finally {
      setActionBusy(false);
    }
  };

  const confirmDelete = async (): Promise<void> => {
    if (!deleteTarget) return;
    setActionBusy(true);
    try {
      const removedName = deleteTarget.name;
      await api.backupDelete(deleteTarget.path);
      pushToast({ kind: "success", title: tr("Backup deleted"), detail: removedName });
      setDeleteTarget(null);
      await loadBackups();
      await refreshStats();
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not delete the backup"), detail: errorMessage(error) });
    } finally {
      setActionBusy(false);
    }
  };

  const cleanNow = async (): Promise<void> => {
    setCleaning(true);
    try {
      const next = await api.cleanStorage();
      pushToast({
        kind: "success",
        title: tr("Clean-up finished"),
        detail: tr("{a} reclaimed", { a: formatBytes(Math.max(0, stats.totalBytes - next.totalBytes)) }),
      });
      await refreshStats();
      await useStore.getState().refresh();
    } catch (error) {
      pushToast({ kind: "error", title: tr("Clean-up failed"), detail: errorMessage(error) });
    } finally {
      setCleaning(false);
    }
  };

  const rebuildIndex = async (): Promise<void> => {
    setRebuilding(true);
    try {
      await api.rebuildIndex();
      pushToast({ kind: "success", title: tr("Search index rebuilt") });
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not rebuild the search index"), detail: errorMessage(error) });
    } finally {
      setRebuilding(false);
    }
  };

  const pickRestoreFile = async (): Promise<void> => {
    try {
      const path = await api.pickBackup();
      if (path) setImportPath(path);
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not open the file picker"), detail: errorMessage(error) });
    }
  };

  const confirmImport = async (): Promise<void> => {
    if (!importPath) return;
    setActionBusy(true);
    try {
      const report = await api.backupRestore(importPath);
      pushToast({
        kind: "success",
        title: tr("Backup restored"),
        detail: tr("{n} items and {m} images recovered", {
          n: formatNumber(report.items),
          m: formatNumber(report.mediaFiles),
        }),
      });
      setImportPath(null);
      await refreshStats();
      await useStore.getState().refresh();
      await useStore.getState().refreshSettings();
      await loadBackups();
    } catch (error) {
      pushToast({ kind: "error", title: tr("Could not restore the backup"), detail: errorMessage(error) });
    } finally {
      setActionBusy(false);
    }
  };

  const totalForBar = Math.max(stats.totalBytes, 1);
  const parts = [
    { key: "db", label: "Database", bytes: stats.dbBytes, color: "bg-accent" },
    { key: "media", label: "Images and media", bytes: stats.mediaBytes, color: "bg-accent/45" },
    { key: "archive", label: "Archived files", bytes: stats.archiveBytes, color: "bg-amber-400" },
    { key: "backups", label: "Backups", bytes: stats.backupsBytes, color: "bg-violet-400" },
  ].map((part) => ({ ...part, share: Math.round((part.bytes / totalForBar) * 100) }));

  const backupsBusy = creating || actionBusy;

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 py-5">
      <header className="mb-4">
        <h1 className="text-[18px] font-semibold tracking-[-0.03em] text-ink">
          {tr("Privacy & Storage")}
        </h1>
        <p className="mt-1 text-[12px] text-muted/75">{tr("Everything stays on this device.")}</p>
      </header>

      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-start gap-3.5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line/60 bg-gradient-to-b from-surface-2 to-surface/40 text-accent shadow-[inset_0_1px_0_rgb(var(--sheen)/0.06)]">
              <ShieldDuo className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-ink">
                {tr("Your history never leaves this PC")}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {tr(
                  "CLIPFIND has no server to talk to. The database, the images and the backups sit in a folder you own and can delete at any time.",
                )}
              </p>
            </div>
          </div>
          <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {PRIVACY_POINTS.map((point) => (
              <li key={point.title} className="flex items-start gap-2.5">
                <span className="mt-0.5 shrink-0 text-muted">{point.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-medium text-ink">
                    {tr(point.title)}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
                    {tr(point.text)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Panel
          title={tr("Storage breakdown")}
          icon={<HardDrive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[24px] font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {formatBytes(stats.totalBytes)}
            </p>
            <p className="text-[12px] text-muted">
              {tr("{n} clips stored", { n: formatNumber(stats.itemCount) })}
            </p>
          </div>
          <div
            aria-hidden="true"
            className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-3"
          >
            {parts.map((part) => (
              <div
                key={part.key}
                className={clsx("h-full", part.color)}
                style={{ width: `${part.share}%` }}
              />
            ))}
          </div>
          <ul className="mt-3 divide-y divide-line/60">
            {parts.map((part) => (
              <li key={part.key} className="flex items-center justify-between gap-4 py-2.5">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={clsx("h-2.5 w-2.5 shrink-0 rounded-[3px]", part.color)} />
                  <span className="truncate text-[12.5px] text-ink">{tr(part.label)}</span>
                </span>
                <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                  <span className="text-[12.5px] text-ink">{formatBytes(part.bytes)}</span>
                  <span className="w-9 text-end text-[11.5px] text-muted">
                    {formatNumber(part.share)}%
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-4 border-t border-line/60 pt-2.5">
            <span className="text-[12.5px] font-medium text-ink">{tr("Total")}</span>
            <span className="text-[12.5px] font-medium tabular-nums text-ink">
              {formatBytes(stats.totalBytes)}
            </span>
          </div>
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted">
            {tr("{a} free on this drive. Backups and archived files count toward the total.", {
              a: formatBytes(stats.diskFreeBytes),
            })}
          </p>
        </Panel>

        <Panel
          title={tr("Data location")}
          icon={<Database className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          <div className="flex flex-wrap items-center gap-2">
            <p
              dir="ltr"
              title={stats.dataDir}
              className="min-w-0 flex-1 truncate rounded-lg border border-line bg-surface-2 px-3 py-2 text-left font-mono text-[12px] text-ink"
            >
              {stats.dataDir}
            </p>
            <Button size="sm" loading={copying} disabled={copying} onClick={() => void copyPath()}>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {tr("Copy path")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={opening !== null}
              onClick={() => void openFolder(stats.dataDir, "data")}
            >
              <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {tr("Open folder")}
            </Button>
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            {tr(
              "clipfind.db, media, archive and backups live in this folder. Deleting it removes every clip, image and backup.",
            )}
          </p>
        </Panel>

        <Panel
          title={tr("Clean-up")}
          icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line/60 pb-3.5">
            <div className="min-w-0">
              <label htmlFor="prune-days" className="block cursor-pointer text-[13px] font-medium text-ink">
                {tr("Delete items older than")}
              </label>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                {tr("Unpinned, non-favorite clips only. Their images are removed with them.")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                id="prune-days"
                className={selectClass}
                value={String(purgeDays)}
                disabled={purgeBusy}
                onChange={(event) => setPurgeDays(Number(event.target.value))}
              >
                {PURGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {tr(option.label)}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="danger"
                disabled={purgeBusy}
                onClick={() => setPurgeOpen(true)}
              >
                {tr("Delete old items")}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3.5">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink">{tr("Clear entire history")}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                {tr("Start again from an empty history. Pinned items can be kept.")}
              </p>
            </div>
            <Button
              size="sm"
              variant="danger"
              disabled={clearBusy}
              onClick={() => setClearOpen(true)}
            >
              {tr("Clear history")}
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line/60 pt-3.5">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink">{tr("Maintenance")}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                {tr("Reclaim orphaned files and refresh the search index.")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button size="sm" variant="ghost" loading={cleaning} disabled={cleaning || purgeBusy || clearBusy} onClick={() => void cleanNow()}>
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {tr("Clean orphaned files")}
              </Button>
              <Button size="sm" variant="ghost" loading={rebuilding} disabled={rebuilding || cleaning} onClick={() => void rebuildIndex()}>
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {tr("Rebuild search index")}
              </Button>
            </div>
          </div>
        </Panel>

        <Panel
          title={tr("Backups")}
          icon={<Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          action={
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                disabled={backupsBusy}
                onClick={() => void pickRestoreFile()}
              >
                <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {tr("Restore from file…")}
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={creating}
                disabled={backupsBusy}
                onClick={() => void createBackup()}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {tr("Create backup")}
              </Button>
            </div>
          }
        >
          {backupsLoading ? (
            <div className="flex items-center gap-2 py-4 text-[12.5px] text-muted">
              <Spinner />
              {tr("Reading the backups folder…")}
            </div>
          ) : backups.length === 0 ? (
            <EmptyState
              icon={<ArchiveDuo className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />}
              title={tr("No backups yet")}
              description={tr(
                "Create a backup before a clean-up or a Windows reinstall. The .zip stays in the backups folder until you delete it.",
              )}
            />
          ) : (
            <ul className="divide-y divide-line/60">
              {backups.map((backup) => (
                <li key={backup.path} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-ink" title={backup.name}>
                      {backup.name}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {backup.items === 1
                        ? tr("1 item, {a}, created {d}", {
                            a: formatBytes(backup.bytes),
                            d: fullDate(backup.createdAt),
                          })
                        : tr("{n} items, {a}, created {d}", {
                            n: formatNumber(backup.items),
                            a: formatBytes(backup.bytes),
                            d: fullDate(backup.createdAt),
                          })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      size="sm"
                      aria-label={`${tr("Restore")}: ${backup.name}`}
                      disabled={backupsBusy}
                      onClick={() => setRestoreTarget(backup)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      {tr("Restore")}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`${tr("Delete")}: ${backup.name}`}
                      disabled={backupsBusy}
                      onClick={() => setDeleteTarget(backup)}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      {tr("Delete")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 border-t border-line/60 pt-3">
            <p
              dir="ltr"
              className="break-all text-left font-mono text-[11.5px] leading-relaxed text-muted"
              title={backupDir}
            >
              {backupDir}
            </p>
            <button
              type="button"
              disabled={opening !== null}
              onClick={() => void openFolder(backupDir, "backups")}
              className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-ink underline decoration-line underline-offset-4 transition-colors duration-150 hover:decoration-ink disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {tr("Open backups folder")}
            </button>
          </div>
        </Panel>
      </div>

      <Modal
        open={purgeOpen}
        title={tr("Delete old items?")}
        description={tr(
          "Every unpinned, non-favorite clip older than {n} days will be removed from this device, together with its images. This cannot be undone.",
          { n: formatNumber(purgeDays) },
        )}
        confirmLabel={tr("Delete items")}
        cancelLabel={tr("Keep them")}
        destructive
        busy={purgeBusy}
        onConfirm={() => void confirmPurge()}
        onClose={() => {
          if (!purgeBusy) setPurgeOpen(false);
        }}
      />

      <Modal
        open={clearOpen}
        title={tr("Clear entire history?")}
        description={tr(
          "Every clip in the history will be removed from this device. This cannot be undone.",
        )}
        confirmLabel={tr("Clear history")}
        cancelLabel={tr("Cancel")}
        destructive
        busy={clearBusy}
        onConfirm={() => void confirmClear()}
        onClose={() => {
          if (!clearBusy) setClearOpen(false);
        }}
      >
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-2 px-3 py-3 transition-colors duration-150 hover:bg-surface-3 focus-within:border-accent/50">
          <input
            type="checkbox"
            checked={keepPinned}
            disabled={clearBusy}
            onChange={(event) => setKeepPinned(event.target.checked)}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={clsx(
              "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition-colors duration-150",
              keepPinned
                ? "border-accent/60 bg-accent/15 text-ink"
                : "border-line bg-surface-3 text-transparent",
            )}
          >
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-ink">
              {tr("Keep pinned and favorite items")}
            </span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">
              {tr("Pinned and favorite clips stay in the history after the reset.")}
            </span>
          </span>
        </label>
      </Modal>

      <Modal
        open={restoreTarget !== null}
        title={tr("Restore this backup?")}
        description={tr(
          "The current clip history will be replaced with the contents of the backup. This cannot be undone.",
        )}
        confirmLabel={tr("Replace history")}
        cancelLabel={tr("Cancel")}
        destructive
        busy={actionBusy}
        onConfirm={() => void confirmRestore()}
        onClose={() => {
          if (!actionBusy) setRestoreTarget(null);
        }}
      >
        {restoreTarget ? (
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
            <p className="break-all text-[12.5px] font-medium text-ink">{restoreTarget.name}</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {tr("{n} items, {a}, created {d}", {
                n: formatNumber(restoreTarget.items),
                a: formatBytes(restoreTarget.bytes),
                d: fullDate(restoreTarget.createdAt),
              })}
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={deleteTarget !== null}
        title={tr("Delete this backup?")}
        description={tr(
          "The .zip file will be removed from the backups folder. The clip history itself is not affected.",
        )}
        confirmLabel={tr("Delete backup")}
        cancelLabel={tr("Cancel")}
        destructive
        busy={actionBusy}
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          if (!actionBusy) setDeleteTarget(null);
        }}
      >
        {deleteTarget ? (
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
            <p className="break-all text-[12.5px] font-medium text-ink">{deleteTarget.name}</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {tr("{a}, created {d}", {
                a: formatBytes(deleteTarget.bytes),
                d: fullDate(deleteTarget.createdAt),
              })}
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={importPath !== null}
        title={tr("Restore this backup file?")}
        description={tr(
          "The current clip history will be replaced with the contents of the selected .zip. This cannot be undone.",
        )}
        confirmLabel={tr("Replace history")}
        cancelLabel={tr("Cancel")}
        destructive
        busy={actionBusy}
        onConfirm={() => void confirmImport()}
        onClose={() => {
          if (!actionBusy) setImportPath(null);
        }}
      >
        {importPath ? (
          <p dir="ltr" className="break-all text-left font-mono text-[12px] text-muted">
            {importPath}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
