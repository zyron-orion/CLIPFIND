//! Tauri commands — the only bridge between the React UI and system/storage
//! logic. Every command returns `AppResult` so failures surface as toasts
//! instead of silent state corruption.

use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::backup;
use crate::clipboard;
use crate::db::queries;
use crate::error::{AppError, AppResult};
use crate::hash;
use crate::models::{
    BackupInfo, ClearReport, ClipItem, ClipKind, DeleteReport, HotkeyStatus, ListPage, ListQuery,
    MonitoringStatus, NewClip, RestoreReport, StorageStats,
};
use crate::settings::{now_ms, Settings};
use crate::state::AppState;
use crate::storage;
use crate::text;
use crate::tray;
use crate::ui;

// ---------------------------------------------------------------- history ---

#[tauri::command]
pub fn list_items(state: State<'_, AppState>, query: ListQuery) -> AppResult<ListPage> {
    state.db.with(|conn| queries::list_page(conn, &query))
}

#[tauri::command]
pub fn get_item(state: State<'_, AppState>, id: i64) -> AppResult<ClipItem> {
    state.db.with(|conn| queries::get_item(conn, id))
}

#[tauri::command]
pub fn toggle_pin(state: State<'_, AppState>, id: i64, pinned: bool) -> AppResult<ClipItem> {
    state.db.with(|conn| queries::set_pinned(conn, id, pinned))
}

#[tauri::command]
pub fn toggle_favorite(state: State<'_, AppState>, id: i64, favorite: bool) -> AppResult<ClipItem> {
    state
        .db
        .with(|conn| queries::set_favorite(conn, id, favorite))
}

#[tauri::command]
pub fn copy_item(app: AppHandle, state: State<'_, AppState>, id: i64) -> AppResult<ClipItem> {
    let item = state.db.with(|conn| queries::get_item(conn, id))?;
    clipboard::copy_item_to_clipboard(&item)?;
    let updated = state.db.with(|conn| queries::touch_usage(conn, id))?;
    let _ = app.emit("clip:used", &updated);
    Ok(updated)
}

/// Copy an item and paste it into the window that had focus before the quick
/// panel opened.
#[tauri::command]
pub fn paste_item(app: AppHandle, state: State<'_, AppState>, id: i64) -> AppResult<ClipItem> {
    let item = state.db.with(|conn| queries::get_item(conn, id))?;
    clipboard::copy_item_to_clipboard(&item)?;
    let updated = state.db.with(|conn| queries::touch_usage(conn, id))?;

    // The quick panel owns the focus; hide it first so Ctrl+V lands in the
    // application the user was working in.
    ui::hide_quick(&app);
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(150));
        if let Err(error) = clipboard::send_paste() {
            let _ = handle.emit("app:error", error.to_string());
        }
    });

    let _ = app.emit("clip:used", &updated);
    Ok(updated)
}

/// Merge the text (and file paths) of several entries into one new item.
#[tauri::command]
pub fn merge_items(
    app: AppHandle,
    state: State<'_, AppState>,
    ids: Vec<i64>,
) -> AppResult<ClipItem> {
    let mut parts: Vec<String> = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for id in ids {
        if !seen.insert(id) {
            continue;
        }
        let item = state.db.with(|conn| queries::get_item(conn, id))?;
        match item.kind {
            ClipKind::Image => {}
            ClipKind::Files => {
                let paths: Vec<String> = item.files.iter().map(|file| file.path.clone()).collect();
                if !paths.is_empty() {
                    parts.push(paths.join("\n"));
                }
            }
            _ => {
                if let Some(content) = item.content {
                    parts.push(content);
                }
            }
        }
    }
    if parts.is_empty() {
        return Err(AppError::Invalid("nothing to merge".into()));
    }

    let mut content = hash::normalize_text(&parts.join("\n\n"));
    // A merge is still a clipboard entry: apply the same 4 MiB ceiling the
    // capture path uses instead of writing an arbitrarily large row.
    let truncated = content.len() > clipboard::MAX_TEXT_BYTES;
    if truncated {
        content = clipboard::truncate_to_boundary(&content, clipboard::MAX_TEXT_BYTES).0;
    }
    let (kind, language) = text::classify_text(&content);
    let new_clip = NewClip {
        kind,
        hash: hash::hash_text(kind.as_str(), &content),
        search_text: text::build_search_text(Some(&content), &[], language.as_deref()),
        preview: text::make_preview(&content),
        language,
        files: Vec::new(),
        content: Some(content.clone()),
        image_file: None,
        thumb_file: None,
        width: None,
        height: None,
        byte_size: content.len() as i64,
        char_count: Some(content.chars().count() as i64),
        truncated,
    };

    let (item, _) = state
        .db
        .with(|conn| queries::insert_clip(conn, &new_clip, now_ms()))?;
    let _ = app.emit("clip:new", &item);
    let _ = app.emit("stats:changed", ());
    Ok(item)
}

