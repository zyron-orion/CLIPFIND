# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.10] — 2026-12-09

### Added

- Settings can now check GitHub for a newer CLIPFIND release on demand.
  The check runs only when you click the button and nothing downloads
  automatically.

### Changed

- Icons are larger in the sidebar, history rows, kind tiles and settings
  headers so they stay readable at the app's dense sizes. The favorite
  star now uses the theme warning token in both themes.
- Sidebar destinations now sit in tinted tiles: solid accent icons when
  active, outlined icons in a bordered tile when inactive.

## [1.0.9] — 2026-12-09

### Fixed

- The title bar and quick panel now show the official Clipfind logo.
  The exe, window and tray icons already use the same artwork.
- App shortcut, window and tray icons now have transparent corners
  instead of the black backing in the official artwork.

## [1.0.8] — 2026-12-09

### Added

- 32-bit (x86) builds for Windows 10/11: offline installer, small installer
  and portable zip, published alongside the x64 builds.

## [1.0.7] — 2026-12-09

### Added

- The official Clipfind logo is now the single source for the app bundle
  icon, the main and quick window icons, and the tray icon, regenerated
  at every size with its aspect ratio preserved.

### Fixed

- Favourites are now protected by every clean-up path: age retention, item
  limit, storage quota, purge and "clear history" with protected items kept.
- Rebinding the global hotkey no longer drops the previous shortcut when the
  new combination is already taken; hotkey errors are shown in their own
  Settings section instead of being reported as clipboard errors.
- Backups now include archived file copies and thumbnails. Restoring applies the
  stored settings (theme, hotkey, monitoring), removes stale media and the
  temporary pre-restore snapshot.
- "Quick window follows the cursor" is now honoured; turning it off centres the
  panel on the current monitor.
- Monitoring status reflects whether the Win32 listener actually registered;
  thumbnails are deleted together with their images.
- Persian letter-spacing no longer disconnects Arabic letterforms, and zero
  bytes is shown as «۰ بایت» in the Persian interface.
- Accessibility pass: primary buttons and the focus indicator now pass
  WCAG AA in the dark theme (solid accent token, full-opacity outline),
  the light-theme code highlighting palette is complete, and the
  truncation warning uses a theme-aware warning token.
- The detail preview opens as an overlay sheet on narrow windows
  instead of disappearing, and preview images reserve their aspect
  ratio. Decorative loops and accent glows are removed, the last
  Lucide glyphs are replaced with the Neat set, and DESIGN.md records
  the visual direction.

### Added

- The official Clipfind logo is now the single source for the app bundle icon,
  the main/quick window icons and the tray icon. All icon sizes are regenerated
  from that source with their aspect ratio preserved.
- Privacy & Storage now has "Clean orphaned files", "Rebuild search index" and
  "Restore from file…" (pick any `.zip` from disk).
- Tray menu, tooltips and the quick-window title follow the interface language;
  the NSIS installer offers a Persian language selector.
- Compact, high-contrast visual pass inspired by a classic clipboard-manager
  layout: deep navy surfaces, bright blue actions, pill filters, card rows and
  a bottom-centre toast stack. Behaviour and RTL support are unchanged.

## [1.0.6] — 2026-12-08

### Added

- **Persian interface.** Every screen is localised (English ⇄ Persian) with a
  language switch in Settings, and the layout flips to RTL — sidebar, filters,
  detail panel and quick panel included. Persian text uses Vazirmatn; Inter and
  JetBrains Mono carry Latin UI text and code. All four faces are embedded WOFF2
  files, so the app stays offline.
- **Merge.** Select several history entries and merge them into one new item.
- **Paste from the quick panel.** Enter (or the row action) now writes the item
  to the clipboard *and* sends Ctrl+V to the window that was focused before the
  panel opened, instead of only copying.
- **Secret-aware capture.** Payloads that password managers and browsers flag
  with `Clipboard Viewer Ignore`, `ExcludeClipboardContentFromMonitorProcessing`
  or `CanIncludeInClipboardHistory = 0` are never stored or displayed.
- **New C-lens logo** with a regenerated Windows / macOS / iOS / Android icon set.
- **Design preview harness** (`scripts/preview/`): mounts the real UI against a
  mock IPC bridge so the interface can be reviewed in a browser without a Rust
  toolchain. It is not part of the shipped bundle.

### Changed

- **Quieter, higher-contrast visual pass** across the whole interface: one icon
  weight from the Neat Icons stroke / duotone / solid cuts, tighter spacing,
  softer shadows and a calmer accent so list and detail panel read as one surface.
