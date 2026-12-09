import { useEffect } from "react";
import clsx from "clsx";
import { getCurrentWindow } from "@tauri-apps/api/window";
import TitleBar from "./components/TitleBar";
import Sidebar from "./components/Sidebar";
import FilterBar from "./components/FilterBar";
import HistoryList from "./components/HistoryList";
import DetailPanel from "./components/DetailPanel";
import MediaLibrary from "./components/MediaLibrary";
import PrivacyView from "./components/PrivacyView";
import SettingsView from "./components/SettingsView";
import ToastHost from "./components/Toasts";
import ConfirmHost from "./components/ConfirmHost";
import { useStore } from "./store/appStore";
import { useConfirm } from "./lib/confirm";
import { useSelectionStore } from "./lib/selection";
import { events, subscribe } from "./lib/api";
import { installLocaleSync, tr } from "./lib/i18n";
import { applyDocumentAppearance, readCachedReduceMotion, readCachedTheme } from "./lib/appearance";
import type { View } from "./lib/types";

const initialTheme = readCachedTheme() ?? "dark";
const initialReduceMotion = readCachedReduceMotion();

// Apply the saved language (and its reading direction) before the first paint.
installLocaleSync();

/** Mirrors Tauri's (non-exported) ResizeDirection union. */
type ResizeDirection =
  | "East"
  | "North"
  | "NorthEast"
  | "NorthWest"
  | "South"
  | "SouthEast"
  | "SouthWest"
  | "West";

const RESIZE_EDGES: Array<{ dir: ResizeDirection; className: string }> = [
  { dir: "North", className: "left-2 right-2 top-0 h-1 cursor-ns-resize" },
  { dir: "South", className: "bottom-0 left-2 right-2 h-1 cursor-ns-resize" },
  { dir: "West", className: "bottom-2 left-0 top-2 w-1 cursor-ew-resize" },
  { dir: "East", className: "bottom-2 right-0 top-2 w-1 cursor-ew-resize" },
  { dir: "NorthWest", className: "left-0 top-0 h-3 w-3 cursor-nwse-resize" },
  { dir: "NorthEast", className: "right-0 top-0 h-3 w-3 cursor-nesw-resize" },
  { dir: "SouthWest", className: "bottom-0 left-0 h-3 w-3 cursor-nesw-resize" },
  { dir: "SouthEast", className: "bottom-0 right-0 h-3 w-3 cursor-nwse-resize" },
];

function ResizeGrips() {
  return (
    <>
      {RESIZE_EDGES.map((edge) => (
        <div
          key={edge.dir}
          aria-hidden
          onMouseDown={(event) => {
            event.preventDefault();
            void getCurrentWindow().startResizeDragging(edge.dir);
          }}
          className={clsx("fixed z-[90]", edge.className)}
        />
      ))}
    </>
  );
}

/** Keeps the document theme + motion preference in sync with settings. */
function useAppearance() {
  const theme = useStore((state) => state.settings?.theme ?? initialTheme);
  const reduceMotion = useStore(
    (state) => state.settings?.reduceMotion ?? initialReduceMotion,
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const apply = () => {
      applyDocumentAppearance({ theme, reduceMotion });
    };

    apply();
    if (theme === "system") {
      media.addEventListener("change", apply);
      return () => media.removeEventListener("change", apply);
    }
    return undefined;
  }, [theme, reduceMotion]);
}

const LIST_VIEWS: View[] = ["history", "pinned", "favorites"];
const ALL_VIEWS: View[] = ["history", "pinned", "favorites", "media", "privacy", "settings"];