#[tauri::command]
pub fn delete_items(state: State<'_, AppState>, ids: Vec<i64>) -> AppResult<DeleteReport> {
    let (removed, files) = state.db.with(|conn| queries::delete_ids(conn, &ids))?;
    storage::delete_media_files(&files);
    Ok(DeleteReport { removed })
}

#[tauri::command]
pub fn clear_history(
    app: AppHandle,
    state: State<'_, AppState>,
    keep_pinned: bool,
) -> AppResult<ClearReport> {
    let report = state
        .db
        .with(|conn| queries::clear_history(conn, keep_pinned))?;
    if report.removed > 0 {
        let _ = storage::clean_orphans(&state.db);
        let _ = app.emit("clip:cleared", report.removed);
        let _ = app.emit("stats:changed", ());
    }
    Ok(report)
}

#[tauri::command]
pub fn purge_older_than(state: State<'_, AppState>, days: i64) -> AppResult<ClearReport> {
    let days = days.clamp(0, 3650);
    let cutoff = now_ms() - days.max(0) * 86_400_000;
    let ids: Vec<i64> = state.db.with(|conn| {
        let mut stmt = conn.prepare(
            "SELECT id FROM clips WHERE pinned = 0 AND favorite = 0 AND created_at < ?1",
        )?;
        let rows = stmt.query_map([cutoff], |row| row.get(0))?;
        Ok(rows.collect::<Result<Vec<i64>, _>>()?)
    })?;
    let (removed, files) = state.db.with(|conn| queries::delete_ids(conn, &ids))?;
    let freed = storage::delete_media_files(&files);
    Ok(ClearReport {
        removed,
        bytes_freed: freed,
    })
}

// ----------------------------------------------------------------- stats ---

fn compute_stats(state: &AppState) -> AppResult<StorageStats> {
    let paths = storage::paths();
    let mut stats = state
        .db
        .with(|conn| queries::stats(conn, paths.data.to_string_lossy().as_ref()))?;
    let wal = PathBuf::from(format!("{}-wal", paths.db.to_string_lossy()));
    stats.db_bytes = (storage::file_bytes(&paths.db) + storage::file_bytes(&wal)) as i64;
    stats.media_bytes = storage::dir_bytes(&paths.media) as i64;
    stats.archive_bytes = storage::dir_bytes(&paths.archive) as i64;
    stats.backups_bytes = storage::dir_bytes(&paths.backups) as i64;
    stats.total_bytes =
        stats.db_bytes + stats.media_bytes + stats.archive_bytes + stats.backups_bytes;
    stats.disk_free_bytes = storage::free_disk_bytes(&paths.data);
    stats.data_dir = paths.data.to_string_lossy().to_string();
    Ok(stats)
}

#[tauri::command]
pub fn get_stats(state: State<'_, AppState>) -> AppResult<StorageStats> {
    compute_stats(&state)
}

#[tauri::command]
pub fn clean_storage(app: AppHandle, state: State<'_, AppState>) -> AppResult<StorageStats> {
    let freed = storage::clean_orphans(&state.db)?;
    let _ = app.emit("stats:changed", ());
    let _ = freed;
    compute_stats(&state)
}