- The FTS index is no longer rewritten by updates that leave `search_text`
  untouched (new migration v2): pinning, favouriting and re-copying no longer
  rebuild the search row.
- The storage quota is enforced every 25 captures instead of waiting for the
  next settings change or restart.
- File capture is capped at 200 paths and the row is marked `truncated` rather
  than silently dropping the rest.

### Fixed

- Oversized clipboard images are rejected from their header (max edge
  16 384 px) before decoding, so one huge bitmap can no longer exhaust memory.
- Restoring a backup caps entry count (100 000), total media bytes (4 GiB) and
  single-entry bytes (512 MiB), so a crafted archive cannot fill the disk.
- Clipboard writes free the global memory block when `GlobalLock` or
  `SetClipboardData` fails, closing a leak on the error paths.
- **The storage sweep can no longer wipe the history.** It now stops as soon as
  a pass frees nothing and runs at most eight passes, and it also reclaims
  orphaned `archive/` folders. Previously, a quota smaller than the database
  file kept deleting the oldest unpinned entries even after the disk had
  stopped shrinking.
- Merging entries respects the same 4 MiB text ceiling as capture, ignores
  duplicate ids and only appears once two mergeable (non-image) rows are
  selected; the toast reports how many entries were actually merged.
- The confirm dialog's *Cancel* button and its close tooltip follow the
  interface language instead of staying English.
- The quick panel re-reads the saved language whenever it opens, so switching
  to Persian in Settings no longer needs a restart.
- Persian search highlighting marks the exact matching characters: the folded
  search view is 1:1 with the original text again (`آب` used to be highlighted
  one letter off).
- Secondary text in both themes now clears WCAG AA (the light theme's muted
  colour is darker and low-alpha text was raised).
- A partially injected Ctrl+V is released on failure, so a failed quick-panel
  paste cannot leave the Ctrl key stuck down.
- `CF_DIBV5` bitfield images decode at the right pixel offset (the 12-byte mask
  block is now only skipped for a plain `BITMAPINFOHEADER`).

## [1.0.5] — 2026-12-07

### Changed

- **Real icon set.** The interface now uses the free tier of
  [Neat Icons](https://neaticons.com) in the **duotone** style (201 icons, free
  for commercial use) through the official `@neaticons/react` package: clipboard
  kinds, the sidebar, search, toasts and the quick panel. No icon files are
  vendored into the repository — see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## [1.0.4] — 2026-12-07

### Changed

- **Visual refresh.** A hand-drawn duotone SVG icon set (24px grid, 1.8px round
  stroke over a 20% filled underlay) replaces the generic glyphs in the history
  list, the sidebar and the quick panel. Each content kind gets its own gradient
  tile with a light top edge and a spring-scaled hover.
- **Motion pass.** Staggered list entrance, animated selection states, a
  breathing empty-state ring, a single light sweep on the primary button, spring
  toasts and a sliding quick panel. Everything is disabled by the “Reduce motion”
  setting and by `prefers-reduced-motion`.
- The media library grid now fits its container at any window width.

### Added

- `docs/` screenshots are now captured from the running app by
  `scripts/capture-screens.ps1`.

## [1.0.3] — 2026-12-07

### Added

- The app now reopens the screen you left last time (Settings, Privacy & Storage
  and Media Library included, not only the history lists).

### Fixed

- The media library grid no longer overflows its container on narrow or
  high-DPI windows: the tiles now size themselves to the available width.

## [1.0.2] — 2026-12-07

Offline hardening: CLIPFIND now installs and runs on a machine that has never
been connected to the internet.

### Changed

- The installer **embeds the Microsoft Edge WebView2 runtime**
  (`webviewInstallMode: offlineInstaller`). Installing no longer downloads
  anything; the setup grows from ~2.3 MB to ~287 MB.

### Added

- `scripts/check-offline.ps1`, also run by CI: the build fails if the project
  gains an HTTP/socket dependency, a network API in TypeScript or Rust, a remote
  origin in the CSP `connect-src`, a telemetry/update plugin, or if the
  installer is switched back to a download-based WebView2 mode.

## [1.0.1] — 2026-12-07

Bug-fix release for startup and window behaviour found while testing the
published 1.0.0 build on a locked-down Windows machine.

### Fixed

- **The app could hang on startup.** `%LOCALAPPDATA%` is not writable on every
  machine (locked-down profile, antivirus, roaming profile). CLIPFIND now probes
  `CLIPFIND_DATA_DIR`, `%LOCALAPPDATA%`, `%APPDATA%`, a `CLIPFIND-data` folder
  next to the executable and `%TEMP%` — each with a 2.5 s watchdog — and uses
  the first writable one.
