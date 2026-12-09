//! Filesystem layout, size accounting and the cleanup helpers used by the
//! storage/privacy screens.
//!
//! Everything CLIPFIND writes lives under one directory:
//! `%LOCALAPPDATA%\CLIPFIND\`
//!   clipfind.db      SQLite database (WAL files next to it)
//!   media\           original clipboard images (PNG)
//!   media\thumbs\    list thumbnails
//!   archive\         optional copies of copied files
//!   backups\         user-created .zip backups

use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use crate::error::AppResult;

pub const MEDIA_SCHEME: &str = "http://clipmedia.localhost";

#[derive(Debug, Clone)]
pub struct Paths {
    pub data: PathBuf,
    pub media: PathBuf,
    pub thumbs: PathBuf,
    pub archive: PathBuf,
    pub backups: PathBuf,
    pub temp: PathBuf,
    pub db: PathBuf,
}

static PATHS: OnceLock<Paths> = OnceLock::new();

impl Paths {
    pub fn create(data: PathBuf) -> AppResult<Self> {
        let paths = Paths {
            media: data.join("media"),
            thumbs: data.join("media").join("thumbs"),
            archive: data.join("archive"),
            backups: data.join("backups"),
            temp: data.join("temp"),
            db: data.join("clipfind.db"),
            data,
        };
        for dir in [
            &paths.data,
            &paths.media,
            &paths.thumbs,
            &paths.archive,
            &paths.backups,
            &paths.temp,
        ] {
            create_dir_resilient(dir)?;
        }
        Ok(paths)
    }
}

/// Create a directory, retrying briefly.
///
/// Real-time antivirus and backup agents sometimes hold a freshly created
/// folder for a moment; a single `create_dir_all` would then fail with
/// "Access is denied" and the app would refuse to start.
fn create_dir_resilient(dir: &Path) -> AppResult<()> {
    let mut last_error = None;
    for attempt in 0..6 {
        match std::fs::create_dir_all(dir) {
            Ok(()) => return Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => return Ok(()),
            Err(error) => {
                last_error = Some(error);
                std::thread::sleep(std::time::Duration::from_millis(60 * (attempt + 1)));
            }
        }
    }
    match last_error {
        Some(error) => Err(crate::error::AppError::Other(format!(
            "could not create {}: {error}",
            dir.display()
        ))),
        None => Err(crate::error::AppError::Other(format!(
            "could not create {}",
            dir.display()
        ))),
    }
}

/// Installed once during `setup`.
pub fn init(paths: Paths) {
    let _ = PATHS.set(paths);
}

pub fn paths() -> &'static Paths {
    PATHS
        .get()
        .expect("storage paths initialised during app setup")
}

pub fn media_url(file: &str) -> String {
    format!("{MEDIA_SCHEME}/media/{}", url_encode(file))
}

pub fn thumb_url(file: &str) -> String {
    format!("{MEDIA_SCHEME}/thumbs/{}", url_encode(file))
}

fn url_encode(value: &str) -> String {
    value
        .bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (byte as char).to_string()
            }
            _ => format!("%{byte:02X}"),
        })
        .collect()
}

pub fn file_bytes(path: &Path) -> u64 {
    std::fs::metadata(path).map(|m| m.len()).unwrap_or(0)
}

/// Recursive size of a directory, ignoring the errors a locked file produces.
pub fn dir_bytes(path: &Path) -> u64 {
    let mut total = 0u64;
    let Ok(entries) = std::fs::read_dir(path) else {
        return 0;
    };
    for entry in entries.flatten() {
        let meta = match entry.metadata() {
            Ok(meta) => meta,
            Err(_) => continue,
        };
        if meta.is_dir() {
            total += dir_bytes(&entry.path());
        } else {
            total += meta.len();
        }
    }
    total
}

/// Total size of media files referenced by name (relative to the media dir).
pub fn total_file_bytes(names: &[String]) -> i64 {
    let media = &paths().media;
    names
        .iter()
        .map(|name| file_bytes(&media.join(name)) as i64)
        .sum()
}

pub fn delete_media_files(names: &[String]) -> i64 {
    let paths = paths();
    let mut freed = 0i64;
    for name in names {
        // Only ever delete inside media/ or thumbs/, never an absolute path
        // from the database. The same name is used for both files.
        for base in [&paths.media, &paths.thumbs] {
            let candidate = base.join(name);
            if !candidate.starts_with(base) {
                continue;
            }
            freed += file_bytes(&candidate) as i64;
            let _ = std::fs::remove_file(candidate);
        }
    }
    freed
}