#[tauri::command]
pub fn rebuild_index(state: State<'_, AppState>) -> AppResult<()> {
    state.db.with(|conn| queries::rebuild_search_index(conn))
}

// -------------------------------------------------------------- settings ---

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> AppResult<Settings> {
    Ok(state.settings_snapshot())
}

fn merge_settings(current: &Settings, patch: serde_json::Value) -> AppResult<Settings> {
    let mut base = serde_json::to_value(current)?;
    if let (serde_json::Value::Object(base_map), serde_json::Value::Object(patch_map)) =
        (&mut base, patch)
    {
        for (key, value) in patch_map {
            base_map.insert(key, value);
        }
    }
    let merged: Settings = serde_json::from_value(base)
        .map_err(|err| AppError::Invalid(format!("invalid settings: {err}")))?;
    Ok(merged.validate())
}

fn persist_and_apply(app: &AppHandle, state: &AppState, next: Settings) -> AppResult<Settings> {
    state.db.save_settings(&next)?;
    state.replace_settings(next.clone())?;

    ui::apply_theme(app, &next.theme);
    clipboard::set_monitoring(&state.monitor, next.monitoring_enabled)?;

    // Retention limits take effect immediately.
    let (removed, files) = state
        .db
        .with(|conn| queries::prune(conn, next.max_items, next.retention_days, now_ms()))?;
    if removed > 0 {
        storage::delete_media_files(&files);
    }
    storage::enforce_storage_limit(&state.db, next.storage_limit_mb)?;

    let _ = app.emit("settings:changed", &next);
    let _ = app.emit("stats:changed", ());
    tray::refresh(app);
    Ok(next)
}

#[tauri::command]
pub fn update_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    patch: serde_json::Value,
) -> AppResult<Settings> {
    let current = state.settings_snapshot();
    let next = merge_settings(&current, patch)?;

    // Re-register the hotkey first: if it is taken by another app the user must
    // know before the value is written, and the previous shortcut must survive.
    if next.shortcut != current.shortcut {
        ui::rebind_shortcut(&app, &next.shortcut, &current.shortcut)?;
    }

    persist_and_apply(&app, &state, next)
}

#[tauri::command]
pub fn monitoring_status(state: State<'_, AppState>) -> AppResult<MonitoringStatus> {
    Ok(state.monitoring_status())
}

#[tauri::command]
pub fn hotkey_status(state: State<'_, AppState>) -> AppResult<HotkeyStatus> {
    Ok(state.hotkey_status())
}

fn apply_monitoring(app: &AppHandle, enabled: bool) -> AppResult<MonitoringStatus> {
    let state = app.state::<AppState>();
    clipboard::set_monitoring(&state.monitor, enabled)?;
    let mut settings = state.settings_snapshot();
    settings.monitoring_enabled = enabled;
    state.db.save_settings(&settings)?;
    state.replace_settings(settings)?;
    let status = state.monitoring_status();
    let _ = app.emit("monitor:changed", &status);
    let _ = app.emit("settings:changed", &state.settings_snapshot());
    tray::refresh(app);
    Ok(status)
}

#[tauri::command]
pub fn set_monitoring(app: AppHandle, enabled: bool) -> AppResult<MonitoringStatus> {
    apply_monitoring(&app, enabled)
}

/// Tray entry point that flips monitoring without the UI.
pub fn toggle_monitoring_impl(app: &AppHandle) -> AppResult<MonitoringStatus> {
    let state = app.state::<AppState>();
    let enabled = !state.settings_snapshot().monitoring_enabled;
    apply_monitoring(app, enabled)
}

// ---------------------------------------------------------------- backup ---

#[tauri::command]
pub fn backup_list() -> AppResult<Vec<BackupInfo>> {
    backup::list_backups()
}

#[tauri::command]
pub async fn backup_create(app: AppHandle) -> AppResult<BackupInfo> {
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let state = handle.state::<AppState>();
        let items = state.db.with(|conn| queries::counts(conn))?.item_count;
        backup::create_backup(&state.db, items, None)
    })
    .await
    .map_err(|err| AppError::Other(format!("backup task failed: {err}")))?
}