- **WebView2 could not start at all** on those machines because its profile
  lived in the blocked folder. Both windows are now created in Rust with an
  explicit profile inside the chosen data directory.
- **Closing the window during startup crashed the app.** The close handler read
  the application state before it was managed; it now falls back to the tray
  behaviour instead of panicking.
- **The quick panel (Ctrl+Shift+V) failed to open** when the default WebView2
  profile was unusable. It now reuses the app profile and falls back to an
  opaque window if a transparent one is refused.
- Fatal startup errors are shown in a dialog and every stage is written to
  `clipfind-boot.log` next to the executable, so a silent failure is impossible.

## [1.0.0] — 2026-12-06

First public release. CLIPFIND is a fully offline clipboard history manager for
Windows 10 and 11.

### Added

- **Native clipboard capture** through `AddClipboardFormatListener` on a hidden
  message window: Unicode text, multi-line and very long text, code, images
  (`PNG`, `CF_DIB`, `CF_DIBV5`) and files/folders (`CF_HDROP`).
- **De-duplication** by SHA-256 with usage counting, and an optional "archive a
  copy of copied files" mode with a per-file size limit.
- **SQLite storage** with versioned migrations and an **FTS5** index, including
  Persian/Arabic normalisation (`ي`→`ی`, `ك`→`ک`, ZWNJ, Arabic-Indic digits).
- **Instant search** with prefix matching and in-result highlighting, combined
  with content-type filters, date ranges and sorting.
- **History management**: pin, favourite, multi-select, delete, confirmed
  clear-all, retention by age or item count, storage quota enforcement.
- **Detail panel** with syntax-highlighted code (Prism), image preview with
  dimensions, file list with *Show in Explorer* and full metadata.
- **Copy back** in the original format: text, image (`CF_DIB`) and files
  (`CF_HDROP`).
- **Quick panel** on the global hotkey `Ctrl + Shift + V`, keyboard driven
  (`↑`/`↓`/`Enter`/`Esc`), positioned near the cursor.
- **System tray** with monitoring toggle, quick search, clear history and a real
  *Exit*; closing the window keeps monitoring alive (configurable).
- **Dark and light themes**, frameless custom window chrome, reduced-motion
  support, and `dir="auto"` rendering for right-to-left content.
- **Privacy & Storage screen**: storage breakdown, data location,
  purge-by-age, backup/restore as a single `.zip`, orphan cleanup.
- **Settings** that persist across restarts, a rebindable global hotkey, and
  capture toggles for each content type.
- **Portable mode** via the `CLIPFIND_DATA_DIR` environment variable.
- **Diagnostics**: `clipfind-boot.log` next to the executable and a dialog that
  explains fatal startup errors instead of failing silently.
- 30 Rust tests covering text analysis, hashing, DIB round-trips, migrations,
  de-duplication, Persian search, filters, retention, settings validation, FTS
  triggers and backup/restore.

### Fixed

- **Startup on locked-down machines.** The app no longer assumes
  `%LOCALAPPDATA%` is writable: it probes `CLIPFIND_DATA_DIR`, `%LOCALAPPDATA%`,
  `%APPDATA%`, a folder next to the executable and `%TEMP%` (each with a short
  watchdog) and uses the first that works. WebView2 gets an explicit profile
  directory inside that folder, which fixes “the app does not start” on machines
  where AppData is blocked for unsigned binaries.
- A fatal startup error now shows a dialog with the reason and is written to
  `clipfind-boot.log` next to the executable instead of failing silently.

[Unreleased]: https://github.com/zyron-orion/CLIPFIND/compare/v1.0.10...HEAD
[1.0.10]: https://github.com/zyron-orion/CLIPFIND/compare/v1.0.9...v1.0.10
[1.0.9]: https://github.com/zyron-orion/CLIPFIND/compare/v1.0.8...v1.0.9
[1.0.8]: https://github.com/zyron-orion/CLIPFIND/compare/v1.0.7...v1.0.8
[1.0.7]: https://github.com/zyron-orion/CLIPFIND/compare/v1.0.6...v1.0.7
[1.0.6]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.6
[1.0.5]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.5
[1.0.4]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.4
[1.0.3]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.3
[1.0.2]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.2
[1.0.1]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.1
[1.0.0]: https://github.com/zyron-orion/CLIPFIND/releases/tag/v1.0.0
