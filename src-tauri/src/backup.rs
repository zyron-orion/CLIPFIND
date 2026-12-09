//! Backup and restore.
//!
//! A backup is a single .zip containing a consistent SQLite snapshot, the media
//! files it references and a manifest. Restoring swaps the database atomically
//! and reopens it, keeping a safety copy of the previous database.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::db::{queries, Db};
use crate::error::{AppError, AppResult};
use crate::models::{BackupInfo, RestoreReport};
use crate::settings::now_ms;
use crate::storage;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Manifest {
    app: String,
    version: u32,
    created_at: i64,
    items: i64,
    media_files: Vec<String>,
    #[serde(default)]
    thumb_files: Vec<String>,
    #[serde(default)]
    archive_folders: Vec<String>,
}

fn zip_options() -> zip::write::SimpleFileOptions {
    zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o644)
}

/// Add a folder tree under `prefix` so archived copies survive a backup.
fn add_dir_to_zip(
    zip: &mut zip::ZipWriter<std::fs::File>,
    dir: &Path,
    prefix: &str,
) -> AppResult<()> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Ok(());
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if path.is_dir() {
            add_dir_to_zip(zip, &path, &format!("{prefix}{name}/"))?;
        } else if path.is_file() {
            zip.start_file(format!("{prefix}{name}"), zip_options())?;
            let mut handle = std::fs::File::open(&path)?;
            let mut buffer = Vec::new();
            handle.read_to_end(&mut buffer)?;
            zip.write_all(&buffer)?;
        }
    }
    Ok(())
}

fn timestamp_label() -> String {
    chrono::Local::now().format("%Y-%m-%d_%H-%M-%S").to_string()
}

pub fn create_backup(db: &Db, items: i64, label: Option<&str>) -> AppResult<BackupInfo> {
    let paths = storage::paths();
    let media_files = db.with(|conn| queries::all_media_files(conn))?;

    let stamp = timestamp_label();
    let name = match label {
        Some(label) if !label.is_empty() => format!("{label}-{stamp}.zip"),
        _ => format!("clipfind-{stamp}.zip"),
    };
    let target = paths.backups.join(&name);

    // Consistent database snapshot first, then zip it with the media files.
    let snapshot = paths.temp.join("backup-snapshot.db");
    db.snapshot_to(&snapshot)?;

    let thumb_files: Vec<String> = media_files
        .iter()
        .filter(|name| paths.thumbs.join(name).is_file())
        .cloned()
        .collect();
    let hashes = db.with(|conn| queries::all_hashes(conn))?;
    let archive_folders: Vec<String> = hashes
        .into_iter()
        .filter(|hash| paths.archive.join(hash).is_dir())
        .collect();

    let manifest = Manifest {
        app: "CLIPFIND".into(),
        version: 2,
        created_at: now_ms(),
        items,
        media_files: media_files.clone(),
        thumb_files,
        archive_folders,
    };
    let manifest_json = serde_json::to_vec_pretty(&manifest)?;

    let file = std::fs::File::create(&target)?;
    let mut zip = zip::ZipWriter::new(file);
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o644);

    zip.start_file("manifest.json", options)?;
    zip.write_all(&manifest_json)?;

    zip.start_file("clipfind.db", options)?;
    let mut db_bytes = Vec::new();
    std::fs::File::open(&snapshot)?.read_to_end(&mut db_bytes)?;
    zip.write_all(&db_bytes)?;

    for name in &media_files {
        let source = paths.media.join(name);
        if !source.is_file() {
            continue;
        }
        let Ok(mut handle) = std::fs::File::open(&source) else {
            continue;
        };
        zip.start_file(format!("media/{name}"), options)?;
        let mut buffer = Vec::new();
        handle.read_to_end(&mut buffer)?;
        zip.write_all(&buffer)?;
    }

    // Thumbnails live beside media, not in media/ itself.
    for name in &manifest.thumb_files {
        let source = paths.thumbs.join(name);
        if !source.is_file() {
            continue;
        }
        let Ok(mut handle) = std::fs::File::open(&source) else {
            continue;
        };
        zip.start_file(format!("media/thumbs/{name}"), options)?;
        let mut buffer = Vec::new();
        handle.read_to_end(&mut buffer)?;
        zip.write_all(&buffer)?;
    }

    // Archived file copies, so history entries stay valid after a restore.
    for hash in &manifest.archive_folders {
        let dir = paths.archive.join(hash);
        add_dir_to_zip(&mut zip, &dir, &format!("archive/{hash}/"))?;
    }

    zip.finish()?;
    let _ = std::fs::remove_file(&snapshot);

    Ok(BackupInfo {
        name,
        path: target.to_string_lossy().to_string(),
        bytes: storage::file_bytes(&target),
        created_at: manifest.created_at,
        items,
    })
}

fn read_manifest(archive: &mut zip::ZipArchive<std::fs::File>) -> Option<Manifest> {
    let mut entry = archive.by_name("manifest.json").ok()?;
    let mut raw = String::new();
    entry.read_to_string(&mut raw).ok()?;
    serde_json::from_str::<Manifest>(&raw).ok()
}

