<p align="center">
  <b>English</b> · <a href="README.fa.md">فارسی</a>
</p>

# CLIPFIND

[![CI](https://github.com/zyron-orion/CLIPFIND/actions/workflows/ci.yml/badge.svg)](https://github.com/zyron-orion/CLIPFIND/actions/workflows/ci.yml)
[![Release](https://github.com/zyron-orion/CLIPFIND/actions/workflows/release.yml/badge.svg)](https://github.com/zyron-orion/CLIPFIND/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3ddc84.svg)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6.svg)

A fast, fully offline clipboard history manager for **Windows 10 & 11**.
Copy text, code, images or files anywhere — CLIPFIND keeps them searchable and one
keystroke away.

## Download

Grab the latest build from the [**Releases**](../../releases/latest) page:

| File | What it is |
| --- | --- |
| `CLIPFIND_x.y.z_x64-setup.exe` | **Offline installer (~287 MB)** — embeds the WebView2 runtime, so installation works on a machine with no internet at all |
| `CLIPFIND_x.y.z_x64-online-setup.exe` | Small installer (~2.3 MB) — downloads WebView2 during install *only if* it is missing |
| `CLIPFIND_vx.y.z_portable.zip` | Portable (~3 MB): unzip anywhere and run `CLIPFIND.exe` (needs WebView2, which Windows 10/11 ships) |
| `CLIPFIND_vx.y.z_x86-setup.exe` | **32-bit offline installer (~287 MB)** — same embedded WebView2 build for 32-bit Windows 10/11 PCs |
| `CLIPFIND_vx.y.z_x86-online-setup.exe` | 32-bit small installer (~2.3 MB) |
| `CLIPFIND_vx.y.z_x86_portable.zip` | 32-bit portable (~3 MB) |

Requires Windows 10/11 x64 or x86 (32-bit). The build is not code-signed, so SmartScreen may ask
you to confirm the first run.

## Offline by design

CLIPFIND works offline. The one exception is the manual update check in
Settings, described below.

- **No network code.** The Rust backend has no HTTP client and no socket code
  (`reqwest`/`hyper` are not even in the build graph), and the React code calls
  no `fetch`/`WebSocket`/`XMLHttpRequest`.
- **The webview is locked down.** The CSP `connect-src` allows only the local IPC
  bridge, so even a compromised page could not phone home.
- **No telemetry, analytics, crash reporting, account or update checker.**
- **Manual update check.** The About section in Settings has a Check for
  updates button. It is the only network use in the app, it runs only when
  you click it, and it only asks the GitHub API for the latest release.
  Nothing downloads automatically.
- **The installer embeds WebView2**, so a machine that has never been online can
  be set up from the setup file alone. That is why the offline installer is
  ~287 MB instead of ~2 MB; the `-online-setup.exe` variant exists for people who
  do not need that guarantee.
- **The portable zip stays small** and needs WebView2 already present — every
  Windows 10/11 install ships it. For an offline machine without it, use the
  offline installer instead.

`scripts/check-offline.ps1` enforces these rules in CI: adding a network call anywhere except the manual update check, a
remote CSP origin or a download-based WebView2 install mode fails the build.

![CLIPFIND — clipboard history with the code detail panel](docs/screen-history.png)

## Screenshots

| Media library | Privacy & storage |
| --- | --- |
| ![Media library](docs/screen-media.png) | ![Privacy and storage](docs/screen-privacy.png) |

| Settings | Quick panel (`Ctrl + Shift + V`) |
| --- | --- |
| ![Settings](docs/screen-settings.png) | ![Quick panel](docs/screen-quick.png) |

**Light theme**

![Light theme](docs/app-light.png)

---

## What it does

| Area | Details |
| --- | --- |
| **Capture** | Native `AddClipboardFormatListener` — text (Unicode, multi-line, very long), code, images (`PNG` / `CF_DIB`), files & folders (`CF_HDROP`). Identical content is de-duplicated by SHA-256 instead of piling up. |
| **History** | Newest-first list with pinned items on top, content-type filters, date ranges, sorting (newest / oldest / largest), pin, favourite, multi-select, merge selected entries into one, single & bulk delete, confirmed clear-all, comfortable/compact density. |
| **Search** | SQLite **FTS5** full-text search with prefix matching, Persian/Arabic letter normalisation (`ي`→`ی`, `ك`→`ک`, ZWNJ, Arabic-Indic digits) and results that stream in while you type. |
| **Detail panel** | Syntax-highlighted code, full text, image preview with dimensions, file list with *Show in Explorer*, metadata (type, copied, usage count, size). |
| **Copy back** | One click restores the original format: text, image (`CF_DIB` — pastes into Paint, Word, Photoshop) or files (`CF_HDROP` — pastes into Explorer). |
| **Quick panel** | Global hotkey `Ctrl + Shift + V` opens a compact always-on-top panel: `↑`/`↓` to move, `Enter` to paste straight into the window you came from, `Esc` to close. Works while another app is focused. |
| **Tray** | Closing the window keeps monitoring alive in the system tray; *Exit CLIPFIND* really quits and stops the listener. |
| **Privacy** | 100 % local SQLite + local media folder, no account, no network code, no telemetry. Storage usage, retention limits, purge and backup/restore live in **Privacy & Storage**. |
| **Language** | English ⇄ Persian switch in Settings. Choosing Persian flips the whole layout to RTL (sidebar, filters, detail panel, quick panel) and renders text in Vazirmatn; code and file paths stay LTR. |
| **Looks** | Dark (default) and light themes, blue accent, frameless custom chrome, Neat Icons stroke/duotone/solid glyphs on gradient tiles, spring micro-interactions, keyboard-first flows, reduced-motion support, and bundled Inter / JetBrains Mono / Vazirmatn faces — no web font is ever fetched. |

## Quick start

1. Run `CLIPFIND_1.0.10_x64-setup.exe` from the [latest release](https://github.com/zyron-orion/CLIPFIND/releases/latest) (per-user install, no admin prompt), or
   use the portable `CLIPFIND.exe` together with `WebView2Loader.dll`.
2. Copy anything, anywhere. It appears in the history instantly.
3. Press `Ctrl + Shift + V` from any application to paste something old.
4. Right-click the tray icon for *Open*, *Quick search*, *Monitor clipboard*, *Clear history* and *Exit*.

## Architecture

```
src-tauri/                 Rust — system + storage
  src/clipboard/win.rs     Win32 clipboard listener, reader and writer (raw windows-sys)
  src/clipboard/mod.rs     capture pipeline, de-duplication, optional file archiving, copy-back
  src/db/mod.rs            connection, versioned migrations, settings persistence
  src/db/queries.rs        all SQL (FTS5 search, filters, pruning, stats)
  src/backup.rs            zip backups (SQLite online backup API) + guarded restore
  src/commands.rs          the only API surface exposed to the UI
  src/storage.rs           paths, size accounting, quotas, orphan cleanup
  src/text.rs              Persian normalisation, code detection, previews
  src/images.rs            DIB ↔ RGBA, PNG persistence, thumbnails
  src/tray.rs, src/ui.rs   tray menu, global hotkey, window behaviour
  tests/core.rs            integration tests (db, search, retention, backup)

src/                       React + TypeScript
  lib/api.ts               typed wrappers around Tauri commands/events
  store/appStore.ts        zustand store (query state, history, settings, toasts)
  components/              shell, history list, detail panel, settings, privacy, media
  quick/                   the Ctrl + Shift + V panel

scripts/                   dev/QA tooling (E2E capture test, screenshots, preview harness)
```

The UI never touches the OS or the database directly: everything goes through
typed commands, and Rust emits events (`clip:new`, `stats:changed`,
`monitor:changed`, …) so both windows stay in sync.

## Data locations

Everything lives in one folder, normally `%LOCALAPPDATA%\CLIPFIND`:

```
clipfind.db          SQLite database (WAL)
media/               original clipboard images (PNG) + thumbnails
archive/             optional copies of copied files (off by default)
backups/             .zip backups created in Privacy & Storage
webview2/            WebView2 profile for the UI
```

If that location is not writable — locked-down machine, antivirus, roaming
profile, portable use — CLIPFIND probes these in order and uses the first one
that works:

1. `CLIPFIND_DATA_DIR` (explicit, portable mode)
2. `%LOCALAPPDATA%\CLIPFIND`
3. `%APPDATA%\CLIPFIND`
4. `CLIPFIND-data` next to `CLIPFIND.exe`
5. `%TEMP%\CLIPFIND`

The chosen path is printed in `clipfind-boot.log` next to the executable.

Deleting that folder removes every trace of the app. There is no cloud, no
account and no network code.

**Portable mode:** set the environment variable `CLIPFIND_DATA_DIR` to a folder
(e.g. next to the executable on a USB stick) and the database, media and backups
are kept there instead of `%LOCALAPPDATA%`.

**If the app does not open** run it once and read `clipfind-boot.log` next to
`CLIPFIND.exe`: it lists every startup stage and the data directory that was
chosen. A fatal error also appears in a dialog. The most common cause is a
missing/blocked Microsoft Edge **WebView2** runtime — install it from
<https://developer.microsoft.com/microsoft-edge/webview2/> (the installer does
this automatically).

## Requirements

* Windows 10/11 x64 — the WebView2 runtime is present on both by default.
* Node.js 18+ and npm for the frontend.
* Rust stable + **Visual Studio Build Tools** with the *Desktop development with C++*
  workload (the standard Tauri Windows toolchain).

## Development

```bash
npm install
npm run app:dev        # Tauri dev window with hot reload
```

Design QA without launching WebView2 (useful on CI):

```bash
npm run build
node scripts/preview/build-preview.mjs
node scripts/preview/serve.mjs 4173   # http://127.0.0.1:4173/
```

The preview serves the production bundle with a mocked Tauri IPC layer
(`scripts/preview/mock-tauri.js`) so layout and both themes can be inspected in a
plain browser.

## Build

```bash
npm run app:build      # release build + NSIS installer
```

Artifacts (default cargo target dir):

* `src-tauri/target/release/clipfind.exe` — portable executable
* `src-tauri/target/release/bundle/nsis/CLIPFIND_<version>_x64-setup.exe` — installer

`npm run app:build` also copies the shippable files into `release/` when run on
this repository's build setup; that folder is **git-ignored** on purpose —
binaries belong on the Releases page, not in git history.

The prebuilt artifacts shipped in `release/` were produced with the GNU
(`x86_64-pc-windows-gnu`) toolchain, which links `WebView2Loader.dll`
dynamically. That DLL is bundled by the installer and must sit next to
`CLIPFIND.exe` for the portable build. MSVC builds link the loader statically and
need no extra DLL.

## Releasing

Two supported paths:

**A. GitHub Actions (recommended).** CI builds with MSVC on `windows-latest` and
publishes a draft release:

```bash
git tag v1.0.1
git push origin v1.0.1
```

The [release workflow](.github/workflows/release.yml) attaches the NSIS installer
and a portable `.zip`, then you review the draft and publish it.

**B. Locally.** Build, pack the files that go on the release page, publish:

```powershell
npm run app:build
pwsh -File scripts/make-release.ps1 -Version 1.0.1
gh release create v1.0.1 .\dist-release\* --title "CLIPFIND 1.0.1" --notes-file CHANGELOG.md --draft
```

Both paths expect the version in `package.json`, `src-tauri/Cargo.toml` and
`src-tauri/tauri.conf.json` to match the tag; bump all three together.

## Tests

```bash
cd src-tauri
cargo test             # 30 tests: text analysis, hashing, DIB round-trip,
                       # migrations, dedupe, Persian search, filters, retention,
                       # settings validation, FTS triggers, backup round-trip
npm run typecheck      # strict TypeScript
```

End-to-end clipboard checks against a built binary (real Windows clipboard):

```bash
# capture: text, Persian text, code, files and an image -> prints the DB rows
powershell -ExecutionPolicy Bypass -File scripts/e2e-capture.ps1 -Exe release\CLIPFIND.exe

# write-back: put text / a file list / a bitmap back on the clipboard
cargo run --release --example clipboard_roundtrip -- text
cargo run --release --example clipboard_roundtrip -- files C:\path\to\file.zip
cargo run --release --example clipboard_roundtrip -- dib docs\demo-lake.png
```

## Keyboard

| Shortcut | Action |
| --- | --- |
| `Ctrl + Shift + V` | Open / close the quick panel (anywhere in Windows) |
| `/` or `Ctrl + K` | Focus search |
| `↑` / `↓` | Move through history |
| `Enter` | Copy the selected item |
| `P` / `F` | Pin / favourite the selected item |
| `Delete` | Delete the selected item (asks first) |
| `Esc` | Close the quick panel / clear search |

## Honest limitations (v1.0)

* Windows-only by design; macOS and Linux are not wired up.
* Copying files stores **paths** by default. The optional archive copies files
  into the app folder (size limited, off by default) so a history entry survives
  when the source file moves.
* The global hotkey is a normal registered hotkey: if another application owns
  `Ctrl + Shift + V`, registration fails and Settings shows the exact error so
  you can pick another combination.
* The prebuilt binaries in `release/` were compiled with MinGW-w64 (GCC) because
  the build machine had no MSVC toolchain. They work, but an MSVC build is the
  recommended path for distribution (smaller, statically linked WebView2 loader,
  code-signed).
* No clipboard sync, no accounts, no AI — intentional for v1.
* The app does not start with Windows automatically (by design); launch it manually.

## Design notes

The interaction language borrows widely from the current desktop/web design
scene — spring easings, short staggered entrances, hover lift, glassy light
edges — and every animation is short, purposeful and switchable.

Icons come from the **free tier of [Neat Icons](https://neaticons.com)**
(duotone style, 201 icons, free for commercial use) and are consumed through the
official `@neaticons/react` package — the SVG files are never copied into this
repository, so the set is not redistributed. Details and terms:
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Inspiration: godly.website, motionin.design, neaticons.com, wonderlist.design,
landdding.com, theinternetdesigns.com, cta.gallery, modulify.ai.


## Contributing

Issues and pull requests are welcome — please read
[CONTRIBUTING.md](CONTRIBUTING.md) first. Security problems go through
[SECURITY.md](SECURITY.md), never a public issue.

The project keeps one hard rule: **everything stays local**. No accounts, no
cloud sync, no telemetry.

## License

[MIT](LICENSE) © 2026 CLIPFIND contributors. The bundled
[`WebView2Loader.dll`](vendor/webview2/README.md) is Microsoft's redistributable
WebView2 loader.

---

`#clipboard` `#clipboard-manager` `#tauri` `#rust` `#react` `#typescript`
`#sqlite` `#fts5` `#windows` `#windows10` `#windows11` `#offline` `#offline-first`
`#privacy` `#no-telemetry` `#portable` `#desktop-app` `#productivity`

## راهنمای فارسی

نسخهٔ کامل و فارسی همین مستندات در فایل [README.fa.md](README.fa.md) قرار دارد:
نصب و اجرا، قابلیت‌ها، محل داده‌ها، میان‌برها، آفلاین‌بودن و محدودیت‌ها.
