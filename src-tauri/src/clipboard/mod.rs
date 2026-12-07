//! Clipboard capture service.
//!
//! A dedicated listener thread owns the hidden Win32 message window; a second
//! worker thread turns clipboard events into database rows. Keeping them apart
//! means a slow image encode never blocks the message pump (which Windows can
//! time out).

use std::sync::atomic::{AtomicBool, AtomicI64, AtomicIsize, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager};

use crate::error::{AppError, AppResult};
use crate::hash;
use crate::images;
use crate::models::{ClipItem, ClipKind, FileEntry, NewClip};
use crate::settings::now_ms;
use crate::state::AppState;
use crate::storage;
use crate::text;

#[cfg(windows)]
pub mod win;

/// Maximum text stored verbatim. Anything larger is truncated (and flagged) so
/// a runaway copy cannot bloat the database.
pub(crate) const MAX_TEXT_BYTES: usize = 4 * 1024 * 1024;
/// Free space required before we keep writing images.
const MIN_FREE_BYTES: u64 = 200 * 1024 * 1024;
/// Repeated identical clipboard events (Explorer fires several per copy) are
/// collapsed inside this window.
const DEDUPE_WINDOW: Duration = Duration::from_millis(1200);

pub struct ListenerState {
    pub enabled: AtomicBool,
    pub registered: AtomicBool,
    pub last_error: Mutex<Option<String>>,
    pub last_event: AtomicI64,
    pub hwnd: AtomicIsize,
    /// Number of captured items, used to run the storage quota check
    /// periodically instead of walking the media folder on every copy.
    pub captures: AtomicU64,
}

impl ListenerState {
    pub fn new(enabled: bool) -> Self {
        Self {
            enabled: AtomicBool::new(enabled),
            registered: AtomicBool::new(false),
            last_error: Mutex::new(None),
            last_event: AtomicI64::new(0),
            hwnd: AtomicIsize::new(0),
            captures: AtomicU64::new(0),
        }
    }

    pub fn set_error(&self, message: Option<String>) {
        if let Ok(mut slot) = self.last_error.lock() {
            *slot = message;
        }
    }

    pub fn is_monitoring(&self) -> bool {
        self.enabled.load(Ordering::Relaxed)
    }
}

static SELF_WRITE: Mutex<Option<(String, Instant)>> = Mutex::new(None);
static LAST_CAPTURE: Mutex<Option<(String, Instant)>> = Mutex::new(None);

/// Remember content we are about to put on the clipboard ourselves so the
/// listener does not record it again and reorder history.
pub fn suppress_self_write(hash: String) {
    if let Ok(mut slot) = SELF_WRITE.lock() {
        *slot = Some((hash, Instant::now()));
    }
}

fn is_self_write(hash: &str) -> bool {
    let Ok(slot) = SELF_WRITE.lock() else {
        return false;
    };
    match slot.as_ref() {
        Some((value, when)) if when.elapsed() < Duration::from_secs(3) => value == hash,
        _ => false,
    }
}

fn is_repeat_capture(hash: &str) -> bool {
    let Ok(mut slot) = LAST_CAPTURE.lock() else {
        return false;
    };
    match slot.as_ref() {
        Some((value, when)) if when.elapsed() < DEDUPE_WINDOW => {
            if value == hash {
                true
            } else {
                *slot = Some((hash.to_string(), Instant::now()));
                false
            }
        }
        _ => {
            *slot = Some((hash.to_string(), Instant::now()));
            false
        }
    }
}

/// Start the listener + worker threads. Safe to call exactly once.
pub fn start(app: AppHandle, state: Arc<ListenerState>) -> AppResult<()> {
    let (sender, receiver) = std::sync::mpsc::channel::<()>();

    let worker_state = state.clone();
    let worker_app = app.clone();
    std::thread::Builder::new()
        .name("clipfind-capture".into())
        .spawn(move || {
            for _ in receiver.iter() {
                if let Err(error) = capture_once(&worker_app, &worker_state) {
                    worker_state.set_error(Some(error.to_string()));
                    let _ = worker_app.emit("monitor:error", error.to_string());
                }
            }
        })
        .map_err(|err| AppError::Other(format!("cannot spawn capture worker: {err}")))?;

    #[cfg(windows)]
    {
        let listener_state = state.clone();
        let listener_app = app.clone();
        std::thread::Builder::new()
            .name("clipfind-clipboard".into())
            .spawn(
                move || match win::run_message_loop(listener_state.clone(), sender) {
                    Ok(()) => {}
                    Err(error) => {
                        listener_state.set_error(Some(error.to_string()));
                        let _ = listener_app.emit("monitor:error", error.to_string());
                    }
                },
            )
            .map_err(|err| AppError::Other(format!("cannot spawn clipboard listener: {err}")))?;
    }

    Ok(())
}