export default function App() {
  const view = useStore((state) => state.view);
  useAppearance();

  useEffect(() => {
    let refreshTimer: number | undefined;
    let statsTimer: number | undefined;

    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;
        void useStore.getState().refresh({ keepSelection: true });
        void useStore.getState().refreshStats();
      }, 140);
    };

    const scheduleStats = () => {
      if (statsTimer) return;
      statsTimer = window.setTimeout(() => {
        statsTimer = undefined;
        void useStore.getState().refreshStats();
      }, 320);
    };

    void (async () => {
      const store = useStore.getState();
      await store.refreshSettings();
      const settings = useStore.getState().settings;
      // Reopen the screen the user left last time (any screen, not just the lists).
      if (settings?.lastView && (ALL_VIEWS as string[]).includes(settings.lastView)) {
        useStore.setState({ view: settings.lastView as View });
      }
      await Promise.all([
        store.refreshStats(),
        store.refreshMonitoring(),
        import("./lib/api").then(({ api }) =>
          api
            .appInfo()
            .then((info) => useStore.setState({ info }))
            .catch(() => undefined),
        ),
      ]);
      await useStore.getState().refresh();
    })();

    const dispose = subscribe([
      events.onClipNew(() => scheduleRefresh()),
      events.onClipUsed((item) => {
        useStore.setState((state) => ({
          items: state.items.map((entry) => (entry.id === item.id ? item : entry)),
          detail: state.detail?.id === item.id ? item : state.detail,
        }));
        scheduleStats();
      }),
      events.onClipCleared(() => {
        void useStore.getState().refresh();
        void useStore.getState().refreshStats();
      }),
      events.onStatsChanged(() => scheduleStats()),
      events.onSettingsChanged((settings) => useStore.setState({ settings })),
      events.onMonitoringChanged((monitoring) => useStore.setState({ monitoring })),
      events.onMonitorError((message) =>
        useStore
          .getState()
          .pushToast({ kind: "error", title: tr("Clipboard error"), detail: message }),
      ),
      events.onAppError((message) =>
        useStore.getState().pushToast({ kind: "error", title: tr("CLIPFIND error"), detail: message }),
      ),
      events.onNavigate((target) => {
        if (["history", "pinned", "favorites", "media", "privacy", "settings"].includes(target)) {
          useStore.getState().setView(target as View);
        }
      }),
      events.onConfirmClear(() => {
        useConfirm.getState().ask({
          title: tr("Clear clipboard history?"),
          description: tr(
            "Every unpinned, non-favorite entry will be deleted, including stored images. Pinned and favorite items stay.",
          ),
          confirmLabel: tr("Clear history"),
          destructive: true,
          onConfirm: () => void useStore.getState().clearHistory(true),
        });
      }),
      events.onTrayed(() =>
        useStore.getState().pushToast({
          kind: "info",
          title: tr("CLIPFIND is still running"),
          detail: tr("Clipboard monitoring continues. Reopen it from the tray icon."),
        }),
      ),
    ]);

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      if (statsTimer) window.clearTimeout(statsTimer);
      dispose();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;

      // A dialog owns the keyboard while it is open: Enter must activate the
      // focused dialog button, not the clipboard row behind it.
      if (event.defaultPrevented) return;
      if (useConfirm.getState().open) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      const onControl =
        !!target &&
        !!target.closest(
          "button, a[href], summary, [role='button'], [role='menuitem'], [role='switch']",
        );
      if (typing || onControl || event.metaKey || event.ctrlKey || event.altKey) return;

      const store = useStore.getState();
      if (!LIST_VIEWS.includes(store.view)) return;

      if (event.key === "Home" || event.key === "End") {
        const { items } = store;
        if (items.length === 0) return;
        event.preventDefault();
        const nextItem = event.key === "Home" ? items[0] : items[items.length - 1];
        if (nextItem) {
          void store.select(nextItem.id);
          document
            .querySelector(`[data-clip-id="${nextItem.id}"]`)
            ?.scrollIntoView({ block: "nearest" });
        }
        return;
      }

      if (event.key === " " && store.selectedId) {
        event.preventDefault();
        useSelectionStore.getState().toggle(store.selectedId);
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const { items, selectedId } = store;
        if (items.length === 0) return;
        event.preventDefault();
        const current = items.findIndex((item) => item.id === selectedId);
        const nextIndex =
          event.key === "ArrowDown"
            ? Math.min(items.length - 1, current + 1)
            : Math.max(0, current <= 0 ? 0 : current - 1);
        const nextItem = items[current < 0 ? 0 : nextIndex];
        if (nextItem) {
          void store.select(nextItem.id);
          document
            .querySelector(`[data-clip-id="${nextItem.id}"]`)
            ?.scrollIntoView({ block: "nearest" });
        }
        return;
      }

      if (event.key === "Enter" && store.selectedId) {
        event.preventDefault();
        void store.copyItem(store.selectedId);
        return;
      }

      if ((event.key === "Delete" || event.key === "Backspace") && store.selectedId) {
        event.preventDefault();
        const id = store.selectedId;
        useConfirm.getState().ask({
          title: tr("Delete this item?"),
          description: tr("It will be removed from your clipboard history."),
          confirmLabel: tr("Delete"),
          destructive: true,
          onConfirm: () => void store.deleteItems([id]),
        });
        return;
      }

      if (event.key.toLowerCase() === "p" && store.selectedId) {
        event.preventDefault();
        void store.togglePin(store.selectedId);
        return;
      }

      if (event.key.toLowerCase() === "f" && store.selectedId) {
        event.preventDefault();
        void store.toggleFavorite(store.selectedId);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isList = LIST_VIEWS.includes(view);

  return (
    <div className="app-shell relative z-0 flex h-full flex-col overflow-hidden bg-bg text-ink">
      <TitleBar />
      <div className="relative z-10 flex min-h-0 flex-1 px-1.5 pb-1.5 pt-1">
        <Sidebar />
        <main className="panel-surface ms-1.5 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl">
          {isList ? <FilterBar /> : null}
          <div className="flex min-h-0 flex-1">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {isList ? (
                <HistoryList />
              ) : (
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {view === "media" ? (
                    <MediaLibrary />
                  ) : view === "privacy" ? (
                    <PrivacyView />
                  ) : (
                    <SettingsView />
                  )}
                </div>
              )}
            </div>
            {isList ? <DetailPanel /> : null}
          </div>
        </main>
      </div>
      <ResizeGrips />
      <ToastHost />
      <ConfirmHost />
    </div>
  );
}
