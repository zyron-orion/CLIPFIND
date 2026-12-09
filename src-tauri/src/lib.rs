//! CLIPFIND — application entry point and window/plugin wiring.

pub mod backup;
pub mod clipboard;
pub mod commands;
pub mod db;
pub mod error;
pub mod hash;
pub mod images;
pub mod models;
pub mod settings;
pub mod state;
pub mod storage;
pub mod text;
pub mod tray;
pub mod ui;
pub mod updater;

use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicI64;
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;

use tauri::{Emitter, Manager, RunEvent, WindowEvent};

use crate::clipboard::ListenerState;
use crate::db::{queries, Db};
use crate::settings::now_ms;
use crate::state::AppState;

fn serve_media(uri: &str) -> tauri::http::Response<Vec<u8>> {
    let not_found = || {
        tauri::http::Response::builder()
            .status(404)
            .header("Content-Type", "text/plain")
            .body(Vec::from("not found"))
            .unwrap()
    };

    // Windows serves custom protocols as http://<scheme>.localhost/<path>, so
    // the first segment after the scheme is the host and must be dropped.
    let after_scheme = uri.split("://").nth(1).unwrap_or("");
    let Some((_host, path)) = after_scheme.split_once('/') else {
        return not_found();
    };
    let Some((folder, file)) = path.split_once('/') else {
        return not_found();
    };

    let base = match folder {
        "media" => &storage::paths().media,
        "thumbs" => &storage::paths().thumbs,
        _ => return not_found(),
    };

    let decoded = storage::url_decode(file);
    if decoded.contains("..") || decoded.contains('/') || decoded.contains('\\') {
        return not_found();
    }
    let full = base.join(&decoded);
    if !full.starts_with(base) {
        return not_found();
    }

    match std::fs::read(&full) {
        Ok(bytes) => tauri::http::Response::builder()
            .status(200)
            .header("Content-Type", "image/png")
            .header("Cache-Control", "public, max-age=31536000, immutable")
            .header("Access-Control-Allow-Origin", "*")
            .body(bytes)
            .unwrap(),
        Err(_) => not_found(),
    }
}

/// A release build has no console, so a fatal error would otherwise be silent.
/// Show the user what happened instead of leaving them with an app that
/// "does nothing".
fn install_panic_dialog() {
    std::panic::set_hook(Box::new(|info| {
        let message = format!(
            "CLIPFIND could not start.\n\n{info}\n\n\
             If this keeps happening, reinstall the Microsoft Edge WebView2 runtime \
             (https://developer.microsoft.com/microsoft-edge/webview2/) and try again."
        );
        show_message(&message);
    }));
}

#[cfg(windows)]
fn show_message(message: &str) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
    let text: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
    let title: Vec<u16> = "CLIPFIND"
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect();
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            text.as_ptr(),
            title.as_ptr(),
            MB_OK | MB_ICONERROR,
        );
    }
}

#[cfg(not(windows))]
fn show_message(_message: &str) {}

/// Data directory chosen before any window is created.
///
/// The choice has to happen this early because WebView2 needs a writable
/// profile folder too: if `%LOCALAPPDATA%` is unusable (locked-down machine,
/// antivirus, roaming profile) the webview fails before `setup()` ever runs.
static DATA_DIR: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();

pub fn data_dir() -> Option<&'static PathBuf> {
    DATA_DIR.get()
}

fn directory_is_writable(directory: &Path) -> bool {
    if std::fs::create_dir_all(directory).is_err() {
        return false;
    }
    let probe = directory.join(".write-probe");
    let ok = std::fs::write(&probe, b"ok").is_ok();
    let _ = std::fs::remove_file(&probe);
    ok
}

/// Probe on a worker thread: a blocked path can hang a file handle for
/// minutes, and the user should not wait for it.
fn writable_within(directory: &Path, timeout: Duration) -> bool {
    let (sender, receiver) = std::sync::mpsc::channel();
    let probe_dir = directory.to_path_buf();
    std::thread::spawn(move || {
        let _ = sender.send(directory_is_writable(&probe_dir));
    });
    matches!(receiver.recv_timeout(timeout), Ok(true))
}