/// Enable or disable monitoring. The Win32 listener is added/removed, so the
/// process stops receiving clipboard notifications entirely while paused.
pub fn set_monitoring(state: &Arc<ListenerState>, enabled: bool) -> AppResult<()> {
    state.enabled.store(enabled, Ordering::SeqCst);
    #[cfg(windows)]
    {
        let hwnd = state.hwnd.load(Ordering::SeqCst);
        if hwnd != 0 {
            win::set_registered(hwnd, enabled);
        }
        state.registered.store(enabled, Ordering::SeqCst);
    }
    Ok(())
}

pub fn shutdown(state: &Arc<ListenerState>) {
    #[cfg(windows)]
    {
        win::request_shutdown(state.hwnd.load(Ordering::SeqCst));
    }
}

fn capture_once(app: &AppHandle, state: &Arc<ListenerState>) -> AppResult<()> {
    if !state.is_monitoring() {
        return Ok(());
    }
    let settings = {
        let app_state = app.state::<AppState>();
        app_state
            .settings
            .read()
            .map(|s| s.clone())
            .unwrap_or_default()
    };

    #[cfg(windows)]
    let captured = win::read_clipboard(
        settings.capture_text,
        settings.capture_images,
        settings.capture_files,
    )?;
    #[cfg(not(windows))]
    let captured: Option<win::Captured> = None;

    let Some(captured) = captured else {
        return Ok(());
    };

    match ingest(app, captured) {
        Ok(Some(item)) => {
            state.last_event.store(now_ms(), Ordering::Relaxed);
            state.set_error(None);
            let _ = app.emit("clip:new", &item);
            emit_stats_throttled(app);
            enforce_quota_periodically(app, state);
            Ok(())
        }
        Ok(None) => Ok(()),
        Err(error) => Err(error),
    }
}

/// Persist captured clipboard content. Returns `None` when the content is
/// intentionally ignored (empty, duplicate echo, self write, over quota).
pub fn ingest(app: &AppHandle, captured: win::Captured) -> AppResult<Option<ClipItem>> {
    let app_state = app.state::<AppState>();
    let settings = app_state
        .settings
        .read()
        .map(|s| s.clone())
        .unwrap_or_default();
    let now = now_ms();

    let result = match captured {
        win::Captured::Text(raw) => ingest_text(app, &app_state, &raw, now),
        win::Captured::Image { png, dib } => ingest_image(app, &app_state, png, dib, now),
        win::Captured::Files(paths) => ingest_files(app, &app_state, &settings, paths, now),
    }?;

    Ok(result)
}

fn emit_stats_throttled(app: &AppHandle) {
    let app_state = app.state::<AppState>();
    let now = now_ms();
    let last = app_state.last_stats_emit.load(Ordering::Relaxed);
    if now - last > 700 {
        app_state.last_stats_emit.store(now, Ordering::Relaxed);
        let _ = app.emit("stats:changed", ());
    }
}

/// Walking the media folder on every capture would be wasteful, so the quota
/// is enforced every 25 items (and always at startup / settings changes).
fn enforce_quota_periodically(app: &AppHandle, state: &Arc<ListenerState>) {
    let count = state.captures.fetch_add(1, Ordering::Relaxed) + 1;
    if count % 25 != 0 {
        return;
    }
    let app_state = app.state::<AppState>();
    let limit = app_state
        .settings
        .read()
        .map(|settings| settings.storage_limit_mb)
        .unwrap_or(0);
    if limit <= 0 {
        return;
    }
    if let Ok(removed) = storage::enforce_storage_limit(&app_state.db, limit) {
        if removed > 0 {
            let _ = app.emit("clip:cleared", removed);
            let _ = app.emit("stats:changed", ());
        }
    }
}

pub(crate) fn truncate_to_boundary(text: &str, max_bytes: usize) -> (String, bool) {
    if text.len() <= max_bytes {
        return (text.to_string(), false);
    }
    let mut end = max_bytes;
    while end > 0 && !text.is_char_boundary(end) {
        end -= 1;
    }
    (text[..end].to_string(), true)
}

