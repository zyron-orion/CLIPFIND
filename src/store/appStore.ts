/** Application store (zustand): query state, history data, settings, toasts. */
import { create } from "zustand";
import { api, errorMessage } from "../lib/api";
import { tr } from "../lib/i18n";
import type {
  AppInfo,
  ClipItem,
  DateRange,
  KindFilter,
  ListPage,
  MonitoringStatus,
  Settings,
  SortOrder,
  StorageStats,
  Toast,
  View,
} from "../lib/types";

const PAGE_SIZE = 100;

let requestToken = 0;
let toastSeed = 1;

export interface QueryState {
  search: string;
  kind: KindFilter;
  dateRange: DateRange;
  sort: SortOrder;
}

interface Store {
  view: View;
  query: QueryState;

  items: ClipItem[];
  total: number;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  selectedId: number | null;
  detail: ClipItem | null;

  stats: StorageStats | null;
  settings: Settings | null;
  monitoring: MonitoringStatus | null;
  info: AppInfo | null;

  toasts: Toast[];

  setView: (view: View) => void;
  setSearch: (search: string) => void;
  setKind: (kind: KindFilter) => void;
  setDateRange: (dateRange: DateRange) => void;
  setSort: (sort: SortOrder) => void;

  refresh: (options?: { keepSelection?: boolean }) => Promise<void>;
  loadMore: () => Promise<void>;
  select: (id: number | null) => Promise<void>;
  copyItem: (id: number) => Promise<void>;
  togglePin: (id: number) => Promise<void>;
  toggleFavorite: (id: number) => Promise<void>;
  deleteItems: (ids: number[]) => Promise<void>;
  mergeItems: (ids: number[]) => Promise<void>;
  pinItems: (ids: number[]) => Promise<boolean>;
  clearHistory: (keepPinned: boolean) => Promise<void>;
  purgeOlderThan: (days: number) => Promise<void>;

  refreshStats: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshMonitoring: () => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<boolean>;
  setMonitoring: (enabled: boolean) => Promise<void>;
  setSettings: (settings: Settings) => void;

  pushToast: (toast: Omit<Toast, "id">) => void;
  dismissToast: (id: number) => void;
  reportError: (error: unknown, title?: string) => void;
}

function buildQuery(state: Store, offset: number) {
  return {
    search: state.query.search || null,
    kinds: state.query.kind === "all" ? [] : [state.query.kind],
    dateRange: state.query.dateRange,
    pinnedOnly: state.view === "pinned",
    favoritesOnly: state.view === "favorites",
    sort: state.query.sort,
    limit: PAGE_SIZE,
    offset,
  };
}