fn resolve_data_dir() -> PathBuf {
    let mut candidates: Vec<PathBuf> = Vec::new();

    // Explicit opt-in wins over the autodetection below.
    if let Some(dir) = std::env::var_os("CLIPFIND_DATA_DIR") {
        if !dir.is_empty() {
            candidates.push(PathBuf::from(dir));
        }
    }
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        candidates.push(PathBuf::from(local).join("CLIPFIND"));
    }
    if let Some(roaming) = std::env::var_os("APPDATA") {
        candidates.push(PathBuf::from(roaming).join("CLIPFIND"));
    }
    if let Some(exe_dir) = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(Path::to_path_buf))
    {
        candidates.push(exe_dir.join("CLIPFIND-data"));
    }
    if let Some(temp) = std::env::var_os("TEMP") {
        candidates.push(PathBuf::from(temp).join("CLIPFIND"));
    }

    for candidate in &candidates {
        if writable_within(candidate, Duration::from_millis(2500)) {
            boot_log(&format!("boot: writable data dir {}", candidate.display()));
            return candidate.clone();
        }
        boot_log(&format!(
            "boot: data dir not writable {}",
            candidate.display()
        ));
    }

    let fallback = candidates
        .last()
        .cloned()
        .unwrap_or_else(|| std::env::temp_dir().join("CLIPFIND"));
    boot_log(&format!(
        "boot: no writable data dir, falling back to {}",
        fallback.display()
    ));
    fallback
}

/// Pick the data directory and point WebView2 at a profile inside it.
fn configure_runtime_paths() {
    let base = resolve_data_dir();
    let webview = base.join("webview2");
    let _ = std::fs::create_dir_all(&webview);

    if std::env::var_os("WEBVIEW2_USER_DATA_FOLDER").is_none() {
        std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", &webview);
    }

    boot_log(&format!(
        "boot: data dir {} | webview {}",
        base.display(),
        webview.display()
    ));
    let _ = DATA_DIR.set(base);
}

/// Lightweight startup diagnostics. Written next to the executable so a user
/// (or support) can see exactly where startup stopped when no window appears.
/// Never contains clipboard content.
pub(crate) fn boot_log(message: &str) {
    use std::io::Write;
    let directory = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|dir| dir.to_path_buf()))
        .unwrap_or_else(std::env::temp_dir);
    let path = directory.join("clipfind-boot.log");
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
    {
        let _ = writeln!(
            file,
            "[{}] {}",
            chrono::Local::now().format("%Y-%m-%d %H:%M:%S"),
            message
        );
    }
}

/// Create the main window.
///
/// Done in Rust (instead of `tauri.conf.json`) so WebView2 gets an explicit,
/// already-probed profile directory: passing it through the
/// `WEBVIEW2_USER_DATA_FOLDER` environment variable is too late, because the
/// loader reads it when the DLL is loaded — before `main()` runs.
fn create_main_window(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let webview_dir = data_dir()
        .map(|dir| dir.join("webview2"))
        .unwrap_or_else(|| std::env::temp_dir().join("CLIPFIND-webview"));
    std::fs::create_dir_all(&webview_dir)?;
    boot_log(&format!("setup: webview profile {}", webview_dir.display()));

    tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::App("index.html".into()))
        .title("CLIPFIND")
        .inner_size(1240.0, 800.0)
        .min_inner_size(980.0, 620.0)
        .resizable(true)
        .decorations(false)
        .icon(tauri::image::Image::from_bytes(include_bytes!(
            "../icons/128x128@2x.png"
        ))?)?
        .center()
        .data_directory(webview_dir)
        .build()?;
    Ok(())
}

