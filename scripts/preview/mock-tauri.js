/**
 * Preview-only shim: replaces the Tauri IPC bridge with in-memory fixtures so
 * the real React bundle can be inspected in a normal browser (layout review,
 * screenshots, design QA) without WebView2.
 *
 * Loaded before the app bundle by dist-preview/index.html.
 */
(() => {
  const now = Date.now();
  const minute = 60_000;

  const files = [
    { name: "Project_Documentation.zip", path: "C:\\Users\\User\\Documents\\Project_Documentation.zip", isDir: false, size: 4_812_330, exists: true },
  ];

  const items = [
    {
      id: 101,
      kind: "code",
      preview: "const createApp = () => {\n  return new TauriApp();\n};",
      content: "const createApp = () => {\n  return new TauriApp();\n};\n\nconst app = createApp();\napp.mount('#root');",
      language: "javascript",
      files: [],
      imageUrl: null,
      thumbUrl: null,
      width: null,
      height: null,
      byteSize: 96,
      charCount: 96,
      truncated: false,
      pinned: true,
      favorite: false,
      copyCount: 8,
      createdAt: now - 2 * minute,
      updatedAt: now - 2 * minute,
      lastUsedAt: now - 2 * minute,
    },
    {
      id: 102,
      kind: "link",
      preview: "https://github.com/tauri-apps/tauri",
      content: "https://github.com/tauri-apps/tauri",
      language: null,
      files: [],
      imageUrl: null,
      thumbUrl: null,
      width: null,
      height: null,
      byteSize: 36,
      charCount: 36,
      truncated: false,
      pinned: false,
      favorite: true,
      copyCount: 3,
      createdAt: now - 5 * minute,
      updatedAt: now - 5 * minute,
      lastUsedAt: now - 5 * minute,
    },
    {
      id: 103,
      kind: "text",
      preview: "Design a modern, fast clipboard manager for Windows.",
      content: "Design a modern, fast clipboard manager for Windows.\nEverything local, instantly searchable.",
      language: null,
      files: [],
      imageUrl: null,
      thumbUrl: null,
      width: null,
      height: null,
      byteSize: 58,
      charCount: 58,
      truncated: false,
      pinned: false,
      favorite: false,
      copyCount: 1,
      createdAt: now - 8 * minute,
      updatedAt: now - 8 * minute,
      lastUsedAt: now - 8 * minute,
    },
    {
      id: 104,
      kind: "image",
      preview: "1280 × 800 image",
      content: null,
      language: null,
      files: [],
      imageUrl: "/demo-lake.png",
      thumbUrl: "/demo-lake.png",
      width: 1280,
      height: 800,
      byteSize: 1_048_576,
      charCount: null,
      truncated: false,
      pinned: false,
      favorite: false,
      copyCount: 2,
      createdAt: now - 12 * minute,
      updatedAt: now - 12 * minute,
      lastUsedAt: now - 12 * minute,
    },
    {
      id: 105,
      kind: "files",
      preview: "Project_Documentation.zip",
      content: null,
      language: null,
      files,
      imageUrl: null,
      thumbUrl: null,
      width: null,
      height: null,
      byteSize: 4_812_330,
      charCount: null,
      truncated: false,
      pinned: false,
      favorite: false,
      copyCount: 1,
      createdAt: now - 15 * minute,
      updatedAt: now - 15 * minute,
      lastUsedAt: now - 15 * minute,
    },
    {
      id: 106,
      kind: "text",
      preview: "مدیر کلیپ‌بورد فارسی — جست‌وجوی سریع و کاملاً آفلاین",
      content: "مدیر کلیپ‌بورد فارسی — جست‌وجوی سریع و کاملاً آفلاین",
      language: null,
      files: [],
      imageUrl: null,
      thumbUrl: null,
      width: null,
      height: null,
      byteSize: 92,
      charCount: 46,
      truncated: false,
      pinned: false,
      favorite: false,
      copyCount: 1,
      createdAt: now - 18 * minute,
      updatedAt: now - 18 * minute,
      lastUsedAt: now - 18 * minute,
    },
  ];

  const params = new URLSearchParams(location.search);
  const forcedTheme = params.get("theme");
  const forcedView = params.get("view");
  const forcedLocale = params.get("locale");
  if (forcedLocale === "fa" || forcedLocale === "en") {
    localStorage.setItem("clipfind.locale", forcedLocale);
  }
  const settings = {
    theme: forcedTheme || localStorage.getItem("cf-preview-theme") || "dark",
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
    lastView: forcedView || "history",
    extra: null,
  };

  const stats = {
    dbBytes: 786_432,
    mediaBytes: 7_452_160,
    totalBytes: 8_238_592,
    archiveBytes: 0,
    backupsBytes: 1_048_576,
    itemCount: 248,
    textCount: 168,
    codeCount: 41,
    imageCount: 26,
    filesCount: 13,
    pinnedCount: 3,
    favoriteCount: 5,
    diskFreeBytes: 240_000_000_000,
    dataDir: "C:\\Users\\User\\AppData\\Local\\CLIPFIND",
  };

  const info = {
    version: "1.0.10",
    platform: "windows-x86_64",
    dataDir: stats.dataDir,
    dbPath: stats.dataDir + "\\clipfind.db",
    sqliteVersion: "3.46.1",
    items: stats.itemCount,
    shortcut: settings.shortcut,
    monitoring: { enabled: true, active: true, lastEventAt: now - 30_000, lastError: null },
  };

  const backups = [
    { name: "clipfind-2026-12-06_09-12-44.zip", path: stats.dataDir + "\\backups\\clipfind-2026-12-06_09-12-44.zip", bytes: 1_048_576, createdAt: now - 6 * 3600_000, items: 231 },
    { name: "clipfind-2026-12-05_21-40-03.zip", path: stats.dataDir + "\\backups\\clipfind-2026-12-05_21-40-03.zip", bytes: 892_928, createdAt: now - 26 * 3600_000, items: 198 },
  ];

  const filterItems = (query) => {
    let result = items.slice();
    const kinds = query?.kinds ?? [];
    if (kinds.length > 0) {
      const expand = new Set();
      for (const kind of kinds) {
        if (kind === "text") { expand.add("text"); expand.add("link"); }
        else expand.add(kind);
      }
      result = result.filter((item) => expand.has(item.kind));
    }
    const search = (query?.search ?? "").trim().toLowerCase();
    if (search) {
      result = result.filter((item) => (item.content ?? item.preview).toLowerCase().includes(search));
    }
    if (query?.pinnedOnly) result = result.filter((item) => item.pinned);
    if (query?.favoritesOnly) result = result.filter((item) => item.favorite);
    return result;
  };

  const invoke = async (cmd, args = {}) => {
    switch (cmd) {
      case "list_items": {
        const matched = filterItems(args.query);
        return { items: matched, total: matched.length };
      }
      case "get_item":
        return items.find((item) => item.id === args.id) ?? items[0];
      case "get_settings":
        return settings;
      case "get_stats":
        return stats;
      case "monitoring_status":
        return info.monitoring;
      case "app_info":
        return info;
      case "check_for_updates":
        return {
          updateAvailable: true,
          currentVersion: info.version,
          latestVersion: "1.0.11",
          releaseUrl: "https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.7",
        };
      case "backup_list":
        return backups;
      case "update_settings":
        Object.assign(settings, args.patch ?? {});
        if (settings.theme) localStorage.setItem("cf-preview-theme", settings.theme);
        return settings;
      case "toggle_pin": {
        const item = items.find((entry) => entry.id === args.id);
        if (item) item.pinned = args.pinned;
        return item;
      }
      case "toggle_favorite": {
        const item = items.find((entry) => entry.id === args.id);
        if (item) item.favorite = args.favorite;
        return item;
      }
      case "copy_item": {
        const item = items.find((entry) => entry.id === args.id);
        if (item) item.copyCount += 1;
        return item;
      }
      case "delete_items":
        return { removed: (args.ids ?? []).length };
      case "clear_history":
        return { removed: 0, bytesFreed: 0 };
      case "purge_older_than":
        return { removed: 0, bytesFreed: 0 };
      case "backup_create":
        return backups[0];
      case "backup_restore":
        return { items: 231, mediaFiles: 24, createdAt: now };
      case "set_monitoring":
        return { enabled: args.enabled, active: args.enabled, lastEventAt: null, lastError: null };
      default:
        // window controls, event listeners, and anything else are no-ops
        return null;
    }
  };

  let callbackId = 1;
  const callbacks = new Map();

  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
    invoke,
    transformCallback(handler, once) {
      const id = callbackId++;
      callbacks.set(id, handler);
      if (once) callbacks.set(id, handler);
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    callbacks,
    convertFileSrc: (path) => path,
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
  window.__TAURI_OS_PLUGIN_INTERNALS__ = { platform: "windows", version: "10.0.22631" };
})();