fn ingest_text(
    app: &AppHandle,
    state: &AppState,
    raw: &str,
    now: i64,
) -> AppResult<Option<ClipItem>> {
    let normalized = hash::normalize_text(raw);
    if normalized.trim().is_empty() {
        return Ok(None);
    }

    let (kind, language) = text::classify_text(&normalized);
    let content_hash = hash::hash_text(kind.as_str(), &normalized);

    if is_self_write(&content_hash) || is_repeat_capture(&content_hash) {
        return Ok(None);
    }

    let (content, truncated) = truncate_to_boundary(&normalized, MAX_TEXT_BYTES);
    let preview = text::make_preview(&content);
    let search_text = text::build_search_text(Some(&content), &[], language.as_deref());

    let new_clip = NewClip {
        kind,
        hash: content_hash,
        content: Some(content.clone()),
        search_text,
        preview,
        language,
        files: Vec::new(),
        image_file: None,
        thumb_file: None,
        width: None,
        height: None,
        byte_size: content.len() as i64,
        char_count: Some(content.chars().count() as i64),
        truncated,
    };

    let (item, _is_new) = state
        .db
        .with(|conn| crate::db::queries::insert_clip(conn, &new_clip, now))?;

    let _ = app.emit("clip:changed", item.id);
    Ok(Some(item))
}

fn ingest_image(
    app: &AppHandle,
    state: &AppState,
    png: Option<Vec<u8>>,
    dib: Vec<u8>,
    now: i64,
) -> AppResult<Option<ClipItem>> {
    let free = storage::free_disk_bytes(&storage::paths().data);
    if free > 0 && free < MIN_FREE_BYTES {
        return Err(AppError::Other(
            "not enough free disk space to save clipboard images".into(),
        ));
    }

    // Check the header first: decoding a huge bitmap before rejecting it can
    // cost a gigabyte of memory.
    const MAX_IMAGE_EDGE: u32 = 16_384;
    let declared = png
        .as_deref()
        .and_then(images::png_dimensions)
        .or_else(|| images::dib_dimensions(&dib));
    if let Some((width, height)) = declared {
        if width == 0 || height == 0 || width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE {
            return Ok(None);
        }
    }

    let rgba = match png.as_deref().and_then(images::png_to_rgba) {
        Some(image) => image,
        None => match images::dib_to_rgba(&dib) {
            Some(image) => image,
            None => return Ok(None),
        },
    };

    let (width, height) = images::dimensions(&rgba);
    if width == 0 || height == 0 || width > 16_384 || height > 16_384 {
        return Ok(None);
    }

    let content_hash =
        hash::sha256_hex(&[&width.to_le_bytes(), &height.to_le_bytes(), rgba.as_raw()]);

    if is_self_write(&content_hash) || is_repeat_capture(&content_hash) {
        return Ok(None);
    }

    // Skip re-writing media for content we already have: just refresh the
    // timestamp so the item jumps back to the top of the history.
    if let Some(existing) = state
        .db
        .with(|conn| crate::db::queries::find_id_by_hash(conn, &content_hash))?
    {
        let item = state
            .db
            .with(|conn| crate::db::queries::touch_usage(conn, existing))?;
        return Ok(Some(item));
    }

    let file_name = format!("{content_hash}.png");
    let media_path = storage::paths().media.join(&file_name);
    let thumb_path = storage::paths().thumbs.join(&file_name);
    images::save_png(&rgba, &media_path)?;
    images::save_thumbnail(&rgba, &thumb_path, 480)?;

    let byte_size = storage::file_bytes(&media_path) as i64;
    let preview = format!("{width} × {height} image");
    let new_clip = NewClip {
        kind: ClipKind::Image,
        hash: content_hash,
        content: None,
        search_text: text::build_search_text(Some(&preview), &[file_name.clone()], None),
        preview,
        language: None,
        files: Vec::new(),
        image_file: Some(file_name.clone()),
        thumb_file: Some(file_name),
        width: Some(width as i64),
        height: Some(height as i64),
        byte_size,
        char_count: None,
        truncated: false,
    };

    let (item, _) = state
        .db
        .with(|conn| crate::db::queries::insert_clip(conn, &new_clip, now))?;
    let _ = app.emit("clip:changed", item.id);
    Ok(Some(item))
}

