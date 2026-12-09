//! Application settings, persisted as a single JSON row in SQLite.
//!
//! The struct is the source of truth for defaults and clamping: the frontend
//! sends a partial patch, we merge, validate, persist and hand it back.

use serde::{Deserialize, Serialize};

use crate::models::DateRange;

pub const SETTINGS_KEY: &str = "app.settings";

fn default_language() -> String {
    "en".into()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub theme: String,
    pub shortcut: String,
    pub monitoring_enabled: bool,
    pub capture_text: bool,
    pub capture_images: bool,
    pub capture_files: bool,
    pub retention_days: i64,
    pub max_items: i64,
    pub storage_limit_mb: i64,
    pub close_behavior: String,
    pub archive_files: bool,
    pub archive_max_file_mb: i64,
    pub quick_follow_cursor: bool,
    pub start_minimized: bool,
    pub reduce_motion: bool,
    /// Interface language, mirrored from the UI so native surfaces (tray,
    /// window titles) follow the same choice.
    #[serde(default = "default_language")]
    pub language: String,
    /// Last sidebar view, restored on launch.
    pub last_view: String,
    /// Reserved for future schema evolution.
    pub extra: Option<serde_json::Value>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "dark".into(),
            shortcut: "CmdOrCtrl+Shift+V".into(),
            monitoring_enabled: true,
            capture_text: true,
            capture_images: true,
            capture_files: true,
            retention_days: 0,
            max_items: 5000,
            storage_limit_mb: 1024,
            close_behavior: "tray".into(),
            archive_files: false,
            archive_max_file_mb: 25,
            quick_follow_cursor: true,
            start_minimized: false,
            reduce_motion: false,
            language: "en".into(),
            last_view: "history".into(),
            extra: None,
        }
    }
}

impl Settings {
    pub fn validate(mut self) -> Self {
        if !matches!(self.theme.as_str(), "dark" | "light" | "system") {
            self.theme = "dark".into();
        }
        if !matches!(self.close_behavior.as_str(), "tray" | "quit") {
            self.close_behavior = "tray".into();
        }
        if !matches!(self.language.as_str(), "en" | "fa") {
            self.language = "en".into();
        }
        if self.shortcut.trim().is_empty() {
            self.shortcut = "CmdOrCtrl+Shift+V".into();
        }
        self.max_items = self.max_items.clamp(100, 200_000);
        self.retention_days = self.retention_days.clamp(0, 3650);
        self.storage_limit_mb = self.storage_limit_mb.clamp(32, 102_400);
        self.archive_max_file_mb = self.archive_max_file_mb.clamp(1, 2048);
        // At least one content kind must stay enabled, otherwise the app would
        // silently record nothing at all.
        if !self.capture_text && !self.capture_images && !self.capture_files {
            self.capture_text = true;
        }
        let allowed_views = [
            "history",
            "pinned",
            "favorites",
            "media",
            "privacy",
            "settings",
        ];
        if !allowed_views.contains(&self.last_view.as_str()) {
            self.last_view = "history".into();
        }
        self
    }
}

/// Timestamps helper used across the app (milliseconds since epoch).
pub fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

/// Start of the `DateRange` window in epoch milliseconds.
pub fn range_start(range: DateRange, now: i64) -> Option<i64> {
    let day = 86_400_000i64;
    match range {
        DateRange::All => None,
        DateRange::Today => Some(now - day),
        DateRange::Week => Some(now - 7 * day),
        DateRange::Month => Some(now - 30 * day),
    }
}