/// Remove media files that no clip references anymore.
pub fn clean_orphans(db: &crate::db::Db) -> AppResult<i64> {
    let referenced: std::collections::HashSet<String> = db
        .with(|conn| crate::db::queries::all_media_files(conn))?
        .into_iter()
        .collect();
    let mut freed = 0i64;
    for dir in [&paths().media, &paths().thumbs] {
        let Ok(entries) = std::fs::read_dir(dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if entry.path().is_file() && !referenced.contains(&name) {
                freed += file_bytes(&entry.path()) as i64;
                let _ = std::fs::remove_file(entry.path());
            }
        }
    }

    // `archive/<content hash>/` folders belong to a clip only while that hash is
    // in the history. Without this sweep the quota could never go down once
    // file archiving had been used.
    let hashes: std::collections::HashSet<String> = db
        .with(|conn| crate::db::queries::all_hashes(conn))?
        .into_iter()
        .collect();
    let archive = &paths().archive;
    if let Ok(entries) = std::fs::read_dir(archive) {
        for entry in entries.flatten() {
            if !entry.path().is_dir() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_string();
            if hashes.contains(&name) {
                continue;
            }
            freed += dir_bytes(&entry.path()) as i64;
            let _ = std::fs::remove_dir_all(entry.path());
        }
    }
    Ok(freed)
}

fn used_bytes() -> i64 {
    let paths = paths();
    (file_bytes(&paths.db) + dir_bytes(&paths.media) + dir_bytes(&paths.archive)) as i64
}

/// Keep total storage under the configured quota by deleting the oldest
/// unpinned, non-favorite entries (and their media and archived copies).
///
/// Deleting rows does not shrink `clipfind.db` by itself, so the loop stops as
/// soon as a pass reclaims nothing and never runs more than [`MAX_PASSES`]
/// times: a quota smaller than the database file must not wipe the history.
pub fn enforce_storage_limit(db: &crate::db::Db, limit_mb: i64) -> AppResult<u32> {
    const MAX_PASSES: u32 = 8;
    if limit_mb <= 0 {
        return Ok(0);
    }
    let limit = limit_mb.saturating_mul(1024 * 1024);
    let mut removed = 0u32;
    let mut total = used_bytes();
    for _ in 0..MAX_PASSES {
        if total <= limit {
            break;
        }
        let ids: Vec<i64> = db.with(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id FROM clips WHERE pinned = 0 AND favorite = 0
                 ORDER BY created_at ASC LIMIT 40",
            )?;
            let rows = stmt.query_map([], |row| row.get(0))?;
            Ok(rows.collect::<Result<Vec<i64>, _>>()?)
        })?;
        if ids.is_empty() {
            break;
        }
        let (count, files) = db.with(|conn| crate::db::queries::delete_ids(conn, &ids))?;
        if count == 0 {
            break;
        }
        delete_media_files(&files);
        let _ = clean_orphans(db);
        removed += count;
        let after = used_bytes();
        if after >= total {
            break;
        }
        total = after;
    }
    Ok(removed)
}

/// Decode a percent-encoded path segment produced by `url_encode`.
pub fn url_decode(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' && index + 2 < bytes.len() {
            if let Ok(byte) = u8::from_str_radix(&value[index + 1..index + 3], 16) {
                out.push(byte);
                index += 3;
                continue;
            }
        }
        out.push(bytes[index]);
        index += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

#[cfg(windows)]
pub fn free_disk_bytes(path: &Path) -> u64 {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut free = 0u64;
    unsafe {
        let ok = GetDiskFreeSpaceExW(
            wide.as_ptr(),
            &mut free,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        );
        if ok != 0 {
            free
        } else {
            0
        }
    }
}

#[cfg(not(windows))]
pub fn free_disk_bytes(_path: &Path) -> u64 {
    0
}

/// Human readable size, used in emails/toasts on the Rust side.
pub fn human_size(bytes: u64) -> String {
    const UNITS: [&str; 5] = ["B", "KB", "MB", "GB", "TB"];
    let mut value = bytes as f64;
    let mut unit = 0;
    while value >= 1024.0 && unit < UNITS.len() - 1 {
        value /= 1024.0;
        unit += 1;
    }
    if unit == 0 {
        format!("{bytes} B")
    } else {
        format!("{value:.1} {}", UNITS[unit])
    }
}
