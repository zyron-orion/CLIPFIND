/**
 * TEMPORARY dev-only preview harness.
 *
 * The desktop build talks to Rust through `window.__TAURI_INTERNALS__`. This
 * module fakes that bridge so the real React UI can be opened in a browser for
 * visual review on a machine without a Rust toolchain. It is not part of the
 * shipped app and never runs in it.
 */
import type {
  AppInfo,
  BackupInfo,
  ClipItem,
  ListQuery,
  MonitoringStatus,
  Settings,
  StorageStats,
} from "../lib/types";

const MINUTE = 60_000;
const now = Date.now();

let nextId = 1;

function item(partial: Partial<ClipItem> & { kind: ClipItem["kind"]; preview: string }): ClipItem {
  const id = nextId++;
  return {
    id,
    content: partial.preview,
    language: null,
    files: [],
    imageUrl: null,
    thumbUrl: null,
    width: null,
    height: null,
    byteSize: partial.preview.length,
    charCount: partial.preview.length,
    truncated: false,
    pinned: false,
    favorite: false,
    copyCount: 1,
    createdAt: now - id * MINUTE,
    updatedAt: now - id * MINUTE,
    lastUsedAt: null,
    ...partial,
  };
}

const CODE_TS = `type Clip = { id: number; kind: "text" | "code" | "image" };

export async function loadClips(limit = 50): Promise<Clip[]> {
  const page = await invoke<ListPage>("list_items", { limit });
  return page.items.filter((clip) => clip.kind !== "image");
}`;

const CODE_RUST = `#[tauri::command]
fn list_items(query: ListQuery, state: State<AppState>) -> Result<ListPage, String> {
    state.db.query(&query).map_err(|err| err.to_string())
}`;

const LINK = "https://tauri.app/start/frontend/";
const EMAIL = `Hi team,

The release build for CLIPFIND 1.0.5 is ready for review.
Please check the installer signing step before Friday.

Thanks,
Mina`;
const PERSIAN = "مدیر محترم، لطفاً پیش‌نویس قرارداد را تا پایان هفته بررسی و بازخورد بفرستید.";
const CSS = `.quick-card {
  background: rgb(var(--c-surface) / 0.96);
  backdrop-filter: blur(26px) saturate(130%);
}`;

const items: ClipItem[] = [
  item({
    kind: "code",
    preview: CODE_TS,
    content: CODE_TS,
    language: "typescript",
    byteSize: 214,
    charCount: 214,
    copyCount: 12,
    pinned: true,
    favorite: true,
  }),
  item({
    kind: "link",
    preview: LINK,
    content: LINK,
    byteSize: 34,
    charCount: 34,
    copyCount: 4,
  }),
  item({
    kind: "image",
    preview: "Image 1600 × 1000",
    content: null,
    imageUrl: "/docs/demo-lake.png",
    thumbUrl: "/docs/demo-lake.png",
    width: 1600,
    height: 1000,
    byteSize: 412_880,
    charCount: null,
    copyCount: 2,
    favorite: true,
  }),
  item({
    kind: "text",
    preview: PERSIAN,
    content: PERSIAN,
    byteSize: PERSIAN.length * 2,
    copyCount: 7,
  }),
  item({
    kind: "files",
    preview: "invoice-march.pdf, contract.docx",
    content: null,
    files: [
      {
        name: "invoice-march.pdf",
        path: "C:\\Users\\User\\Documents\\invoice-march.pdf",
        isDir: false,
        size: 88_412,
        archived: undefined,
        exists: true,
      },
      {
        name: "contract.docx",
        path: "C:\\Users\\User\\Documents\\contract.docx",
        isDir: false,
        size: 21_004,
        archived: undefined,
        exists: true,
      },
    ],
    byteSize: 109_416,
    copyCount: 1,
  }),
  item({
    kind: "code",
    preview: CODE_RUST,
    content: CODE_RUST,
    language: "rust",
    byteSize: 148,
    copyCount: 3,
    pinned: true,
  }),
  item({
    kind: "text",
    preview: EMAIL,
    content: EMAIL,
    byteSize: 171,
    copyCount: 5,
  }),
  item({
    kind: "image",
    preview: "Image 1440 × 900",
    content: null,
    imageUrl: "/docs/demo-gradient.png",
    thumbUrl: "/docs/demo-gradient.png",
    width: 1440,
    height: 900,
    byteSize: 268_112,
    charCount: null,
    copyCount: 1,
  }),
  item({
    kind: "code",
    preview: CSS,
    content: CSS,
    language: "css",
    byteSize: 104,
    copyCount: 2,
  }),
  item({
    kind: "text",
    preview: "npm run app:build -- --target x86_64-pc-windows-msvc",
    content: "npm run app:build -- --target x86_64-pc-windows-msvc",
    byteSize: 55,
    copyCount: 9,
  }),
  item({
    kind: "image",
    preview: "Image 1280 × 860",
    content: null,
    imageUrl: "/docs/demo-tiles.png",
    thumbUrl: "/docs/demo-tiles.png",
    width: 1280,
    height: 860,
    byteSize: 302_411,
    charCount: null,
    copyCount: 1,
    favorite: true,
  }),
];

