//! System tray icon and menu.
//!
//! Closing the main window keeps the app (and clipboard monitoring) alive here;
//! the tray menu is also how the user reaches "Exit" for a real shutdown.

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

use crate::clipboard;
use crate::commands::toggle_monitoring_impl;
use crate::error::AppResult;
use crate::state::AppState;
use crate::ui;

pub const TRAY_ID: &str = "clipfind-tray";

fn label(language: &str, en: &str, fa: &str) -> String {
    if language == "fa" {
        fa.into()
    } else {
        en.into()
    }
}

fn build_menu(
    app: &AppHandle,
    monitoring: bool,
    shortcut: &str,
    language: &str,
) -> tauri::Result<Menu<tauri::Wry>> {
    let open = MenuItem::with_id(
        app,
        "show",
        label(language, "Open CLIPFIND", "باز کردن CLIPFIND"),
        true,
        None::<&str>,
    )?;
    let quick = MenuItem::with_id(
        app,
        "quick",
        if language == "fa" {
            format!("جستوجوی سریع ({})", display_shortcut(shortcut))
        } else {
            format!("Quick search ({})", display_shortcut(shortcut))
        },
        true,
        None::<&str>,
    )?;
    let monitor = CheckMenuItem::with_id(
        app,
        "monitor",
        label(language, "Monitor clipboard", "پایش کلیپبورد"),
        true,
        monitoring,
        None::<&str>,
    )?;
    let clear = MenuItem::with_id(
        app,
        "clear",
        label(language, "Clear history…", "پاک کردن تاریخچه…"),
        true,
        None::<&str>,
    )?;
    let settings = MenuItem::with_id(
        app,
        "settings",
        label(language, "Settings", "تنظیمات"),
        true,
        None::<&str>,
    )?;
    let quit = MenuItem::with_id(
        app,
        "quit",
        label(language, "Exit CLIPFIND", "خروج از CLIPFIND"),
        true,
        None::<&str>,
    )?;
    let sep = || PredefinedMenuItem::separator(app).unwrap();
    Menu::with_items(
        app,
        &[
            &open,
            &quick,
            &sep(),
            &monitor,
            &sep(),
            &clear,
            &settings,
            &sep(),
            &quit,
        ],
    )
}

fn display_shortcut(accelerator: &str) -> String {
    accelerator
        .replace("CmdOrCtrl", "Ctrl")
        .replace("CommandOrControl", "Ctrl")
        .replace('+', " + ")
}

pub fn build(app: &AppHandle) -> AppResult<()> {
    let state = app.state::<AppState>();
    let settings = state.settings_snapshot();
    let menu = build_menu(
        app,
        settings.monitoring_enabled,
        &settings.shortcut,
        &settings.language,
    )?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip(label(
            &settings.language,
            "CLIPFIND — clipboard history",
            "CLIPFIND — تاریخچهٔ کلیپبورد",
        ))
        .menu(&menu)
        .show_menu_on_left_click(false);

    // Use the shipped 32px tray glyph explicitly so the tray never falls back
    // to a generic executable icon on machines with unusual DPI settings.
    if let Ok(icon) = tauri::image::Image::from_bytes(include_bytes!("../icons/32x32.png")) {
        builder = builder.icon(icon);
    } else if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => ui::show_main(app),
            "quick" => ui::toggle_quick(app),
            "monitor" => {
                if let Err(error) = toggle_monitoring_impl(app) {
                    let _ = app.emit("app:error", error.to_string());
                }
                refresh(app);
            }
            "clear" => {
                ui::show_main(app);
                let _ = app.emit("ui:confirm-clear", ());
            }
            "settings" => {
                ui::show_main(app);
                let _ = app.emit("ui:navigate", "settings");
            }
            "quit" => {
                let state = app.state::<AppState>();
                clipboard::shutdown(&state.monitor);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            let app = tray.app_handle();
            match event {
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
                | TrayIconEvent::DoubleClick {
                    button: MouseButton::Left,
                    ..
                } => ui::show_main(app),
                _ => {}
            }
        })
        .build(app)?;

    Ok(())
}

/// Rebuild the tray menu after a settings/monitoring change.
pub fn refresh(app: &AppHandle) {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };
    let state = app.state::<AppState>();
    let settings = state.settings_snapshot();
    if let Ok(menu) = build_menu(
        app,
        settings.monitoring_enabled,
        &settings.shortcut,
        &settings.language,
    ) {
        let _ = tray.set_menu(Some(menu));
    }
    let _ = tray.set_tooltip(Some(if settings.monitoring_enabled {
        label(
            &settings.language,
            "CLIPFIND — monitoring clipboard",
            "CLIPFIND — پایش کلیپبورد",
        )
    } else {
        label(
            &settings.language,
            "CLIPFIND — monitoring paused",
            "CLIPFIND — پایش متوقف",
        )
    }));
}