#[tauri::command]
pub async fn backup_restore(app: AppHandle, path: String) -> AppResult<RestoreReport> {
    let handle = app.clone();
    let report = tauri::async_runtime::spawn_blocking(move || {
        let state = handle.state::<AppState>();
        backup::restore_backup(&state.db, std::path::Path::new(&path))
    })
    .await
    .map_err(|err| AppError::Other(format!("restore task failed: {err}")))??;

    let state = app.state::<AppState>();
    state.replace_settings(state.db.load_settings()?)?;
    let settings = state.settings_snapshot();

    // A backup carries settings too; apply them for real, not just in the UI.
    ui::apply_theme(&app, &settings.theme);
    if let Err(error) = ui::register_shortcut(&app, &settings.shortcut) {
        let _ = app.emit("app:error", error.to_string());
    }
    if let Err(error) = clipboard::set_monitoring(&state.monitor, settings.monitoring_enabled) {
        let _ = app.emit("app:error", error.to_string());
    }
    let _ = storage::clean_orphans(&state.db);

    tray::refresh(&app);
    let _ = app.emit("clip:cleared", 0u32);
    let _ = app.emit("stats:changed", ());
    let _ = app.emit("settings:changed", &settings);

    // The safety copy is only needed while the restore itself is in flight.
    if let Some(path) = report.safety_path.as_ref() {
        let _ = std::fs::remove_file(path);
    }
    Ok(report)
}

#[tauri::command]
pub fn backup_delete(path: String) -> AppResult<()> {
    backup::delete_backup(std::path::Path::new(&path))
}

// ------------------------------------------------------------- shell/window -

fn spawn_explorer(arg: String) -> AppResult<()> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("explorer")
            .arg(arg)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|err| AppError::Other(format!("could not open Explorer: {err}")))?;
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = arg;
        Err(AppError::Other("not supported on this platform".into()))
    }
}

#[tauri::command]
pub fn reveal_path(path: String) -> AppResult<()> {
    if !std::path::Path::new(&path).exists() {
        return Err(AppError::NotFound(path));
    }
    spawn_explorer(format!("/select,{path}"))
}

#[tauri::command]
pub fn open_path(path: String) -> AppResult<()> {
    if !std::path::Path::new(&path).exists() {
        return Err(AppError::NotFound(path));
    }
    spawn_explorer(path)
}

#[tauri::command]
pub fn show_main(app: AppHandle) -> AppResult<()> {
    ui::show_main(&app);
    Ok(())
}

#[tauri::command]
pub fn hide_main(app: AppHandle) -> AppResult<()> {
    ui::hide_main(&app);
    Ok(())
}

#[tauri::command]
pub fn hide_quick(app: AppHandle) -> AppResult<()> {
    ui::hide_quick(&app);
    Ok(())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) -> AppResult<()> {
    let state = app.state::<AppState>();
    clipboard::shutdown(&state.monitor);
    app.exit(0);
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub version: String,
    pub platform: String,
    pub data_dir: String,
    pub db_path: String,
    pub sqlite_version: String,
    pub items: i64,
    pub shortcut: String,
    pub monitoring: MonitoringStatus,
}

#[tauri::command]
pub fn app_info(app: AppHandle, state: State<'_, AppState>) -> AppResult<AppInfo> {
    let paths = storage::paths();
    let sqlite_version = state
        .db
        .with(|conn| {
            let version: String =
                conn.query_row("SELECT sqlite_version()", [], |row| row.get(0))?;
            Ok(version)
        })
        .unwrap_or_else(|_| "unknown".into());
    let items = state.db.with(|conn| queries::counts(conn))?.item_count;
    Ok(AppInfo {
        version: app.package_info().version.to_string(),
        platform: format!("{}-{}", std::env::consts::OS, std::env::consts::ARCH),
        data_dir: paths.data.to_string_lossy().to_string(),
        db_path: paths.db.to_string_lossy().to_string(),
        sqlite_version,
        items,
        shortcut: state.settings_snapshot().shortcut,
        monitoring: state.monitoring_status(),
    })
}
