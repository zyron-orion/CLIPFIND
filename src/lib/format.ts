/** Presentation helpers shared by every view. */

export const KIND_LABEL: Record<string, string> = {
  text: "Text",
  code: "Code",
  link: "Link",
  image: "Image",
  files: "File",
};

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
  if (!language) return "Plain text";
  return LANGUAGE_LABEL[language] ?? language;
}

export function formatBytes(bytes: number | null | undefined): string {
  const value = bytes ?? 0;
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let scaled = value;
  let unit = 0;
  while (scaled >= 1024 && unit < units.length - 1) {
    scaled /= 1024;
    unit += 1;
  }
  return unit === 0 ? `${Math.round(scaled)} B` : `${scaled.toFixed(scaled >= 10 ? 0 : 1)} ${units[unit]}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

/** "2 min ago" / "Just now" — relative, local time zone. */
export function timeAgo(timestamp: number | null | undefined, now = Date.now()): string {
  if (!timestamp) return "—";
  const diff = Math.max(0, now - timestamp);
  const minute = 60_000;
  if (diff < 45_000) return "Just now";
  if (diff < minute * 60) return `${Math.round(diff / minute)} min ago`;
  if (diff < minute * 60 * 24) {
    const hours = Math.round(diff / (minute * 60));
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  if (diff < minute * 60 * 24 * 7) {
    const days = Math.round(diff / (minute * 60 * 24));
    return days === 1 ? "Yesterday" : `${days} days ago`;
  }
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: new Date(timestamp).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  });
}

export function fullDate(timestamp: number | null | undefined): string {
  if (!timestamp) return "—";
  return new Date(timestamp).toLocaleString(undefined, {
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
  let out = "";
  for (const char of value) {
    const mapped = PERSIAN_FOLD[char] ?? char;
    out += mapped;
    if (mapped !== char) out += " "; // keep offsets aligned for multi-space folds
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