pub fn run() {
    install_panic_dialog();
    boot_log("boot: starting");
    configure_runtime_paths();
    let builder = tauri::Builder::default()
        // Must be the first plugin so a second launch focuses the first window.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            ui::show_main(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    let app = builder
        .register_asynchronous_uri_scheme_protocol("clipmedia", |_app, request, responder| {
            let response = serve_media(&request.uri().to_string());
            responder.respond(response);
        })
        .setup(|app| {
            let handle = app.handle().clone();

            boot_log("setup: creating main window");
            create_main_window(app)?;
            boot_log("setup: main window ready");

            // Portable mode: set CLIPFIND_DATA_DIR to keep the database and
            // media next to the app (e.g. on a USB stick) instead of AppData.
            // Otherwise use the directory picked (and probed) in `run()`.
            let base = data_dir()
                .cloned()
                .or_else(|| {
                    handle
                        .path()
                        .local_data_dir()
                        .ok()
                        .map(|dir| dir.join("CLIPFIND"))
                })
                .unwrap_or_else(|| std::env::temp_dir().join("CLIPFIND"));
            boot_log(&format!("setup: data dir {}", base.display()));
            let paths = storage::Paths::create(base)?;
            storage::init(paths.clone());
            boot_log("setup: storage ready");

            let db = Db::open(&paths.db)?;
            boot_log("setup: database opened");
            let settings = db.load_settings()?;
            db.save_settings(&settings)?;
            boot_log("setup: settings saved");

            let monitor = Arc::new(ListenerState::new(settings.monitoring_enabled));
            app.manage(AppState {
                db,
                settings: RwLock::new(settings.clone()),
                monitor: monitor.clone(),
                hotkey_error: Mutex::new(None),
                started_at: now_ms(),
                last_stats_emit: AtomicI64::new(0),
            });

            clipboard::start(handle.clone(), monitor.clone())?;
            boot_log("setup: clipboard service started");
            tray::build(&handle)?;
            boot_log("setup: tray ready");
            ui::apply_theme(&handle, &settings.theme);

            match ui::register_shortcut(&handle, &settings.shortcut) {
                Ok(()) => boot_log(&format!("setup: hotkey registered ({})", settings.shortcut)),
                Err(error) => {
                    boot_log(&format!("setup: hotkey FAILED: {error}"));
                    let _ = handle.emit("app:error", error.to_string());
                }
            }

            // Enforce retention and quota on every launch.
            {
                let state = handle.state::<AppState>();
                let (removed, files) = state.db.with(|conn| {
                    queries::prune(conn, settings.max_items, settings.retention_days, now_ms())
                })?;
                if removed > 0 {
                    storage::delete_media_files(&files);
                }
                let _ = storage::enforce_storage_limit(&state.db, settings.storage_limit_mb);
                let _ = storage::clean_orphans(&state.db);
            }

            if settings.start_minimized {
                if let Some(window) = handle.get_webview_window("main") {
                    let _ = window.hide();
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                boot_log(&format!("boot: close requested for '{}'", window.label()));
                let app = window.app_handle();
                match window.label() {
                    "main" => {
                        // The window exists slightly before the state is
                        // managed, so a close during startup must not panic:
                        // fall back to the tray behaviour instead.
                        let behavior = app
                            .try_state::<AppState>()
                            .and_then(|state| {
                                state
                                    .settings
                                    .read()
                                    .ok()
                                    .map(|settings| settings.close_behavior.clone())
                            })
                            .unwrap_or_else(|| "tray".into());
                        if behavior == "tray" {
                            api.prevent_close();
                            boot_log("boot: close prevented, hiding to tray");
                            let _ = window.hide();
                            let _ = app.emit("app:trayed", ());
                        } else {
                            api.prevent_close();
                            boot_log("boot: close_behavior=quit, exiting");
                            if let Some(state) = app.try_state::<AppState>() {
                                clipboard::shutdown(&state.monitor);
                            }
                            app.exit(0);
                        }
                    }
                    "quick" => {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                    _ => {}
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_items,
            commands::get_item,
            commands::toggle_pin,
            commands::toggle_favorite,
            commands::copy_item,
            commands::paste_item,
            commands::merge_items,
            commands::delete_items,
            commands::clear_history,
            commands::purge_older_than,
            commands::get_stats,
            commands::clean_storage,
            commands::rebuild_index,
            commands::get_settings,
            commands::update_settings,
            commands::monitoring_status,
            commands::hotkey_status,
            commands::set_monitoring,
            commands::backup_list,
            commands::backup_create,
            commands::backup_restore,
            commands::backup_delete,
            commands::reveal_path,
            commands::open_path,
            commands::show_main,
            commands::hide_main,
            commands::hide_quick,
            commands::quit_app,
            commands::app_info,
            updater::check_for_updates,
        ])
        .build(tauri::generate_context!())
        .expect("CLIPFIND failed to start");

    boot_log("boot: tauri app built, entering event loop");
    app.run(|app, event| {
        if let RunEvent::Exit = event {
            let state = app.state::<AppState>();
            clipboard::shutdown(&state.monitor);
            ui::unregister_shortcuts(app);
        }
    });
}
