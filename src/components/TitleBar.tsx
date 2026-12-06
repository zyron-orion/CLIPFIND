import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Maximize2, Minimize2, Minus, Moon, Sun, X } from "lucide-react";
import { useStore } from "../store/appStore";
import SearchBar from "./SearchBar";
import Logo from "./Logo";

export default function TitleBar() {
  const settings = useStore((state) => state.settings);
  const saveSettings = useStore((state) => state.saveSettings);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    void appWindow.isMaximized().then(setMaximized);
    void appWindow
      .onResized(() => {
        void appWindow.isMaximized().then(setMaximized);
      })
      .then((dispose) => {
        unlisten = dispose;
      });
    return () => unlisten?.();
  }, []);

  const theme = settings?.theme ?? "dark";
  const isLight = theme === "light";

  return (
    <header className="drag-region flex h-[54px] shrink-0 items-center gap-3 border-b border-line/70 bg-surface/55 px-3 backdrop-blur-xl">
      <div className="no-drag flex items-center gap-2.5 pl-1.5">
        <Logo className="h-7 w-7" />
        <span className="text-[13px] font-semibold tracking-[0.14em] text-ink">CLIPFIND</span>
      </div>

      <div className="no-drag mx-auto w-full max-w-[560px]">
        <SearchBar />
      </div>

      <div className="no-drag ml-auto flex items-center gap-1">
        <button
          type="button"
          title={isLight ? "Switch to dark theme" : "Switch to light theme"}
          aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
          onClick={() => void saveSettings({ theme: isLight ? "dark" : "light" })}
          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        <div className="mx-1 h-5 w-px bg-line/80" />

        <button
          type="button"
          aria-label="Minimise"
          onClick={() => void getCurrentWindow().minimize()}
          className="grid h-8 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label={maximized ? "Restore" : "Maximise"}
          onClick={() => void getCurrentWindow().toggleMaximize()}
          className="grid h-8 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={() => void getCurrentWindow().close()}
          className="grid h-8 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-danger/15 hover:text-danger"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