pub fn list_backups() -> AppResult<Vec<BackupInfo>> {
    let dir = &storage::paths().backups;
    let mut out = Vec::new();
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Ok(out);
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("zip") {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        let meta = entry.metadata().ok();
        let mut items = 0;
        let mut created_at = meta
            .as_ref()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as i64)
            .unwrap_or_else(now_ms);
        if let Ok(file) = std::fs::File::open(&path) {
            if let Ok(mut archive) = zip::ZipArchive::new(file) {
                if let Some(manifest) = read_manifest(&mut archive) {
                    items = manifest.items;
                    created_at = manifest.created_at;
                }
            }
        }
        out.push(BackupInfo {
            name,
            path: path.to_string_lossy().to_string(),
            bytes: meta.map(|m| m.len()).unwrap_or(0),
            created_at,
            items,
        });
    }
    out.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(out)
}

fn validate_backup_path(path: &Path) -> AppResult<()> {
    let backups = &storage::paths().backups;
    // Backups can also live outside the app folder (user picked a location),
    // but they must exist and be a .zip we can open.
    if !path.is_file() {
        return Err(AppError::NotFound(path.to_string_lossy().to_string()));
    }
    if path.extension().and_then(|e| e.to_str()) != Some("zip") {
        return Err(AppError::Invalid("not a .zip backup file".into()));
    }
    let _ = backups;
    Ok(())
}

pub fn restore_backup(db: &Db, source: &Path) -> AppResult<RestoreReport> {
    let path = source.to_path_buf();
    validate_backup_path(&path)?;

    let file = std::fs::File::open(&path)?;
    let mut archive = zip::ZipArchive::new(file)?;
    let manifest = read_manifest(&mut archive)
        .ok_or_else(|| AppError::Backup("manifest.json missing or unreadable".into()))?;
    if manifest.app != "CLIPFIND" {
        return Err(AppError::Backup(
            "this archive was not created by CLIPFIND".into(),
        ));
    }

    let paths = storage::paths();
    let restored_db = paths.temp.join("restore.db");
    {
        let mut entry = archive
            .by_name("clipfind.db")
            .map_err(|_| AppError::Backup("database missing from archive".into()))?;
        let mut out = std::fs::File::create(&restored_db)?;
        std::io::copy(&mut entry, &mut out)?;
    }

    // Integrity check before touching the live database.
    {
        let check = rusqlite::Connection::open(&restored_db).and_then(|conn| {
            conn.query_row("PRAGMA quick_check", [], |row| row.get::<_, String>(0))
        })?;
        if !check.eq_ignore_ascii_case("ok") {
            let _ = std::fs::remove_file(&restored_db);
            return Err(AppError::Backup(format!(
                "backup database failed its integrity check: {check}"
            )));
        }
    }

    // Safety copy of the current data before overwriting anything.
    let safety = paths
        .backups
        .join(format!("pre-restore-{}.db", timestamp_label()));
    let _ = db.snapshot_to(&safety);

    // Extract media first so the restored rows always have their files.
    // The archive is untrusted input: cap the entry count and the total
    // extracted size so a crafted zip cannot fill the disk.
    const MAX_ARCHIVE_ENTRIES: usize = 100_000;
    const MAX_MEDIA_BYTES: u64 = 4 * 1024 * 1024 * 1024;
    const MAX_SINGLE_MEDIA_BYTES: u64 = 512 * 1024 * 1024;
    let mut extracted = 0u32;
    let mut extracted_bytes = 0u64;
    for index in 0..archive.len().min(MAX_ARCHIVE_ENTRIES) {
        let mut entry = match archive.by_index(index) {
            Ok(entry) => entry,
            Err(_) => continue,
        };
        let name = entry.name().to_string();
        // Guard against archive path traversal before choosing a destination.
        if name.contains("..") || name.starts_with('/') || name.contains('\\') {
            continue;
        }
        let (base, relative) = if let Some(relative) = name.strip_prefix("media/") {
            (&paths.media, relative)
        } else if let Some(relative) = name.strip_prefix("archive/") {
            (&paths.archive, relative)
        } else {
            continue;
        };
        if relative.is_empty() {
            continue;
        }
        if entry.size() > MAX_SINGLE_MEDIA_BYTES
            || extracted_bytes.saturating_add(entry.size()) > MAX_MEDIA_BYTES
        {
            continue;
        }
        let target = base.join(relative);
        if !target.starts_with(base) {
            continue;
        }
        if let Some(parent) = target.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let mut out = std::fs::File::create(&target)?;
        let written = std::io::copy(&mut entry, &mut out)?;
        extracted_bytes += written;
        extracted += 1;
    }
    drop(archive);

    db.swap_database(&restored_db)?;
    let _ = std::fs::remove_file(&restored_db);

    let items = db.with(|conn| queries::counts(conn))?.item_count;
    db.with(|conn| queries::rebuild_search_index(conn))?;

    Ok(RestoreReport {
        items,
        media_files: extracted,
        created_at: manifest.created_at,
        safety_path: Some(safety.to_string_lossy().to_string()),
    })
}

pub fn delete_backup(path: &Path) -> AppResult<()> {
    let backups = &storage::paths().backups;
    let canonical = std::fs::canonicalize(path).unwrap_or_else(|_| PathBuf::from(path));
    let root = std::fs::canonicalize(backups).unwrap_or_else(|_| backups.clone());
    if !canonical.starts_with(&root) {
        return Err(AppError::Invalid(
            "only backups inside the CLIPFIND folder can be deleted from the app".into(),
        ));
    }
    std::fs::remove_file(&canonical)?;
    Ok(())
}
