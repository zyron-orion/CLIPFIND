"""Print CLIPFIND database contents (used by scripts/e2e-capture.ps1)."""

import os
import sqlite3
import sys

# Windows consoles default to cp1252; Persian previews must not crash the dump.
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

path = os.environ.get("CLIPFIND_DATA_DIR") or os.path.join(
    os.environ["LOCALAPPDATA"], "CLIPFIND"
)
path = os.path.join(path, "clipfind.db")
if not os.path.exists(path):
    print("database missing:", path)
    sys.exit(1)

connection = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
try:
    rows = list(
        connection.execute(
            "SELECT id, kind, language, byte_size, width, height, image_file, paths, preview FROM clips ORDER BY id"
        )
    )
except sqlite3.Error as error:
    print("query failed:", error)
    sys.exit(1)

for row in rows:
    clip_id, kind, language, size, width, height, image_file, paths, preview = row
    preview = (preview or "").replace("\n", " ")[:48]
    extra = image_file or paths or ""
    print(f"#{clip_id} {kind:<6} lang={language or '-':<10} size={size:<7} dims={width or '-'}x{height or '-'} {extra[:60]!r} {preview!r}")

print("TOTAL", len(rows))
try:
    print("FTS", list(connection.execute("SELECT count(*) FROM clips_fts"))[0][0])
    print("SETTINGS", list(connection.execute("SELECT key FROM settings")))
except sqlite3.Error as error:
    print("fts/settings error:", error)
