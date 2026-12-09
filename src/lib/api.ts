/**
 * The single point of contact with Rust. No component calls `invoke` directly:
 * argument shape, error formatting and polling live here.
 */
import { invoke } from "@tauri-apps/api/core";
import { open as openFileDialog } from "@tauri-apps/plugin-dialog";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  AppInfo,
  BackupInfo,
  ClearReport,
  ClipItem,
  DeleteReport,
  HotkeyStatus,
  ListPage,
  ListQuery,
  MonitoringStatus,
  RestoreReport,
  Settings,
  StorageStats,
  UpdateCheck,
} from "./types";

type Patch = Partial<Settings>;

export const api = {
  // history
  listItems: (query: ListQuery) => invoke<ListPage>("list_items", { query }),
  getItem: (id: number) => invoke<ClipItem>("get_item", { id }),
  togglePin: (id: number, pinned: boolean) => invoke<ClipItem>("toggle_pin", { id, pinned }),
  toggleFavorite: (id: number, favorite: boolean) =>
    invoke<ClipItem>("toggle_favorite", { id, favorite }),
  copyItem: (id: number) => invoke<ClipItem>("copy_item", { id }),
  pasteItem: (id: number) => invoke<ClipItem>("paste_item", { id }),
  mergeItems: (ids: number[]) => invoke<ClipItem>("merge_items", { ids }),
  deleteItems: (ids: number[]) => invoke<DeleteReport>("delete_items", { ids }),
  clearHistory: (keepPinned: boolean) => invoke<ClearReport>("clear_history", { keepPinned }),
  purgeOlderThan: (days: number) => invoke<ClearReport>("purge_older_than", { days }),

  // storage / settings
  getStats: () => invoke<StorageStats>("get_stats"),
  cleanStorage: () => invoke<StorageStats>("clean_storage"),
  rebuildIndex: () => invoke<void>("rebuild_index"),
  getSettings: () => invoke<Settings>("get_settings"),
  updateSettings: (patch: Patch) => invoke<Settings>("update_settings", { patch }),
  monitoringStatus: () => invoke<MonitoringStatus>("monitoring_status"),
  hotkeyStatus: () => invoke<HotkeyStatus>("hotkey_status"),
  setMonitoring: (enabled: boolean) => invoke<MonitoringStatus>("set_monitoring", { enabled }),

  // backups
  backupList: () => invoke<BackupInfo[]>("backup_list"),
  backupCreate: () => invoke<BackupInfo>("backup_create"),
  backupRestore: (path: string) => invoke<RestoreReport>("backup_restore", { path }),
  backupDelete: (path: string) => invoke<void>("backup_delete", { path }),
  pickBackup: async (): Promise<string | null> => {
    const picked = await openFileDialog({
      multiple: false,
      filters: [{ name: "CLIPFIND backup", extensions: ["zip"] }],
    });
    return typeof picked === "string" ? picked : null;
  },

  // system
  revealPath: (path: string) => invoke<void>("reveal_path", { path }),
  openPath: (path: string) => invoke<void>("open_path", { path }),
  showMain: () => invoke<void>("show_main"),
  hideMain: () => invoke<void>("hide_main"),
  hideQuick: () => invoke<void>("hide_quick"),
  quitApp: () => invoke<void>("quit_app"),
  appInfo: () => invoke<AppInfo>("app_info"),
  checkForUpdates: () => invoke<UpdateCheck>("check_for_updates"),
};

/** Rust errors arrive as plain strings; everything else is unexpected. */
export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "Unexpected error";
}

export const events = {
  onClipNew: (handler: (item: ClipItem) => void) =>
    listen<ClipItem>("clip:new", (event) => handler(event.payload)),
  onClipUsed: (handler: (item: ClipItem) => void) =>
    listen<ClipItem>("clip:used", (event) => handler(event.payload)),
  onClipCleared: (handler: () => void) => listen("clip:cleared", () => handler()),
  onClipChanged: (handler: (id: number) => void) =>
    listen<number>("clip:changed", (event) => handler(event.payload)),
  onStatsChanged: (handler: () => void) => listen("stats:changed", () => handler()),
  onSettingsChanged: (handler: (settings: Settings) => void) =>
    listen<Settings>("settings:changed", (event) => handler(event.payload)),
  onMonitoringChanged: (handler: (status: MonitoringStatus) => void) =>
    listen<MonitoringStatus>("monitor:changed", (event) => handler(event.payload)),
  onMonitorError: (handler: (message: string) => void) =>
    listen<string>("monitor:error", (event) => handler(event.payload)),
  onAppError: (handler: (message: string) => void) =>
    listen<string>("app:error", (event) => handler(event.payload)),
  onNavigate: (handler: (view: string) => void) =>
    listen<string>("ui:navigate", (event) => handler(event.payload)),
  onConfirmClear: (handler: () => void) => listen("ui:confirm-clear", () => handler()),
  onQuickFocus: (handler: () => void) => listen("quick:focus", () => handler()),
  onTrayed: (handler: () => void) => listen("app:trayed", () => handler()),
};

export function subscribe(listeners: Array<Promise<UnlistenFn>>): () => void {
  let active = true;
  const collected: UnlistenFn[] = [];
  listeners.forEach((listener) =>
    listener.then((unlisten) => {
      if (active) collected.push(unlisten);
      else unlisten();
    }),
  );
  return () => {
    active = false;
    collected.forEach((unlisten) => unlisten());
  };
}
