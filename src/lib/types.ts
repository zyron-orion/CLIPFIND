/**
 * Frontend contracts. These mirror `src-tauri/src/models.rs` and
 * `settings.rs` one-for-one (serde is configured for camelCase).
 */

export type ClipKind = "text" | "code" | "link" | "image" | "files";
export type KindFilter = "all" | "text" | "code" | "image" | "files";
export type DateRange = "all" | "today" | "week" | "month";
export type SortOrder = "newest" | "oldest" | "largest";
export type View = "history" | "pinned" | "favorites" | "media" | "privacy" | "settings";

export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  archived?: string;
  exists: boolean;
}

export interface ClipItem {
  id: number;
  kind: ClipKind;
  preview: string;
  content: string | null;
  language: string | null;
  files: FileEntry[];
  imageUrl: string | null;
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
  byteSize: number;
  charCount: number | null;
  truncated: boolean;
  pinned: boolean;
  favorite: boolean;
  copyCount: number;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number | null;
}

export interface ListQuery {
  search?: string | null;
  kinds: string[];
  dateRange: DateRange;
  pinnedOnly: boolean;
  favoritesOnly: boolean;
  sort: SortOrder;
  limit: number;
  offset: number;
}

export interface ListPage {
  items: ClipItem[];
  total: number;
}

export interface StorageStats {
  dbBytes: number;
  mediaBytes: number;
  totalBytes: number;
  archiveBytes: number;
  backupsBytes: number;
  itemCount: number;
  textCount: number;
  codeCount: number;
  imageCount: number;
  filesCount: number;
  pinnedCount: number;
  favoriteCount: number;
  diskFreeBytes: number;
  dataDir: string;
}

export interface Settings {
  theme: "dark" | "light" | "system";
  shortcut: string;
  monitoringEnabled: boolean;
  captureText: boolean;
  captureImages: boolean;
  captureFiles: boolean;
  retentionDays: number;
  maxItems: number;
  storageLimitMb: number;
  closeBehavior: "tray" | "quit";
  archiveFiles: boolean;
  archiveMaxFileMb: number;
  quickFollowCursor: boolean;
  startMinimized: boolean;
  reduceMotion: boolean;
  language: "en" | "fa";
  lastView: string;
  extra?: unknown;
}

export interface MonitoringStatus {
  enabled: boolean;
  active: boolean;
  lastEventAt: number | null;
  lastError: string | null;
}

export interface HotkeyStatus {
  accelerator: string;
  registered: boolean;
  error: string | null;
}

export interface BackupInfo {
  name: string;
  path: string;
  bytes: number;
  createdAt: number;
  items: number;
}

export interface RestoreReport {
  items: number;
  mediaFiles: number;
  createdAt: number;
  safetyPath?: string | null;
}

export interface ClearReport {
  removed: number;
  bytesFreed: number;
}

export interface DeleteReport {
  removed: number;
}

export interface AppInfo {
  version: string;
  platform: string;
  dataDir: string;
  dbPath: string;
  sqliteVersion: string;
  items: number;
  shortcut: string;
  monitoring: MonitoringStatus;
}

export type ToastKind = "success" | "error" | "info";

export interface UpdateCheck {
  updateAvailable: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
}

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
}
