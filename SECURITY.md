# Security policy

CLIPFIND is designed to be private by construction: it is a local desktop app
with no network code, no account system and no telemetry. Clipboard history,
images and backups never leave the machine.

## Supported versions

| Version | Supported |
| --- | --- |
| 1.0.x | ✅ |

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Report them privately through GitHub's *Security → Report a vulnerability*
advisory form on this repository. Include:

- affected version and Windows build,
- steps to reproduce,
- impact (data exposure, privilege escalation, crash on malicious clipboard
  content, …).

You can expect an acknowledgement within a few days. Please give the maintainers
a reasonable window to publish a fix before disclosing publicly.

## Scope notes

Useful areas to audit:

- parsing of untrusted clipboard formats (`CF_DIB`, `PNG`, `CF_HDROP`,
  `CF_UNICODETEXT`) — file size caps and bounds checks live in
  `src-tauri/src/images.rs`, `src-tauri/src/clipboard/`,
- path handling for media and backups (`src-tauri/src/storage.rs`,
  `src-tauri/src/backup.rs`),
- the custom `clipmedia://` protocol handler in `src-tauri/src/lib.rs`
  (path traversal is rejected; verify bypasses).

Out of scope: the app being able to read the clipboard (that is its purpose),
denial of service from a local attacker who already controls your session.