let settings: Settings = {
  theme: "dark",
  shortcut: "CmdOrCtrl+Shift+V",
  monitoringEnabled: true,
  captureText: true,
  captureImages: true,
  captureFiles: true,
  retentionDays: 0,
  maxItems: 5000,
  storageLimitMb: 1024,
  closeBehavior: "tray",
  archiveFiles: false,
  archiveMaxFileMb: 25,
  quickFollowCursor: true,
  startMinimized: false,
  reduceMotion: false,
  language: "en",
  lastView: "history",
};

let monitoring: MonitoringStatus = {
  enabled: true,
  active: true,
  lastEventAt: now - 40_000,
  lastError: null,
};

const backups: BackupInfo[] = [
  {
    name: "clipfind-2026-12-07.db",
    path: "C:\\Users\\User\\AppData\\Local\\CLIPFIND\\backups\\clipfind-2026-12-07.db",
    bytes: 4_312_064,
    createdAt: now - 26 * 60 * MINUTE,
    items: 412,
  },
  {
    name: "clipfind-2026-12-01.db",
    path: "C:\\Users\\User\\AppData\\Local\\CLIPFIND\\backups\\clipfind-2026-12-01.db",
    bytes: 3_910_912,
    createdAt: now - 6 * 24 * 60 * MINUTE,
    items: 388,
  },
];

function stats(): StorageStats {
  const mediaBytes = items
    .filter((entry) => entry.kind === "image")
    .reduce((sum, entry) => sum + entry.byteSize, 0);
  const dbBytes = 4_312_064;
  return {
    dbBytes,
    mediaBytes,
    totalBytes: dbBytes + mediaBytes,
    archiveBytes: 0,
    backupsBytes: backups.reduce((sum, entry) => sum + entry.bytes, 0),
    itemCount: items.length,
    textCount: items.filter((entry) => entry.kind === "text" || entry.kind === "link").length,
    codeCount: items.filter((entry) => entry.kind === "code").length,
    imageCount: items.filter((entry) => entry.kind === "image").length,
    filesCount: items.filter((entry) => entry.kind === "files").length,
    pinnedCount: items.filter((entry) => entry.pinned).length,
    favoriteCount: items.filter((entry) => entry.favorite).length,
    diskFreeBytes: 386_547_000_000,
    dataDir: "C:\\Users\\User\\AppData\\Local\\CLIPFIND",
  };
}

function listItems(query: ListQuery) {
  const search = (query.search ?? "").toLowerCase();
  let rows = items.slice();
  if (query.pinnedOnly) rows = rows.filter((entry) => entry.pinned);
  if (query.favoritesOnly) rows = rows.filter((entry) => entry.favorite);
  if (query.kinds.length > 0) rows = rows.filter((entry) => query.kinds.includes(entry.kind));
  if (search) {
    rows = rows.filter((entry) =>
      `${entry.preview} ${entry.content ?? ""}`.toLowerCase().includes(search),
    );
  }
  if (query.dateRange === "today") rows = rows.filter((entry) => now - entry.createdAt < 24 * 60 * MINUTE);
  if (query.dateRange === "week") rows = rows.filter((entry) => now - entry.createdAt < 7 * 24 * 60 * MINUTE);
  if (query.sort === "oldest") rows.sort((a, b) => a.createdAt - b.createdAt);
  else if (query.sort === "largest") rows.sort((a, b) => b.byteSize - a.byteSize);
  else rows.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);

  const total = rows.length;
  const start = query.offset ?? 0;
  return { items: rows.slice(start, start + (query.limit ?? 100)), total };
}

function find(id: number) {
  const found = items.find((entry) => entry.id === id);
  if (!found) throw new Error("Item not found");
  return found;
}

type Callback = (payload: unknown) => void;
const callbacks = new Map<number, Callback>();
let callbackSeed = 1;
const listeners = new Map<string, number[]>();

function emit(event: string, payload: unknown) {
  (listeners.get(event) ?? []).forEach((id) =>
    callbacks.get(id)?.({ event, id, payload } as never),
  );
}

const info: AppInfo = {
  version: "1.0.10",
  platform: "windows",
  dataDir: "C:\\Users\\User\\AppData\\Local\\CLIPFIND",
  dbPath: "C:\\Users\\User\\AppData\\Local\\CLIPFIND\\clipfind.db",
  sqliteVersion: "3.46.2",
  items: 412,
  shortcut: "CmdOrCtrl+Shift+V",
  monitoring,
};

