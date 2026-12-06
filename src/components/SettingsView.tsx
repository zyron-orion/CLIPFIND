/** Settings screen: every persisted preference, one labelled row each. */
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  AppWindow,
  Archive,
  Clipboard,
  FolderOpen,
  HardDrive,
  History,
  Info,
  Keyboard,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";
import { Button, Card, Toggle, inputClass, selectClass } from "./ui";
import { api, errorMessage } from "../lib/api";
import { formatBytes, formatNumber, nextShortcutFromEvent, prettyShortcut } from "../lib/format";
import { useStore } from "../store/appStore";
import type { Settings } from "../lib/types";

type ThemeValue = Settings["theme"];
type CloseBehavior = Settings["closeBehavior"];
type CaptureKey = "captureText" | "captureImages" | "captureFiles";

interface CaptureRow {
  key: CaptureKey;
  title: string;
  description: string;
  value: boolean;
}

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeValue; label: string; icon: ReactNode }> = [
  {
    value: "dark",
    label: "Dark",
    icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    value: "light",
    label: "Light",
    icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    value: "system",
    label: "System",
    icon: <Monitor className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />,
  },
];

const CLOSE_OPTIONS: ReadonlyArray<{ value: CloseBehavior; label: string }> = [
  { value: "tray", label: "Minimise to tray" },
  { value: "quit", label: "Quit completely" },
];

const STORAGE_LIMITS: readonly number[] = [128, 256, 512, 1024, 2048, 5120];

const RETENTION_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: "Forever" },
  { value: 1, label: "1 day" },
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "1 year" },
];

function storageLimitLabel(mb: number): string {
  return mb >= 1024 && mb % 1024 === 0 ? `${mb / 1024} GB` : `${mb} MB`;
}

function Section({
  title,
  icon,
  note,
  children,
}: {
  title: string;
  icon: ReactNode;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <span className="text-muted">{icon}</span>
        <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</h2>
      </div>
      <div className="mt-1">{children}</div>
      {note ? (
        <p className="mt-2 border-t border-line/60 pt-3 text-[12px] leading-relaxed text-muted">
          {note}
        </p>
      ) : null}
    </Card>
  );
}

