//! Error type shared by commands, storage and the capture pipeline.
//!
//! Every variant serializes to a plain string so the frontend can surface it
//! verbatim in a toast instead of a Rust debug dump.

use serde::{Serialize, Serializer};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("i/o error: {0}")]
    Io(#[from] std::io::Error),

    #[error("invalid data: {0}")]
    Invalid(String),

    #[error("not found: {0}")]
    NotFound(String),

    #[error("clipboard is busy: {0}")]
    ClipboardBusy(String),

    #[error("windows api error: {0}")]
    Windows(String),

    #[error("backup error: {0}")]
    Backup(String),

    #[error("{0}")]
    Other(String),
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(value: serde_json::Error) -> Self {
        AppError::Other(format!("json error: {value}"))
    }
}

impl From<zip::result::ZipError> for AppError {
    fn from(value: zip::result::ZipError) -> Self {
        AppError::Backup(value.to_string())
    }
}

impl From<tauri::Error> for AppError {
    fn from(value: tauri::Error) -> Self {
        AppError::Other(value.to_string())
    }
}

impl From<tauri_plugin_global_shortcut::Error> for AppError {
    fn from(value: tauri_plugin_global_shortcut::Error) -> Self {
        AppError::Other(value.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
