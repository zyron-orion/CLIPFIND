//! Shared data types. These mirror the TypeScript contracts in `src/lib/types.ts`
//! (serde renames every field to camelCase for the frontend).

use serde::{Deserialize, Serialize};

pub type Id = i64;

/// Every clipboard entry belongs to exactly one kind.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ClipKind {
    Text,
    Code,
    Link,
    Image,
    Files,
}

impl ClipKind {
    pub fn as_str(self) -> &'static str {
        match self {
            ClipKind::Text => "text",
            ClipKind::Code => "code",
            ClipKind::Link => "link",
            ClipKind::Image => "image",
            ClipKind::Files => "files",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "text" => Some(ClipKind::Text),
            "code" => Some(ClipKind::Code),
            "link" => Some(ClipKind::Link),
            "image" => Some(ClipKind::Image),
            "files" => Some(ClipKind::Files),
            _ => None,
        }
    }

    /// Map a UI filter to the concrete kinds it covers.
    pub fn expand_filter(filter: &str) -> Vec<&'static str> {
        match filter {
            "text" => vec!["text", "link"],
            "code" => vec!["code"],
            "image" => vec!["image"],
            "files" => vec!["files"],
            _ => vec![],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub archived: Option<String>,
    #[serde(default)]
    pub exists: bool,
}

/// One clipboard entry as returned to the UI.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipItem {
    pub id: Id,
    pub kind: ClipKind,
    pub preview: String,
    /// Full text content. Only populated by `get_item` to keep list payloads small.
    pub content: Option<String>,
    pub language: Option<String>,
    pub files: Vec<FileEntry>,
    pub image_url: Option<String>,
    pub thumb_url: Option<String>,
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub byte_size: i64,
    pub char_count: Option<i64>,
    pub truncated: bool,
    pub pinned: bool,
    pub favorite: bool,
    pub copy_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
    pub last_used_at: Option<i64>,
}

/// Internal insert payload produced by the clipboard capture pipeline.
#[derive(Debug, Clone)]
pub struct NewClip {
    pub kind: ClipKind,
    pub hash: String,
    pub content: Option<String>,
    pub search_text: String,
    pub preview: String,
    pub language: Option<String>,
    pub files: Vec<FileEntry>,
    pub image_file: Option<String>,
    pub thumb_file: Option<String>,
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub byte_size: i64,
    pub char_count: Option<i64>,
    pub truncated: bool,
}

impl NewClip {
    pub fn files_json(&self) -> String {
        serde_json::to_string(&self.files).unwrap_or_else(|_| "[]".into())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SortOrder {
    Newest,
    Oldest,
    Largest,
}

impl Default for SortOrder {
    fn default() -> Self {
        SortOrder::Newest
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DateRange {
    All,
    Today,
    Week,
    Month,
}

impl Default for DateRange {
    fn default() -> Self {
        DateRange::All
    }
}

/// Query for the history list. All filters combine with AND.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ListQuery {
    pub search: Option<String>,
    pub kinds: Vec<String>,
    pub date_range: DateRange,
    pub pinned_only: bool,
    pub favorites_only: bool,
    pub sort: SortOrder,
    pub limit: u32,
    pub offset: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListPage {
    pub items: Vec<ClipItem>,
    pub total: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStats {
    pub db_bytes: i64,
    pub media_bytes: i64,
    pub total_bytes: i64,
    pub archive_bytes: i64,
    pub backups_bytes: i64,
    pub item_count: i64,
    pub text_count: i64,
    pub code_count: i64,
    pub image_count: i64,
    pub files_count: i64,
    pub pinned_count: i64,
    pub favorite_count: i64,
    pub disk_free_bytes: u64,
    pub data_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitoringStatus {
    pub enabled: bool,
    pub active: bool,
    pub last_event_at: Option<i64>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HotkeyStatus {
    pub accelerator: String,
    pub registered: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    pub name: String,
    pub path: String,
    pub bytes: u64,
    pub created_at: i64,
    pub items: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreReport {
    pub items: i64,
    pub media_files: u32,
    pub created_at: i64,
    /// Safety snapshot of the previous database, removed once the new state
    /// has been fully applied by the caller.
    pub safety_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearReport {
    pub removed: u32,
    pub bytes_freed: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteReport {
    pub removed: u32,
}
