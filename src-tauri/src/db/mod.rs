//! SQLite storage: connection handling, versioned migrations and the query
//! layer. A single connection behind a mutex is more than enough for a local
//! clipboard history and keeps writes serialised (important for FTS triggers).

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use rusqlite::Connection;

use crate::error::{AppError, AppResult};
use crate::settings::Settings;

pub mod queries;

/// Ordered migration scripts. Index + 1 is the resulting `user_version`, so a
/// future release appends here and old databases upgrade in place.
const MIGRATIONS: &[&str] = &[
    // v1 — initial schema
    r#"
    CREATE TABLE IF NOT EXISTS clips (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        kind         TEXT    NOT NULL,
        hash         TEXT    NOT NULL UNIQUE,
        content      TEXT,
        search_text  TEXT    NOT NULL DEFAULT '',
        preview      TEXT    NOT NULL DEFAULT '',
        language     TEXT,
        paths        TEXT,
        archive_map  TEXT,
        image_file   TEXT,
        thumb_file   TEXT,
        width        INTEGER,
        height       INTEGER,
        byte_size    INTEGER NOT NULL DEFAULT 0,
        char_count   INTEGER,
        truncated    INTEGER NOT NULL DEFAULT 0,
        pinned       INTEGER NOT NULL DEFAULT 0,
        favorite     INTEGER NOT NULL DEFAULT 0,
        copy_count   INTEGER NOT NULL DEFAULT 1,
        created_at   INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL,
        last_used_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS clips_created_idx ON clips(created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS clips_kind_idx    ON clips(kind, created_at DESC);
    CREATE INDEX IF NOT EXISTS clips_pinned_idx  ON clips(pinned, created_at DESC);
    CREATE INDEX IF NOT EXISTS clips_fav_idx     ON clips(favorite, created_at DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS clips_fts USING fts5(
        search_text,
        content='clips',
        content_rowid='id',
        tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TRIGGER IF NOT EXISTS clips_ai AFTER INSERT ON clips BEGIN
        INSERT INTO clips_fts(rowid, search_text) VALUES (new.id, new.search_text);
    END;
    CREATE TRIGGER IF NOT EXISTS clips_ad AFTER DELETE ON clips BEGIN
        INSERT INTO clips_fts(clips_fts, rowid, search_text) VALUES ('delete', old.id, old.search_text);
    END;
    CREATE TRIGGER IF NOT EXISTS clips_au AFTER UPDATE ON clips BEGIN
        INSERT INTO clips_fts(clips_fts, rowid, search_text) VALUES ('delete', old.id, old.search_text);
        INSERT INTO clips_fts(rowid, search_text) VALUES (new.id, new.search_text);
    END;

    CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );
    "#,
    // v2 - reindex only when the searchable text really changes. Without the
    // WHEN clause every pin/favourite/usage update rewrites the FTS row.
    r#"
    DROP TRIGGER IF EXISTS clips_au;
    CREATE TRIGGER clips_au AFTER UPDATE ON clips
    WHEN old.search_text IS NOT new.search_text
    BEGIN
        INSERT INTO clips_fts(clips_fts, rowid, search_text) VALUES ('delete', old.id, old.search_text);
        INSERT INTO clips_fts(rowid, search_text) VALUES (new.id, new.search_text);
    END;
    "#,
];

pub struct Db {
    conn: Mutex<Connection>,
    pub path: PathBuf,
}

impl Db {
    pub fn open(path: &Path) -> AppResult<Self> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let conn = Self::connect(path)?;
        Ok(Self {
            conn: Mutex::new(conn),
            path: path.to_path_buf(),
        })
    }

    fn connect(path: &Path) -> AppResult<Connection> {
        let conn = Connection::open(path)?;
        conn.busy_timeout(Duration::from_secs(5))?;
        conn.execute_batch(
            "PRAGMA journal_mode=WAL;
             PRAGMA synchronous=NORMAL;
             PRAGMA foreign_keys=ON;
             PRAGMA temp_store=MEMORY;",
        )?;
        Self::migrate(&conn)?;
        Ok(conn)
    }

    fn migrate(conn: &Connection) -> AppResult<()> {
        let current: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
        for (index, sql) in MIGRATIONS.iter().enumerate() {
            let target = index as i64 + 1;
            if current < target {
                conn.execute_batch(sql)?;
                conn.pragma_update(None, "user_version", target)?;
            }
        }
        Ok(())
    }

    /// Run a closure with the connection. All DB work funnels through here.
    pub fn with<T>(&self, f: impl FnOnce(&Connection) -> AppResult<T>) -> AppResult<T> {
        let guard = self
            .conn
            .lock()
            .map_err(|_| AppError::Other("database lock poisoned".into()))?;
        f(&guard)
    }

    /// Replace the open connection, e.g. after restoring a backup file.
    pub fn reopen(&self) -> AppResult<()> {
        let mut guard = self
            .conn
            .lock()
            .map_err(|_| AppError::Other("database lock poisoned".into()))?;
        *guard = Self::connect(&self.path)?;
        Ok(())
    }

    /// Consistent copy of the database using SQLite's online backup API.
    pub fn snapshot_to(&self, dest: &Path) -> AppResult<()> {
        let guard = self
            .conn
            .lock()
            .map_err(|_| AppError::Other("database lock poisoned".into()))?;
        if dest.exists() {
            std::fs::remove_file(dest)?;
        }
        let mut target = Connection::open(dest)?;
        let backup = rusqlite::backup::Backup::new(&guard, &mut target)?;
        backup.run_to_completion(128, Duration::from_millis(5), None)?;
        Ok(())
    }

    /// Replace the database file on disk with `replacement` and reopen.
    /// The live connection is dropped first (Windows locks open files), so the
    /// swap is safe even though the app keeps running.
    pub fn swap_database(&self, replacement: &Path) -> AppResult<()> {
        let mut guard = self
            .conn
            .lock()
            .map_err(|_| AppError::Other("database lock poisoned".into()))?;

        let placeholder = Connection::open_in_memory()?;
        let old = std::mem::replace(&mut *guard, placeholder);
        drop(old);

        for suffix in ["-wal", "-shm"] {
            let side = PathBuf::from(format!("{}{}", self.path.to_string_lossy(), suffix));
            let _ = std::fs::remove_file(side);
        }
        if self.path.exists() {
            std::fs::remove_file(&self.path)?;
        }
        std::fs::copy(replacement, &self.path)?;
        *guard = Self::connect(&self.path)?;
        Ok(())
    }

    pub fn quick_check(&self) -> AppResult<String> {
        self.with(|conn| {
            let result: String = conn.query_row("PRAGMA quick_check", [], |row| row.get(0))?;
            Ok(result)
        })
    }

    pub fn load_settings(&self) -> AppResult<Settings> {
        self.with(|conn| {
            let raw: Option<String> = conn
                .query_row(
                    "SELECT value FROM settings WHERE key = ?1",
                    [crate::settings::SETTINGS_KEY],
                    |row| row.get(0),
                )
                .ok();
            let settings = raw
                .and_then(|json| serde_json::from_str::<Settings>(&json).ok())
                .unwrap_or_default();
            Ok(settings.validate())
        })
    }

    pub fn save_settings(&self, settings: &Settings) -> AppResult<()> {
        let json = serde_json::to_string(settings)?;
        self.with(|conn| {
            conn.execute(
                "INSERT INTO settings(key, value) VALUES(?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                rusqlite::params![crate::settings::SETTINGS_KEY, json],
            )?;
            Ok(())
        })
    }
}
