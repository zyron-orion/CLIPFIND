//! Window behaviour: main window reveal, quick window positioning, theme.

use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, Position, Theme, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

use crate::error::{AppError, AppResult};
use crate::state::AppState;

/// Build the quick panel on first use.
///
/// Creating it eagerly at startup costs a second WebView2 environment and makes
/// launch slower; building it on demand also lets the app start on machines
/// where a transparent child webview cannot be created.
///
/// The window gets an explicit WebView2 profile (same folder as the main
/// window) because the default one lives in `%LOCALAPPDATA%`, which is not
/// writable on every machine. If a transparent window is refused, an opaque one
/// is created instead.
fn ensure_quick(app: &AppHandle) -> Option<WebviewWindow> {
    if let Some(window) = app.get_webview_window("quick") {
        return Some(window);
    }

    let profile = crate::data_dir().map(|dir| dir.join("webview2"));
    if let Some(dir) = profile.as_ref() {
        let _ = std::fs::create_dir_all(dir);
    }

    let title = app
        .try_state::<AppState>()
        .map(|state| {
            if state.settings_snapshot().language == "fa" {
                "CLIPFIND — سریع".to_string()
            } else {
                "CLIPFIND Quick".to_string()
            }
        })
        .unwrap_or_else(|| "CLIPFIND Quick".to_string());

    let icon = tauri::image::Image::from_bytes(include_bytes!("../icons/128x128.png")).ok();

    let mut last_error = String::new();
    for transparent in [true, false] {
        let mut builder =
            WebviewWindowBuilder::new(app, "quick", WebviewUrl::App("quick.html".into()))
                .title(title.clone())
                .inner_size(460.0, 520.0)
                .resizable(false)
                .decorations(false)
                .transparent(transparent)
                .always_on_top(true)
                .skip_taskbar(true)
                .visible(false)
                .shadow(false)
                .focused(false);

        if let Some(icon) = icon.clone() {
            builder = match builder.icon(icon) {
                Ok(builder) => builder,
                Err(error) => {
                    last_error = error.to_string();
                    crate::boot_log(&format!("boot: quick window icon failed: {last_error}"));
                    continue;
                }
            };
        }

        if let Some(dir) = profile.clone() {
            builder = builder.data_directory(dir);
        }

        match builder.build() {
            Ok(window) => {
                crate::boot_log(&format!(
                    "boot: quick window created (transparent={transparent})"
                ));
                return Some(window);
            }
            Err(error) => {
                last_error = error.to_string();
                crate::boot_log(&format!(
                    "boot: quick window failed (transparent={transparent}): {last_error}"
                ));
            }
        }
    }

    let _ = app.emit(
        "app:error",
        format!("The quick panel could not open: {last_error}"),
    );
    None
}

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn hide_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

pub fn hide_quick(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("quick") {
        let _ = window.hide();
    }
}

/// Ctrl+Shift+V style hotkey: shows the quick panel, or hides it when it is
/// already open (the classic launcher behaviour).
pub fn toggle_quick(app: &AppHandle) {
    let Some(window) = ensure_quick(app) else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    if visible && window.is_focused().unwrap_or(false) {
        let _ = window.hide();
        return;
    }
    position_quick(app, &window);
    let _ = window.show();
    let _ = window.set_focus();
    let _ = window.emit("quick:focus", ());
}

fn cursor_position() -> Option<(i32, i32)> {
    #[cfg(windows)]
    {
        use windows_sys::Win32::Foundation::POINT;
        use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
        let mut point = POINT { x: 0, y: 0 };
        let ok = unsafe { GetCursorPos(&mut point) };
        if ok != 0 {
            return Some((point.x, point.y));
        }
    }
    None
}