async function invoke(cmd: string, args: Record<string, unknown> = {}): Promise<unknown> {
  switch (cmd) {
    case "list_items":
      return listItems(args.query as ListQuery);
    case "get_item":
      return find(args.id as number);
    case "toggle_pin": {
      const target = find(args.id as number);
      target.pinned = Boolean(args.pinned);
      return target;
    }
    case "toggle_favorite": {
      const target = find(args.id as number);
      target.favorite = Boolean(args.favorite);
      return target;
    }
    case "copy_item": {
      const target = find(args.id as number);
      target.copyCount += 1;
      target.lastUsedAt = Date.now();
      return target;
    }
    case "delete_items": {
      const ids = args.ids as number[];
      for (const id of ids) {
        const index = items.findIndex((entry) => entry.id === id);
        if (index >= 0) items.splice(index, 1);
      }
      return { removed: ids.length };
    }
    case "clear_history": {
      const keepPinned = Boolean(args.keepPinned);
      const before = items.length;
      if (keepPinned) {
        for (let index = items.length - 1; index >= 0; index -= 1) {
          if (!items[index].pinned) items.splice(index, 1);
        }
      } else {
        items.length = 0;
      }
      return { removed: before - items.length, bytesFreed: 1_048_576 };
    }
    case "purge_older_than":
      return { removed: 0, bytesFreed: 0 };
    case "get_stats":
      return stats();
    case "clean_storage":
      return stats();
    case "rebuild_index":
      return null;
    case "get_settings":
      return settings;
    case "update_settings": {
      settings = { ...settings, ...(args.patch as Partial<Settings>) };
      return settings;
    }
    case "monitoring_status":
      return monitoring;
    case "set_monitoring": {
      monitoring = { ...monitoring, enabled: Boolean(args.enabled) };
      settings = { ...settings, monitoringEnabled: monitoring.enabled };
      return monitoring;
    }
    case "backup_list":
      return backups;
    case "backup_create": {
      const created: BackupInfo = {
        name: "clipfind-manual.db",
        path: "C:\\Users\\User\\AppData\\Local\\CLIPFIND\\backups\\clipfind-manual.db",
        bytes: 4_318_000,
        createdAt: Date.now(),
        items: items.length,
      };
      backups.unshift(created);
      return created;
    }
    case "backup_restore":
      return { items: items.length, mediaFiles: 3, createdAt: Date.now() };
    case "backup_delete":
      return null;
    case "app_info":
      return { ...info, items: items.length, monitoring, shortcut: settings.shortcut };
    case "check_for_updates":
      return {
        updateAvailable: true,
        currentVersion: "1.0.10",
        latestVersion: "1.0.11",
        releaseUrl: "https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.7",
      };
    case "plugin:event|listen": {
      const handlerId = args.handler as number;
      const handler = callbacks.get(handlerId);
      if (handler) {
        const list = listeners.get(args.event as string) ?? [];
        list.push(handlerId);
        listeners.set(args.event as string, list);
      }
      return handlerId;
    }
    case "plugin:event|unlisten":
      return null;
    case "plugin:event|emit":
    case "plugin:event|emit_to":
      emit(args.event as string, args.payload);
      return null;
    default:
      if (cmd.startsWith("plugin:window|")) {
        if (cmd.includes("is_maximized") || cmd.includes("is_focused")) return false;
        if (cmd.includes("is_visible")) return true;
        if (cmd.includes("scale_factor")) return 1;
        return null;
      }
      if (cmd.startsWith("plugin:opener|") || cmd.startsWith("plugin:dialog|")) return null;
      if (cmd.startsWith("plugin:global_shortcut|")) return null;
      return null;
  }
}

const internals = {
  metadata: {
    currentWindow: { label: "main" },
    currentWebview: { label: "main", windowLabel: "main" },
  },
  callbacks,
  invoke,
  transformCallback(callback: Callback, once?: boolean) {
    const id = callbackSeed++;
    callbacks.set(id, (payload: unknown) => {
      if (once) callbacks.delete(id);
      callback(payload);
    });
    return id;
  },
  unregisterCallback(id: number) {
    callbacks.delete(id);
  },
  convertFileSrc(path: string) {
    return path;
  },
};

(window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = internals;
(window as unknown as { __TAURI_EVENT_PLUGIN_INTERNALS__: unknown }).__TAURI_EVENT_PLUGIN_INTERNALS__ =
  { unregisterListener: () => undefined };
(window as unknown as { __CF_EMIT__: typeof emit }).__CF_EMIT__ = emit;

export {};
