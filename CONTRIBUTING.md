# Contributing to CLIPFIND

Thanks for taking the time to help. This project is a real desktop app, so the
bar is “it works on a clean Windows machine”, not “it looks right in a mock”.

## Ground rules

- **Offline first.** No network calls, no analytics, no accounts. PRs that add
  telemetry or remote services are rejected.
- **Keyboard first, mouse friendly.** Every action must be reachable by keyboard.
- **Both themes.** Any UI change must look correct in dark *and* light.
- **No half-wired buttons.** If a control cannot work, it must not ship.

## Development setup

Requirements: Windows 10/11 x64, Node.js 18+, Rust stable and Visual Studio Build
Tools with the *Desktop development with C++* workload.

```bash
npm install
npm run app:dev        # Tauri window with hot reload
npm run typecheck      # strict TypeScript
npm run build          # production frontend bundle
cd src-tauri && cargo test
```

`cargo` embeds the frontend at compile time, so run `npm run build` at least once
before `cargo test` / `cargo build` on a fresh clone.

### Design review without WebView2

The UI can be inspected in a normal browser with a mocked IPC layer:

```bash
npm run build
node scripts/preview/build-preview.mjs
node scripts/preview/serve.mjs 4173   # http://127.0.0.1:4173/
```

## Before opening a pull request

1. `npm run typecheck` — no errors.
2. `cd src-tauri && cargo test` — all tests pass.
3. Manually verify the flow you touched in the running app (`npm run app:dev`):
   copy text/code/an image/some files, search, filter, pin, copy back.
4. Keep the diff focused; avoid drive-by refactors and reformatting.

## Commit messages

Short imperative subject, optional body explaining *why*:

```
fix: keep the quick panel above fullscreen apps

Windows loses always-on-top after a fullscreen window closes, so the panel is
raised again every time it is shown.
```

Prefixes: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`.

## Code layout

| Path | Responsibility |
| --- | --- |
| `src-tauri/src/clipboard/` | Win32 listener, reader, writer and the capture pipeline |
| `src-tauri/src/db/` | connection, migrations, all SQL |
| `src-tauri/src/commands.rs` | the only API surface exposed to the UI |
| `src/` | React + TypeScript UI (never touches the OS directly) |

The UI talks to Rust only through typed commands and events; keep it that way.

## Reporting bugs

Use the issue template and include:

- CLIPFIND version (Settings → About)
- Windows build (`winver`)
- the contents of `clipfind-boot.log` next to the executable, if startup failed
- exact reproduction steps

For security issues, see [SECURITY.md](SECURITY.md) instead of opening a public
issue.
