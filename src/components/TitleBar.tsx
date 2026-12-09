import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Maximize2, Minimize2, Minus } from "lucide-react";
import { Globe, Moon, Sun, X } from "./icons";
import clsx from "clsx";
import { useStore } from "../store/appStore";
import { tr, useLocaleStore, useTr } from "../lib/i18n";
import { useResolvedTheme } from "../lib/appearance";
import SearchBar from "./SearchBar";
import Logo from "./Logo";

export default function TitleBar() {
  useTr();
  const saveSettings = useStore((state) => state.saveSettings);
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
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

  // Resolve "system" so the icon and tooltip describe the theme actually shown.
  const isLight = useResolvedTheme() === "light";

  const chromeButton =
    "grid h-7 w-8 place-items-center rounded-md text-muted/75 transition-[background-color,color] duration-150 hover:bg-surface-2/80 hover:text-ink";

  return (
    <header className="app-titlebar drag-region relative z-20 flex h-[50px] shrink-0 items-center gap-3 px-3">
      <div className="no-drag flex items-center gap-2.5 ps-1">
        <div className="relative">
          <div aria-hidden className="absolute inset-0 rounded-[8px] bg-accent/20 blur-[9px]" />
          <Logo className="relative h-[28px] w-[28px]" />
        </div>
        <span className="wordmark mt-[1px] text-[12px] font-semibold uppercase tracking-[0.21em]">
          Clipfind
        </span>
      </div>

      <div className="no-drag mx-auto w-full max-w-[520px]">
        <SearchBar />
      </div>

      <div dir="ltr" className="no-drag ml-auto flex items-center gap-0.5">
        <button
          type="button"
          title={tr("Interface language")}
          aria-label={tr("Interface language")}
          onClick={() => setLocale(locale === "fa" ? "en" : "fa")}
          className="me-0.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted/75 transition-colors duration-150 hover:bg-surface-2/80 hover:text-ink"
        >
          <Globe className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden />
          {locale === "fa" ? "FA" : "EN"}
        </button>

        <button
          type="button"
          title={tr(isLight ? "Switch to dark theme" : "Switch to light theme")}
          aria-label={tr(isLight ? "Switch to dark theme" : "Switch to light theme")}
          onClick={() => void saveSettings({ theme: isLight ? "dark" : "light" })}
          className="grid h-7 w-7 place-items-center rounded-md text-muted/75 transition-colors duration-150 hover:bg-surface-2/80 hover:text-ink"
        >
          <span className="relative block h-[15px] w-[15px]">
            <Sun
              className={clsx(
                "absolute inset-0 h-[15px] w-[15px] transition-all duration-300 ease-out",
                isLight ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0",
              )}
              strokeWidth={1.75}
            />
            <Moon
              className={clsx(
                "absolute inset-0 h-[15px] w-[15px] transition-all duration-300 ease-out",
                isLight ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
              )}
              strokeWidth={1.75}
            />
          </span>
        </button>

        <div aria-hidden className="mx-1.5 h-4 w-px bg-line/70" />

        <button
          type="button"
          aria-label={tr("Minimise")}
          onClick={() => void getCurrentWindow().minimize()}
          className={chromeButton}
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={1.9} />
        </button>
        <button
          type="button"
          aria-label={tr(maximized ? "Restore" : "Maximise")}
          onClick={() => void getCurrentWindow().toggleMaximize()}
          className={chromeButton}
        >
          {maximized ? (
            <Minimize2 className="h-3 w-3" strokeWidth={1.9} />
          ) : (
            <Maximize2 className="h-3 w-3" strokeWidth={1.9} />
          )}
        </button>
        <button
          type="button"
          aria-label={tr("Close")}
          onClick={() => void getCurrentWindow().close()}
          className="grid h-7 w-8 place-items-center rounded-md text-muted/75 transition-colors duration-150 hover:bg-danger/15 hover:text-danger"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.9} />
        </button>
      </div>
    </header>
  );
}