fn ingest_files(
    app: &AppHandle,
    state: &AppState,
    settings: &crate::settings::Settings,
    paths: Vec<String>,
    now: i64,
) -> AppResult<Option<ClipItem>> {
    // Keep the row bounded, but say so instead of silently dropping paths.
    const MAX_FILES: usize = 200;
    let truncated = paths.len() > MAX_FILES;
    let mut entries: Vec<FileEntry> = Vec::new();
    let mut total: u64 = 0;
    for path in paths.iter().take(MAX_FILES) {
        let meta = std::fs::metadata(path).ok();
        let is_dir = meta.as_ref().map(|m| m.is_dir()).unwrap_or(false);
        let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
        total += size;
        let name = std::path::Path::new(path)
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| path.clone());
        entries.push(FileEntry {
            name,
            path: path.clone(),
            is_dir,
            size,
            archived: None,
            exists: meta.is_some(),
        });
    }
    if entries.is_empty() {
        return Ok(None);
    }

    let content_hash = hash::hash_files(&paths);
    if is_self_write(&content_hash) || is_repeat_capture(&content_hash) {
        return Ok(None);
    }

    let names: Vec<String> = entries.iter().map(|e| e.name.clone()).collect();
    let preview = if names.len() == 1 {
        names[0].clone()
    } else {
        format!(
            "{} items · {}",
            names.len(),
            names.iter().take(3).cloned().collect::<Vec<_>>().join(", ")
        )
    };
    let search_text = text::build_search_text(None, &names, None);

    let new_clip = NewClip {
        kind: ClipKind::Files,
        hash: content_hash.clone(),
        content: None,
        search_text,
        preview,
        language: None,
        files: entries.clone(),
        image_file: None,
        thumb_file: None,
        width: None,
        height: None,
        byte_size: total as i64,
        char_count: None,
        truncated,
    };

    let (item, is_new) = state
        .db
        .with(|conn| crate::db::queries::insert_clip(conn, &new_clip, now))?;

    if is_new && settings.archive_files {
        // Archiving is opt-in: copy the originals into the app's archive so the
        // history entry survives if the source file moves or is deleted.
        for entry in entries.iter().filter(|e| !e.is_dir) {
            let limit = (settings.archive_max_file_mb as u64) * 1024 * 1024;
            if entry.size == 0 || entry.size > limit {
                continue;
            }
            let target_dir = storage::paths().archive.join(&content_hash);
            if std::fs::create_dir_all(&target_dir).is_err() {
                continue;
            }
            let target = target_dir.join(&entry.name);
            if std::fs::copy(&entry.path, &target).is_ok() {
                let _ = state.db.with(|conn| {
                    crate::db::queries::set_archived_path(
                        conn,
                        item.id,
                        &entry.path,
                        &target.to_string_lossy(),
                    )
                });
            }
        }
    }

    let _ = app.emit("clip:changed", item.id);
    Ok(Some(item))
}

/// Copy a history item back to the clipboard in its original format.
pub fn copy_item_to_clipboard(item: &ClipItem) -> AppResult<()> {
    #[cfg(not(windows))]
    {
        let _ = item;
        return Err(AppError::Other(
            "clipboard writing is only supported on Windows".into(),
        ));
    }

    #[cfg(windows)]
    {
        match item.kind {
            ClipKind::Text | ClipKind::Code | ClipKind::Link => {
                let content = item
                    .content
                    .as_ref()
                    .ok_or_else(|| AppError::Invalid("this item has no text content".into()))?;
                let kind = item.kind.as_str();
                suppress_self_write(hash::hash_text(kind, content));
                win::write_text(content)
            }
            ClipKind::Files => {
                let paths: Vec<String> = item
                    .files
                    .iter()
                    .map(|entry| entry.archived.clone().unwrap_or_else(|| entry.path.clone()))
                    .collect();
                suppress_self_write(hash::hash_files(&paths));
                win::write_files(&paths)
            }
            ClipKind::Image => {
                let name = item
                    .image_url
                    .as_ref()
                    .and_then(|url| url.rsplit('/').next())
                    .ok_or_else(|| AppError::Invalid("image file missing".into()))?;
                let decoded = url_decode(name);
                let path = storage::paths().media.join(&decoded);
                let bytes = std::fs::read(&path)?;
                let rgba = images::png_to_rgba(&bytes)
                    .ok_or_else(|| AppError::Invalid("stored image could not be decoded".into()))?;
                let content_hash = hash::sha256_hex(&[
                    &rgba.width().to_le_bytes(),
                    &rgba.height().to_le_bytes(),
                    rgba.as_raw(),
                ]);
                suppress_self_write(content_hash);
                win::write_dib(&images::rgba_to_dib(&rgba))
            }
        }
    }
}

/// Send Ctrl+V to the focused window (quick panel paste).
pub fn send_paste() -> AppResult<()> {
    #[cfg(windows)]
    {
        win::send_paste()
    }
    #[cfg(not(windows))]
    {
        Err(AppError::Other(
            "pasting is only supported on Windows".into(),
        ))
    }
}

fn url_decode(value: &str) -> String {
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