export const useStore = create<Store>((set, get) => ({
  view: "history",
  query: { search: "", kind: "all", dateRange: "all", sort: "newest" },

  items: [],
  total: 0,
  loading: true,
  loadingMore: false,
  hasMore: false,
  selectedId: null,
  detail: null,

  stats: null,
  settings: null,
  monitoring: null,
  info: null,
  toasts: [],

  setView: (view) => {
    set({ view, selectedId: null, detail: null });
    void get().refresh();
    void api
      .updateSettings({ lastView: view } as Partial<Settings>)
      .catch(() => undefined);
  },

  setSearch: (search) => {
    set({ query: { ...get().query, search } });
    void get().refresh();
  },
  setKind: (kind) => {
    set({ query: { ...get().query, kind } });
    void get().refresh();
  },
  setDateRange: (dateRange) => {
    set({ query: { ...get().query, dateRange } });
    void get().refresh();
  },
  setSort: (sort) => {
    set({ query: { ...get().query, sort } });
    void get().refresh();
  },

  refresh: async (options) => {
    const token = ++requestToken;
    set({ loading: true });
    try {
      const page: ListPage = await api.listItems(buildQuery(get(), 0));
      if (token !== requestToken) return;
      set({
        items: page.items,
        total: page.total,
        hasMore: page.items.length < page.total,
        loading: false,
      });
      const { selectedId } = get();
      if (!options?.keepSelection || !selectedId || !page.items.some((item) => item.id === selectedId)) {
        const first = page.items[0]?.id ?? null;
        set({ selectedId: first });
        if (first) void get().select(first);
        else set({ detail: null });
      }
    } catch (error) {
      if (token !== requestToken) return;
      set({ loading: false });
      get().reportError(error, "Could not load history");
    }
  },

  loadMore: async () => {
    const state = get();
    if (state.loadingMore || !state.hasMore) return;
    const token = requestToken;
    set({ loadingMore: true });
    try {
      const page = await api.listItems(buildQuery(state, state.items.length));
      // A refresh (new search / filter / new clip) may have replaced the list
      // while this page was in flight; appending it would mix two queries.
      if (token !== requestToken) {
        set({ loadingMore: false });
        return;
      }
      set((previous) => ({
        items: [...previous.items, ...page.items],
        hasMore: previous.items.length + page.items.length < page.total,
        loadingMore: false,
      }));
    } catch (error) {
      set({ loadingMore: false });
      get().reportError(error, "Could not load more items");
    }
  },

  select: async (id) => {
    if (id === null) {
      set({ selectedId: null, detail: null });
      return;
    }
    set({ selectedId: id });
    const cached = get().items.find((item) => item.id === id);
    if (cached) set({ detail: cached });
    try {
      const detail = await api.getItem(id);
      if (get().selectedId === id) set({ detail });
    } catch (error) {
      get().reportError(error, "Could not open item");
    }
  },

  copyItem: async (id) => {
    try {
      const updated = await api.copyItem(id);
      set((state) => ({
        items: state.items.map((item) => (item.id === id ? { ...item, ...updated } : item)),
        detail: state.detail?.id === id ? updated : state.detail,
      }));
      get().pushToast({ kind: "success", title: tr("Copied to clipboard") });
    } catch (error) {
      get().reportError(error, "Could not copy item");
    }
  },

  togglePin: async (id) => {
    const item = get().items.find((entry) => entry.id === id) ?? get().detail;
    if (!item) return;
    try {
      const updated = await api.togglePin(id, !item.pinned);
      set((state) => ({
        items: state.items.map((entry) => (entry.id === id ? updated : entry)),
        detail: state.detail?.id === id ? updated : state.detail,
      }));
      get().pushToast({
        kind: "info",
        title: tr(updated.pinned ? "Pinned to top" : "Unpinned"),
      });
      if (get().view === "pinned") void get().refresh();
    } catch (error) {
      get().reportError(error, "Could not update pin");
    }
  },

  toggleFavorite: async (id) => {
    const item = get().items.find((entry) => entry.id === id) ?? get().detail;
    if (!item) return;
    try {
      const updated = await api.toggleFavorite(id, !item.favorite);
      set((state) => ({
        items: state.items.map((entry) => (entry.id === id ? updated : entry)),
        detail: state.detail?.id === id ? updated : state.detail,
      }));
      get().pushToast({
        kind: "info",
        title: tr(updated.favorite ? "Added to favorites" : "Removed from favorites"),
      });
      if (get().view === "favorites") void get().refresh();
    } catch (error) {
      get().reportError(error, "Could not update favorite");
    }
  },

  deleteItems: async (ids) => {
    if (ids.length === 0) return;
    try {
      const report = await api.deleteItems(ids);
      set((state) => ({
        items: state.items.filter((item) => !ids.includes(item.id)),
        total: Math.max(0, state.total - report.removed),
        selectedId: state.selectedId && ids.includes(state.selectedId) ? null : state.selectedId,
        detail: state.detail && ids.includes(state.detail.id) ? null : state.detail,
      }));
      get().pushToast({
        kind: "success",
        title:
          report.removed === 1
            ? tr("Item deleted")
            : tr("{n} items deleted", { n: report.removed }),
      });
      void get().refresh({ keepSelection: true });
      void get().refreshStats();
    } catch (error) {
      get().reportError(error, "Could not delete items");
    }
  },

  mergeItems: async (ids) => {
    const mergeableCount = get().items.filter(
      (item) => ids.includes(item.id) && item.kind !== "image",
    ).length;
    if (mergeableCount < 2) return;
    try {
      const item = await api.mergeItems(ids);
      get().pushToast({
        kind: "success",
        title: tr("Merged {n} items", { n: mergeableCount }),
      });
      void get().refresh({ keepSelection: true });
      void get().select(item.id);
    } catch (error) {
      get().reportError(error, "Could not merge items");
    }
  },

  pinItems: async (ids) => {
    if (ids.length === 0) return true;
    try {
      const updated = await Promise.all(ids.map((id) => api.togglePin(id, true)));
      const byId = new Map(updated.map((item) => [item.id, item]));
      set((state) => ({
        items: state.items.map((item) => byId.get(item.id) ?? item),
        detail: state.detail ? (byId.get(state.detail.id) ?? state.detail) : null,
      }));
      get().pushToast({ kind: "success", title: tr("{n} items pinned", { n: updated.length }) });
      void get().refreshStats();
      if (get().view === "pinned") void get().refresh();
      return true;
    } catch (error) {
      get().reportError(error, "Could not update pin");
      // A partial failure may still have pinned some rows in the database.
      void get().refresh({ keepSelection: true });
      return false;
    }
  },

  clearHistory: async (keepPinned) => {
    try {
      const report = await api.clearHistory(keepPinned);
      get().pushToast({
        kind: "success",
        title: tr("History cleared ({n} items)", { n: report.removed }),
      });
      set({ selectedId: null, detail: null });
      void get().refresh();
      void get().refreshStats();
    } catch (error) {
      get().reportError(error, "Could not clear the history");
    }
  },

  purgeOlderThan: async (days) => {
    try {
      const report = await api.purgeOlderThan(days);
      get().pushToast({
        kind: "success",
        title:
          report.removed === 0
            ? tr("Nothing to delete")
            : tr("{n} old items deleted", { n: report.removed }),
      });
      void get().refresh();
      void get().refreshStats();
    } catch (error) {
      get().reportError(error, "Could not delete old items");
    }
  },

  refreshStats: async () => {
    try {
      set({ stats: await api.getStats() });
    } catch {
      /* stats are cosmetic; never interrupt the user */
    }
  },

  refreshSettings: async () => {
    try {
      set({ settings: await api.getSettings() });
    } catch (error) {
      get().reportError(error, "Could not load settings");
    }
  },

  refreshMonitoring: async () => {
    try {
      set({ monitoring: await api.monitoringStatus() });
    } catch {
      /* ignore */
    }
  },

  saveSettings: async (patch) => {
    try {
      const settings = await api.updateSettings(patch);
      set({ settings });
      void get().refreshMonitoring();
      void get().refreshStats();
      return true;
    } catch (error) {
      get().reportError(error, "Settings were not saved");
      return false;
    }
  },

  setMonitoring: async (enabled) => {
    try {
      const monitoring = await api.setMonitoring(enabled);
      set({ monitoring });
      set((state) => ({
        settings: state.settings ? { ...state.settings, monitoringEnabled: enabled } : state.settings,
      }));
      get().pushToast({
        kind: enabled ? "success" : "info",
        title: tr(enabled ? "Clipboard monitoring resumed" : "Clipboard monitoring paused"),
      });
    } catch (error) {
      get().reportError(error, "Could not change clipboard monitoring");
    }
  },

  setSettings: (settings) => set({ settings }),

  pushToast: (toast) => {
    const id = toastSeed++;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { ...toast, id }] }));
    window.setTimeout(() => get().dismissToast(id), toast.kind === "error" ? 6500 : 3200);
  },

  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),

  reportError: (error, title = "Something went wrong") =>
    get().pushToast({ kind: "error", title: tr(title), detail: errorMessage(error) }),
}));
