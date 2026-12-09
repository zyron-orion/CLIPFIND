//! Global application state shared by commands, the tray and the capture worker.

use std::sync::atomic::AtomicI64;
use std::sync::{Arc, Mutex, RwLock};

use crate::clipboard::ListenerState;
use crate::db::Db;
use crate::error::{AppError, AppResult};
use crate::models::{HotkeyStatus, MonitoringStatus};
use crate::settings::Settings;

pub struct AppState {
    pub db: Db,
    pub settings: RwLock<Settings>,
    pub monitor: Arc<ListenerState>,
    /// Last global-hotkey registration error, kept apart from clipboard errors
    /// so the Settings screen can show it in the right section.
    pub hotkey_error: Mutex<Option<String>>,
    pub started_at: i64,
    pub last_stats_emit: AtomicI64,
}

impl AppState {
    pub fn settings_snapshot(&self) -> Settings {
        self.settings.read().map(|s| s.clone()).unwrap_or_default()
    }

    pub fn replace_settings(&self, next: Settings) -> AppResult<()> {
        let mut guard = self
            .settings
            .write()
            .map_err(|_| AppError::Other("settings lock poisoned".into()))?;
        *guard = next;
        Ok(())
    }

    pub fn set_hotkey_error(&self, message: Option<String>) {
        if let Ok(mut slot) = self.hotkey_error.lock() {
            *slot = message;
        }
    }

    pub fn hotkey_status(&self) -> HotkeyStatus {
        let error = self.hotkey_error.lock().ok().and_then(|slot| slot.clone());
        HotkeyStatus {
            accelerator: self.settings_snapshot().shortcut,
            registered: error.is_none(),
            error,
        }
    }

    pub fn monitoring_status(&self) -> MonitoringStatus {
        MonitoringStatus {
            enabled: self.monitor.is_monitoring(),
            active: self
                .monitor
                .registered
                .load(std::sync::atomic::Ordering::Relaxed),
            last_event_at: match self
                .monitor
                .last_event
                .load(std::sync::atomic::Ordering::Relaxed)
            {
                0 => None,
                value => Some(value),
            },
            last_error: self
                .monitor
                .last_error
                .lock()
                .ok()
                .and_then(|slot| slot.clone()),
        }
    }
}