/// Place the quick panel near the mouse (or centred, when the preference says
/// so), clamped to the monitor it is on.
pub fn position_quick(app: &AppHandle, window: &WebviewWindow) {
    let Ok(size) = window.outer_size() else {
        return;
    };
    let (cx, cy) = cursor_position().unwrap_or((200, 200));
    let follow_cursor = app
        .try_state::<AppState>()
        .map(|state| state.settings_snapshot().quick_follow_cursor)
        .unwrap_or(true);

    let mut x = cx - size.width as i32 / 2;
    let mut y = cy - size.height as i32 / 3;

    if let Ok(Some(monitor)) = app.monitor_from_point(cx as f64, cy as f64) {
        let origin = monitor.position();
        let area = monitor.size();
        if !follow_cursor {
            x = origin.x + (area.width as i32 - size.width as i32) / 2;
            y = origin.y + (area.height as i32 - size.height as i32) / 2;
        }
        let min_x = origin.x + 12;
        let min_y = origin.y + 12;
        let max_x = origin.x + area.width as i32 - size.width as i32 - 12;
        let max_y = origin.y + area.height as i32 - size.height as i32 - 12;
        x = x.clamp(min_x, max_x.max(min_x));
        y = y.clamp(min_y, max_y.max(min_y));
    }

    let _ = window.set_position(Position::Physical(PhysicalPosition::new(x, y)));
}

pub fn apply_theme(app: &AppHandle, theme: &str) {
    let resolved = match theme {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        _ => None,
    };
    for label in ["main", "quick"] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.set_theme(resolved);
        }
    }
}

/// Register (or re-register) the global hotkey that opens the quick panel.
pub fn register_shortcut(app: &AppHandle, accelerator: &str) -> AppResult<()> {
    let shortcut: Shortcut = match accelerator.parse() {
        Ok(shortcut) => shortcut,
        Err(_) => {
            let message = format!("“{accelerator}” is not a valid shortcut");
            remember_hotkey_error(app, Some(message.clone()));
            return Err(AppError::Invalid(message));
        }
    };

    let _ = app.global_shortcut().unregister_all();
    match bind_shortcut(app, shortcut, accelerator) {
        Ok(()) => {
            remember_hotkey_error(app, None);
            Ok(())
        }
        Err(error) => {
            remember_hotkey_error(app, Some(error.to_string()));
            Err(error)
        }
    }
}

/// Change the hotkey without losing the old one when the new combination is
/// already owned by another application.
pub fn rebind_shortcut(app: &AppHandle, accelerator: &str, fallback: &str) -> AppResult<()> {
    let shortcut: Shortcut = match accelerator.parse() {
        Ok(shortcut) => shortcut,
        Err(_) => {
            let message = format!("“{accelerator}” is not a valid shortcut");
            remember_hotkey_error(app, Some(message.clone()));
            return Err(AppError::Invalid(message));
        }
    };
    let previous = fallback.parse::<Shortcut>().ok();

    let _ = app.global_shortcut().unregister_all();
    match bind_shortcut(app, shortcut, accelerator) {
        Ok(()) => {
            remember_hotkey_error(app, None);
            Ok(())
        }
        Err(error) => {
            // The new combination is taken: put the old one back so the user
            // never loses the shortcut they already had.
            if let Some(previous) = previous {
                let _ = bind_shortcut(app, previous, fallback);
            }
            remember_hotkey_error(app, Some(error.to_string()));
            Err(error)
        }
    }
}

fn bind_shortcut(app: &AppHandle, shortcut: Shortcut, accelerator: &str) -> AppResult<()> {
    app.global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                crate::boot_log("boot: hotkey pressed, toggling quick panel");
                toggle_quick(app);
            }
        })
        .map_err(|err| {
            AppError::Invalid(format!(
                "“{accelerator}” could not be registered — it may be used by another application ({err})"
            ))
        })?;
    Ok(())
}

fn remember_hotkey_error(app: &AppHandle, message: Option<String>) {
    if let Some(state) = app.try_state::<AppState>() {
        state.set_hotkey_error(message);
    }
}

pub fn unregister_shortcuts(app: &AppHandle) {
    let _ = app.global_shortcut().unregister_all();
}
