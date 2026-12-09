/** Presentation helpers shared by every view. */
import { getLocale, tr } from "./i18n";

export const LANGUAGE_LABEL: Record<string, string> = {
  rust: "Rust",
  typescript: "TypeScript",
  javascript: "JavaScript",
  python: "Python",
  json: "JSON",
  sql: "SQL",
  html: "HTML",
  css: "CSS",
  csharp: "C#",
  java: "Java",
  go: "Go",
  bash: "Shell",
  yaml: "YAML",
  plain: "Plain text",
};

export function languageLabel(language: string | null | undefined): string {
  if (!language) return tr("Plain text");
  return LANGUAGE_LABEL[language] ?? language;
}

const KIND_SOURCE: Record<string, string> = {
  text: "Text",
  code: "Code",
  link: "Link",
  image: "Image",
  files: "File",
};

export function kindLabel(kind: string): string {
  return tr(KIND_SOURCE[kind] ?? kind);
}

/** Locale-aware number: Persian digits when the interface is Persian. */
export function formatNumber(value: number, locale = getLocale()): string {
  try {
    return new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(value);
  } catch {
    return String(value);
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  const value = bytes ?? 0;
  const locale = getLocale();
  if (!Number.isFinite(value) || value <= 0) {
    return locale === "fa" ? "۰ بایت" : "0 B";
  }
  const units =
    locale === "fa"
      ? ["بایت", "کیلوبایت", "مگابایت", "گیگابایت", "ترابایت"]
      : ["B", "KB", "MB", "GB", "TB"];
  let scaled = value;
  let unit = 0;
  while (scaled >= 1024 && unit < units.length - 1) {
    scaled /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || Number.isInteger(scaled) ? 0 : scaled >= 10 ? 0 : 1;
  const amount = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(scaled);
  return `${amount} ${units[unit]}`;
}

/** "2 min ago" / "Just now": relative, local time zone, localized. */
export function timeAgo(timestamp: number | null | undefined, now = Date.now()): string {
  if (!timestamp) return "-";
  const diff = Math.max(0, now - timestamp);
  const minute = 60_000;
  if (diff < 45_000) return tr("Just now");
  if (diff < minute * 60) return tr("{n} min ago", { n: formatNumber(Math.round(diff / minute)) });
  if (diff < minute * 60 * 24) {
    const hours = Math.round(diff / (minute * 60));
    return hours === 1 ? tr("1 hour ago") : tr("{n} hours ago", { n: formatNumber(hours) });
  }
  if (diff < minute * 60 * 24 * 7) {
    const days = Math.round(diff / (minute * 60 * 24));
    return days === 1 ? tr("Yesterday") : tr("{n} days ago", { n: formatNumber(days) });
  }
  return new Date(timestamp).toLocaleDateString(getLocale() === "fa" ? "fa-IR" : undefined, {
    month: "short",
    day: "numeric",
    year: new Date(timestamp).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  });
}

export function fullDate(timestamp: number | null | undefined): string {
  if (!timestamp) return "-";
  return new Date(timestamp).toLocaleString(getLocale() === "fa" ? "fa-IR" : undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** "Ctrl + Shift + V" for a Tauri accelerator string. */
export function prettyShortcut(accelerator: string): string {
  return accelerator
    .replace(/CmdOrCtrl|CommandOrControl/gi, "Ctrl")
    .replace(/\+/g, " + ")
    .replace(/\bShift\b/g, "Shift")
    .replace(/\bAlt\b/g, "Alt");
}

/**
 * Split text into highlighted / plain segments for the search query.
 * Matching is case-insensitive and works for Persian and Latin scripts.
 */
export interface Segment {
  text: string;
  match: boolean;
}

const PERSIAN_FOLD: Record<string, string> = {
  "ي": "ی",
  "ك": "ک",
  "ى": "ی",
  "‌": " ",
  "‏": " ",
  "﻿": " ",
  "آ": "ا",
  "أ": "ا",
  "إ": "ا",
  "ة": "ه",
};

export function foldForSearch(value: string): string {
  // Every replacement below is one character for one character, so the folded
  // string keeps a 1:1 index mapping with the original. `highlightSegments`
  // relies on that to paint the right characters.
  let out = "";
  for (const char of value) {
    out += PERSIAN_FOLD[char] ?? char;
  }
  return out.toLowerCase();
}

export function highlightSegments(text: string, query: string): Segment[] {
  const trimmed = query.trim();
  if (!trimmed || !text) return [{ text, match: false }];

  const terms = trimmed
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length >= 2)
    .map((term) => foldForSearch(term));
  if (terms.length === 0) return [{ text, match: false }];

  // Build a folded view that keeps a 1:1 character mapping with the original.
  const folded = Array.from(foldForSearch(text));
  const original = Array.from(text);
  const length = Math.min(folded.length, original.length);
  const flags = new Array<boolean>(original.length).fill(false);

  for (const term of terms) {
    const haystack = folded.join("");
    if (!term) continue;
    let index = haystack.indexOf(term);
    while (index !== -1 && index < length) {
      for (let i = index; i < Math.min(index + term.length, length); i += 1) flags[i] = true;
      index = haystack.indexOf(term, index + term.length);
    }
  }

  const segments: Segment[] = [];
  let buffer = "";
  let current: boolean | null = null;
  for (let i = 0; i < original.length; i += 1) {
    const mark = flags[i];
    if (current === null) {
      current = mark;
      buffer = original[i];
    } else if (mark === current) {
      buffer += original[i];
    } else {
      segments.push({ text: buffer, match: current });
      buffer = original[i];
      current = mark;
    }
  }
  if (buffer) segments.push({ text: buffer, match: current ?? false });
  return segments;
}

export function nextShortcutFromEvent(event: KeyboardEvent): string | null {
  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push("CmdOrCtrl");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey) modifiers.push("Shift");

  const key = event.key;
  const isModifierOnly = ["Control", "Shift", "Alt", "Meta", "OS", "AltGraph"].includes(key);
  if (isModifierOnly) return null;
  if (!event.ctrlKey && !event.altKey) return null;

  let normalized = key;
  if (key === " ") normalized = "Space";
  else if (key.startsWith("Arrow")) normalized = key.replace("Arrow", "");
  else if (key.length === 1) normalized = key.toUpperCase();
  else if (key === "Escape") return null;

  modifiers.push(normalized);
  return modifiers.join("+");
}

export function isPersianText(value: string): boolean {
  return /[\u0600-\u06FF]/.test(value);
}
