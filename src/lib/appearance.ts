/** Resolved theme: turns the "system" preference into a concrete dark/light value. */
import { useEffect, useState } from "react";
import { useStore } from "../store/appStore";
import type { Settings } from "./types";

export type ThemeChoice = Settings["theme"];
export type ResolvedTheme = "dark" | "light";

const THEME_CACHE = "clipfind.theme";
const MOTION_CACHE = "clipfind.reduceMotion";

export function resolveTheme(choice: ThemeChoice, systemPrefersDark: boolean): ResolvedTheme {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
}

/** Last painted theme, used by the next launch before IPC settings arrive. */
export function readCachedTheme(): ThemeChoice | null {
  try {
    const value = localStorage.getItem(THEME_CACHE);
    return value === "dark" || value === "light" || value === "system" ? value : null;
  } catch {
    return null;
  }
}

export function readCachedReduceMotion(): boolean {
  try {
    return localStorage.getItem(MOTION_CACHE) === "true";
  } catch {
    return false;
  }
}

/**
 * Paint the last known appearance as early as possible (before React mounts)
 * so a light-theme window never flashes dark while `get_settings` resolves.
 */
export function applyInitialAppearance(): void {
  const theme = readCachedTheme();
  if (!theme) return;
  applyDocumentAppearance({ theme, reduceMotion: readCachedReduceMotion() });
}

/**
 * Paints the chosen theme + motion preference onto <html>. Both windows use
 * this so "System" and "Reduce motion" behave identically in the main window
 * and the quick panel.
 */
export function applyDocumentAppearance(settings: {
  theme: ThemeChoice;
  reduceMotion?: boolean;
}): ResolvedTheme {
  const resolved = resolveTheme(
    settings.theme,
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.reduceMotion = String(settings.reduceMotion ?? false);
  root.style.colorScheme = resolved;

  try {
    localStorage.setItem(THEME_CACHE, settings.theme);
    if (typeof settings.reduceMotion === "boolean") {
      localStorage.setItem(MOTION_CACHE, String(settings.reduceMotion));
    }
  } catch {
    // Storage can be unavailable in hardened webviews; appearance still works.
  }

  return resolved;
}

/**
 * The theme the interface is actually showing. Unlike `settings.theme`, this
 * never returns "system", so icon/tooltip decisions can rely on it.
 */
export function useResolvedTheme(): ResolvedTheme {
  const theme = useStore((state) => state.settings?.theme ?? "dark");
  const [systemDark, setSystemDark] = useState<boolean>(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    if (theme !== "system") return undefined;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);

  return resolveTheme(theme, systemDark);
}