function Row({
  title,
  description,
  htmlFor,
  children,
}: {
  title: string;
  description?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line/60 py-3.5 last:border-0">
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block cursor-pointer text-[13px] font-medium text-ink">
            {title}
          </label>
        ) : (
          <p className="text-[13px] font-medium text-ink">{title}</p>
        )}
        {description ? (
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line/60 py-3 last:border-0">
      <span className="text-[13px] text-muted">{label}</span>
      <span
        className={clsx(
          "max-w-[440px] truncate text-[12.5px] text-ink",
          mono ? "font-mono" : "tabular-nums",
        )}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; icon?: ReactNode }>;
  disabled?: boolean;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-surface-2 p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={clsx(
              "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[12px] transition-colors duration-150",
              "disabled:cursor-not-allowed disabled:opacity-45",
              active
                ? "border-accent/40 bg-accent/12 font-semibold text-ink"
                : "border-transparent text-muted hover:bg-surface-3/70 hover:text-ink",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function NumberInput({
  id,
  value,
  min,
  max,
  step,
  disabled,
  onCommit,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (): void => {
    const parsed = Number(draft);
    if (draft.trim() === "" || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <div className="w-[132px]">
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
        className={clsx(
          inputClass,
          "text-right tabular-nums disabled:cursor-not-allowed disabled:opacity-45",
        )}
      />
    </div>
  );
}

export default function SettingsView(): JSX.Element {
  const settings = useStore((state) => state.settings);
  const stats = useStore((state) => state.stats);
  const monitoring = useStore((state) => state.monitoring);
  const info = useStore((state) => state.info);
  const saveSettings = useStore((state) => state.saveSettings);
  const setMonitoring = useStore((state) => state.setMonitoring);
  const pushToast = useStore((state) => state.pushToast);

  const [pending, setPending] = useState<boolean>(false);
  const [monitoringPending, setMonitoringPending] = useState<boolean>(false);
  const [recording, setRecording] = useState<boolean>(false);
  const [opening, setOpening] = useState<"data" | "db" | null>(null);

  useEffect(() => {
    if (!recording) return undefined;

    const finish = async (accelerator: string): Promise<void> => {
      setRecording(false);
      setPending(true);
      try {
        const saved = await saveSettings({ shortcut: accelerator });
        if (saved) {
          pushToast({
            kind: "success",
            title: "Shortcut updated",
            detail: prettyShortcut(accelerator),
          });
        }
      } catch (error) {
        pushToast({
          kind: "error",
          title: "Could not save the shortcut",
          detail: errorMessage(error),
        });
      } finally {
        setPending(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setRecording(false);
        return;
      }
      const accelerator = nextShortcutFromEvent(event);
      if (!accelerator) return;
      event.preventDefault();
      event.stopPropagation();
      void finish(accelerator);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recording, saveSettings, pushToast]);

  if (!settings) {
    return <div className="p-6 text-muted">Loading…</div>;
  }

  const apply = async (patch: Partial<Settings>, title: string): Promise<void> => {
    setPending(true);
    try {
      const saved = await saveSettings(patch);
      if (saved) pushToast({ kind: "success", title });
    } catch (error) {
      pushToast({ kind: "error", title: "Settings were not saved", detail: errorMessage(error) });
    } finally {
      setPending(false);
    }
  };

  const changeMonitoring = async (next: boolean): Promise<void> => {
    setMonitoringPending(true);
    try {
      await setMonitoring(next);
    } catch (error) {
      pushToast({
        kind: "error",
        title: "Could not change clipboard monitoring",
        detail: errorMessage(error),
      });
    } finally {
      setMonitoringPending(false);
    }
  };

  const openFolder = async (target: "data" | "db"): Promise<void> => {
    if (!info) return;
    setOpening(target);
    try {
      if (target === "data") await api.openPath(info.dataDir);
      else await api.revealPath(info.dbPath);
    } catch (error) {
      pushToast({ kind: "error", title: "Could not open the folder", detail: errorMessage(error) });
    } finally {
      setOpening(null);
    }
  };

  const captureRows: readonly CaptureRow[] = [
    {
      key: "captureText",
      title: "Text and code",
      description: "Plain text, code snippets, links and file paths copied as text.",
      value: settings.captureText,
    },
    {
      key: "captureImages",
      title: "Images",
      description: "Screenshots and copied images, saved as PNG files next to the database.",
      value: settings.captureImages,
    },
    {
      key: "captureFiles",
      title: "Files",
      description: "File lists copied from Explorer, stored as a list of paths.",
      value: settings.captureFiles,
    },
  ];

  const changeCapture = (row: CaptureRow, next: boolean): void => {
    if (!next) {
      const anotherKindOn = captureRows
        .filter((entry) => entry.key !== row.key)
        .some((entry) => entry.value);
      if (!anotherKindOn) {
        pushToast({ kind: "error", title: "At least one content type must stay enabled" });
        return;
      }
    }
    const patch: Partial<Settings> = {};
    patch[row.key] = next;
    void apply(patch, `${row.title} capture ${next ? "enabled" : "paused"}`);
  };

  const retentionOptions: ReadonlyArray<{ value: number; label: string }> = RETENTION_OPTIONS.some(
    (option) => option.value === settings.retentionDays,
  )
    ? RETENTION_OPTIONS
    : [...RETENTION_OPTIONS, { value: settings.retentionDays, label: `${settings.retentionDays} days` }].sort(
        (left, right) => left.value - right.value,
      );

  const storageLimits: readonly number[] = STORAGE_LIMITS.includes(settings.storageLimitMb)
    ? STORAGE_LIMITS
    : [...STORAGE_LIMITS, settings.storageLimitMb].sort((left, right) => left - right);

  const limitBytes = settings.storageLimitMb * 1024 * 1024;
  const usedBytes = stats?.totalBytes ?? 0;
  const usedPercent = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
  const monitoringEnabled = monitoring?.enabled ?? settings.monitoringEnabled;

  return (
    <div className="mx-auto w-full max-w-[820px] px-6 py-6">
      <header className="mb-5">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-ink">Settings</h1>
        <p className="mt-1 text-[13px] text-muted">
          Capture, shortcuts and storage for this Windows account.
        </p>
      </header>

      <div className="space-y-5">
        <Section
          title="Appearance"
          icon={<Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          <Row title="Theme" description="System follows the Windows light or dark setting.">
            <Segmented
              label="Theme"
              value={settings.theme}
              options={THEME_OPTIONS}
              disabled={pending}
              onChange={(theme) => {
                const label = THEME_OPTIONS.find((option) => option.value === theme)?.label ?? theme;
                void apply({ theme }, `Theme set to ${label}`);
              }}
            />
          </Row>
          <Row title="Reduce motion" description="Stops interface animations and transitions.">
            <Toggle
              label="Reduce motion"
              checked={settings.reduceMotion}
              disabled={pending}
              onChange={(next) =>
                void apply({ reduceMotion: next }, next ? "Reduce motion on" : "Reduce motion off")
              }
            />
          </Row>
        </Section>

        <Section
          title="Clipboard"
          icon={<Clipboard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          <Row
            title="Clipboard monitoring"
            description={
              <>
                Record every new copy while CLIPFIND runs in the background.
                {monitoring?.lastError ? (
                  <span className="mt-1 block text-[11.5px] leading-relaxed text-danger">
                    Last error: {monitoring.lastError}
                  </span>
                ) : null}
              </>
            }
          >
            <Toggle
              label="Clipboard monitoring"
              checked={monitoringEnabled}
              disabled={monitoringPending}
              onChange={(next) => void changeMonitoring(next)}
            />
          </Row>
          {captureRows.map((row) => (
            <Row key={row.key} title={row.title} description={row.description}>
              <Toggle
                label={`Capture ${row.title}`}
                checked={row.value}
                disabled={pending}
                onChange={(next) => changeCapture(row, next)}
              />
            </Row>
          ))}
        </Section>

        <Section
          title="Global hotkey"
          icon={<Keyboard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          note="A shortcut needs Ctrl or Alt. Press Escape while recording to keep the current one."
        >
          <Row
            title="Quick search shortcut"
            htmlFor="setting-shortcut"
            description="Opens the quick search window from any application."
          >
            <div className="w-[186px]">
              <input
                id="setting-shortcut"
                readOnly
                value={recording ? "Press keys…" : prettyShortcut(settings.shortcut)}
                className={clsx(
                  inputClass,
                  "cursor-default text-center font-mono text-[12.5px]",
                  recording && "border-accent/60 bg-surface-3 text-ink",
                )}
              />
            </div>
            {recording ? (
              <span role="status" className="text-[12px] font-medium text-ink">
                Recording
              </span>
            ) : null}
            {recording ? (
              <Button size="sm" variant="ghost" onClick={() => setRecording(false)}>
                Cancel
              </Button>
            ) : (
              <Button size="sm" onClick={() => setRecording(true)} disabled={pending}>
                Change
              </Button>
            )}
          </Row>
        </Section>

        <Section
          title="History and retention"
          icon={<History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          note="Pinned items are never removed by the age limit, the item limit or the storage limit."
        >
          <Row
            title="Keep history for"
            htmlFor="setting-retention"
            description="Older unpinned entries are deleted the next time CLIPFIND starts."
          >
            <select
              id="setting-retention"
              className={selectClass}
              value={String(settings.retentionDays)}
              disabled={pending}
              onChange={(event) => {
                const days = Number(event.target.value);
                void apply({ retentionDays: days }, "History retention updated");
              }}
            >
              {retentionOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Row>
          <Row
            title="Maximum items"
            htmlFor="setting-max-items"
            description="Unpinned entries beyond this number are dropped, oldest first. Between 100 and 200,000."
          >
            <NumberInput
              id="setting-max-items"
              value={settings.maxItems}
              min={100}
              max={200000}
              step={100}
              disabled={pending}
              onCommit={(next) =>
                void apply({ maxItems: next }, `Item limit set to ${formatNumber(next)}`)
              }
            />
          </Row>
        </Section>

        <Section
          title="Storage"
          icon={<HardDrive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          note="Passing the limit removes the oldest unpinned entries and their images until there is room again."
        >
          <Row
            title="Storage limit"
            htmlFor="setting-storage-limit"
            description="Space the database, images and archived files may use together."
          >
            <select
              id="setting-storage-limit"
              className={selectClass}
              value={String(settings.storageLimitMb)}
              disabled={pending}
              onChange={(event) => {
                const storageLimitMb = Number(event.target.value);
                void apply({ storageLimitMb }, "Storage limit updated");
              }}
            >
              {storageLimits.map((mb) => (
                <option key={mb} value={mb}>
                  {storageLimitLabel(mb)}
                </option>
              ))}
            </select>
          </Row>
          <div className="space-y-2 pt-3.5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[12px] text-muted">Used on this device</span>
              <span className="text-[12.5px] font-medium tabular-nums text-ink">
                {stats
                  ? `${formatBytes(usedBytes)} of ${formatBytes(limitBytes)}`
                  : "Reading usage…"}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Storage used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(usedPercent)}
              className="h-1.5 overflow-hidden rounded-full bg-surface-3"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <p className="text-[11.5px] leading-relaxed text-muted">
              {stats
                ? `${formatNumber(stats.itemCount)} items, ${formatBytes(stats.mediaBytes)} of images`
                : "Usage appears once the database responds."}
            </p>
          </div>
        </Section>

        <Section
          title="Window"
          icon={<AppWindow className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          <Row
            title="When I close the window"
            description="Minimising keeps the app watching the clipboard from the tray."
          >
            <Segmented
              label="Close button behaviour"
              value={settings.closeBehavior}
              options={CLOSE_OPTIONS}
              disabled={pending}
              onChange={(closeBehavior) =>
                void apply(
                  { closeBehavior },
                  closeBehavior === "tray"
                    ? "Close button will minimise to the tray"
                    : "Close button will quit CLIPFIND",
                )
              }
            />
          </Row>
          <Row title="Start minimised" description="Launch in the tray without opening the main window.">
            <Toggle
              label="Start minimised"
              checked={settings.startMinimized}
              disabled={pending}
              onChange={(next) =>
                void apply({ startMinimized: next }, next ? "Startup in tray on" : "Startup window on")
              }
            />
          </Row>
          <Row
            title="Quick window follows the cursor"
            description="Open the quick search beside the pointer instead of the screen centre."
          >
            <Toggle
              label="Quick window follows the cursor"
              checked={settings.quickFollowCursor}
              disabled={pending}
              onChange={(next) =>
                void apply(
                  { quickFollowCursor: next },
                  next ? "Quick window follows the cursor" : "Quick window stays centred",
                )
              }
            />
          </Row>
        </Section>

        <Section
          title="Archive"
          icon={<Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          note="Archived copies are only made while this is on. Folders and files above the size limit are skipped."
        >
          <Row
            title="Archive copied files"
            description="Keep a copy of each copied file so the history entry survives a move or delete."
          >
            <Toggle
              label="Archive copied files"
              checked={settings.archiveFiles}
              disabled={pending}
              onChange={(next) =>
                void apply({ archiveFiles: next }, next ? "File archiving on" : "File archiving off")
              }
            />
          </Row>
          <Row
            title="Largest file to archive"
            htmlFor="setting-archive-size"
            description="Bigger files stay in the history as paths only, without an archived copy."
          >
            <NumberInput
              id="setting-archive-size"
              value={settings.archiveMaxFileMb}
              min={1}
              max={2048}
              step={1}
              disabled={pending || !settings.archiveFiles}
              onCommit={(next) =>
                void apply(
                  { archiveMaxFileMb: next },
                  `Archive size limit set to ${formatNumber(next)} MB`,
                )
              }
            />
            <span className="text-[12px] text-muted">MB</span>
          </Row>
        </Section>

        <Section
          title="About"
          icon={<Info className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        >
          <InfoRow label="Version" value={info?.version ?? "Not loaded"} mono />
          <InfoRow label="Platform" value={info?.platform ?? "Not loaded"} />
          <InfoRow label="SQLite" value={info?.sqliteVersion ?? "Not loaded"} mono />
          <InfoRow label="Data folder" value={info?.dataDir ?? "Not loaded"} mono />
          <div className="flex flex-wrap items-center gap-2 pt-3.5">
            <Button
              size="sm"
              loading={opening === "data"}
              disabled={!info || opening !== null}
              onClick={() => void openFolder("data")}
            >
              Open data folder
            </Button>
            <Button
              size="sm"
              loading={opening === "db"}
              disabled={!info || opening !== null}
              onClick={() => void openFolder("db")}
            >
              <FolderOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Open database folder
            </Button>
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            Both open Windows Explorer. The database button selects clipfind.db in its folder.
          </p>
        </Section>
      </div>
    </div>
  );
}
