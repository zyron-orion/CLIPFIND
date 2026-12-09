//! All SQL lives here so the rest of the app never touches `rusqlite` types.

use rusqlite::types::Value;
use rusqlite::{params, params_from_iter, Connection, Row};

use crate::error::{AppError, AppResult};
use crate::models::{
    ClearReport, ClipItem, ClipKind, FileEntry, ListPage, ListQuery, NewClip, SortOrder,
    StorageStats,
};
use crate::settings::{now_ms, range_start};
use crate::storage;
use crate::text;

/// Columns for list queries — deliberately excludes the (potentially huge)
/// `content` column.
const LIST_COLUMNS: &str = "c.id, c.kind, c.preview, c.language, c.paths, c.archive_map, \
     c.image_file, c.thumb_file, c.width, c.height, c.byte_size, c.char_count, \
     c.truncated, c.pinned, c.favorite, c.copy_count, c.created_at, c.updated_at, c.last_used_at";

const DETAIL_COLUMNS: &str = "c.id, c.kind, c.preview, c.language, c.paths, c.archive_map, \
     c.image_file, c.thumb_file, c.width, c.height, c.byte_size, c.char_count, \
     c.truncated, c.pinned, c.favorite, c.copy_count, c.created_at, c.updated_at, c.last_used_at, c.content";

fn build_files(paths_json: Option<String>, archive_json: Option<String>) -> Vec<FileEntry> {
    let mut entries: Vec<FileEntry> = paths_json
        .and_then(|raw| serde_json::from_str::<Vec<FileEntry>>(&raw).ok())
        .unwrap_or_default();

    let archive: std::collections::HashMap<String, String> = archive_json
        .and_then(|raw| {
            serde_json::from_str::<std::collections::HashMap<String, String>>(&raw).ok()
        })
        .unwrap_or_default();

    for entry in entries.iter_mut() {
        entry.archived = archive.get(&entry.path).cloned();
        entry.exists = std::path::Path::new(&entry.path).exists()
            || entry
                .archived
                .as_ref()
                .map(|p| std::path::Path::new(p).exists())
                .unwrap_or(false);
    }
    entries
}

fn read_common(row: &Row<'_>) -> rusqlite::Result<ClipItem> {
    let kind_raw: String = row.get(1)?;
    let paths: Option<String> = row.get(4)?;
    let archive_map: Option<String> = row.get(5)?;
    let image_file: Option<String> = row.get(6)?;
    let thumb_file: Option<String> = row.get(7)?;

    Ok(ClipItem {
        id: row.get(0)?,
        kind: ClipKind::parse(&kind_raw).unwrap_or(ClipKind::Text),
        preview: row.get(2)?,
        content: None,
        language: row.get(3)?,
        files: build_files(paths, archive_map),
        image_url: image_file.as_deref().map(storage::media_url),
        thumb_url: thumb_file
            .as_deref()
            .map(storage::thumb_url)
            .or_else(|| image_file.as_deref().map(storage::media_url)),
        width: row.get(8)?,
        height: row.get(9)?,
        byte_size: row.get(10)?,
        char_count: row.get(11)?,
        truncated: row.get::<_, i64>(12)? != 0,
        pinned: row.get::<_, i64>(13)? != 0,
        favorite: row.get::<_, i64>(14)? != 0,
        copy_count: row.get(15)?,
        created_at: row.get(16)?,
        updated_at: row.get(17)?,
        last_used_at: row.get(18)?,
    })
}

fn read_detail(row: &Row<'_>) -> rusqlite::Result<ClipItem> {
    let mut item = read_common(row)?;
    item.content = row.get::<_, Option<String>>(19)?;
    Ok(item)
}

pub fn get_item(conn: &Connection, id: i64) -> AppResult<ClipItem> {
    let sql = format!("SELECT {DETAIL_COLUMNS} FROM clips c WHERE c.id = ?1");
    conn.query_row(&sql, [id], read_detail)
        .map_err(|_| AppError::NotFound(format!("clip {id}")))
}

pub fn find_id_by_hash(conn: &Connection, hash: &str) -> AppResult<Option<i64>> {
    let mut stmt = conn.prepare_cached("SELECT id FROM clips WHERE hash = ?1")?;
    let mut rows = stmt.query([hash])?;
    if let Some(row) = rows.next()? {
        Ok(Some(row.get(0)?))
    } else {
        Ok(None)
    }
}

/// Insert a new clip, or bump an existing identical one (dedupe by content hash).
/// Returns the item and whether it was newly created.
pub fn insert_clip(conn: &Connection, clip: &NewClip, now: i64) -> AppResult<(ClipItem, bool)> {
    if let Some(existing) = find_id_by_hash(conn, &clip.hash)? {
        conn.execute(
            "UPDATE clips
             SET created_at = ?1, updated_at = ?1, last_used_at = ?1, copy_count = copy_count + 1
             WHERE id = ?2",
            params![now, existing],
        )?;
        return Ok((get_item(conn, existing)?, false));
    }

    conn.execute(
        "INSERT INTO clips (
            kind, hash, content, search_text, preview, language, paths, archive_map,
            image_file, thumb_file, width, height, byte_size, char_count, truncated,
            pinned, favorite, copy_count, created_at, updated_at, last_used_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, 0, 0, 1, ?16, ?16, ?16)",
        params![
            clip.kind.as_str(),
            clip.hash,
            clip.content,
            clip.search_text,
            clip.preview,
            clip.language,
            clip.files_json(),
            Option::<String>::None,
            clip.image_file,
            clip.thumb_file,
            clip.width,
            clip.height,
            clip.byte_size,
            clip.char_count,
            if clip.truncated { 1 } else { 0 },
            now,
        ],
    )?;
    let id = conn.last_insert_rowid();
    Ok((get_item(conn, id)?, true))
}

/// Record that an item was copied again from the UI.
pub fn touch_usage(conn: &Connection, id: i64) -> AppResult<ClipItem> {
    let now = now_ms();
    conn.execute(
        "UPDATE clips SET last_used_at = ?1, copy_count = copy_count + 1 WHERE id = ?2",
        params![now, id],
    )?;
    get_item(conn, id)
}

pub fn set_pinned(conn: &Connection, id: i64, pinned: bool) -> AppResult<ClipItem> {
    conn.execute(
        "UPDATE clips SET pinned = ?1, updated_at = ?2 WHERE id = ?3",
        params![if pinned { 1 } else { 0 }, now_ms(), id],
    )?;
    get_item(conn, id)
}

pub fn set_favorite(conn: &Connection, id: i64, favorite: bool) -> AppResult<ClipItem> {
    conn.execute(
        "UPDATE clips SET favorite = ?1, updated_at = ?2 WHERE id = ?3",
        params![if favorite { 1 } else { 0 }, now_ms(), id],
    )?;
    get_item(conn, id)
}

fn build_filters(query: &ListQuery, now: i64) -> (Vec<String>, Vec<Value>) {
    let mut clauses: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    if let Some(raw) = query.search.as_deref() {
        if let Some(fts) = text::build_fts_query(raw) {
            clauses
                .push("c.id IN (SELECT rowid FROM clips_fts WHERE clips_fts MATCH ?)".to_string());
            values.push(Value::Text(fts));
        } else {
            // Query made of punctuation only — fall back to a LIKE scan so the
            // user still sees something instead of an empty list.
            let needle = raw.trim();
            if !needle.is_empty() {
                clauses.push("c.search_text LIKE ? ESCAPE '\\'".to_string());
                values.push(Value::Text(format!(
                    "%{}%",
                    needle.replace('%', "\\%").replace('_', "\\_")
                )));
            }
        }
    }

    if !query.kinds.is_empty() {
        let mut expanded: Vec<&str> = Vec::new();
        for kind in &query.kinds {
            let mapped = ClipKind::expand_filter(kind);
            if mapped.is_empty() {
                if let Some(parsed) = ClipKind::parse(kind) {
                    expanded.push(parsed.as_str());
                }
            } else {
                expanded.extend(mapped);
            }
        }
        expanded.sort_unstable();
        expanded.dedup();
        if !expanded.is_empty() {
            let placeholders = vec!["?"; expanded.len()].join(", ");
            clauses.push(format!("c.kind IN ({placeholders})"));
            for kind in expanded {
                values.push(Value::Text(kind.to_string()));
            }
        }
    }

    if let Some(start) = range_start(query.date_range, now) {
        clauses.push("c.created_at >= ?".to_string());
        values.push(Value::Integer(start));
    }
    if query.pinned_only {
        clauses.push("c.pinned = 1".to_string());
    }
    if query.favorites_only {
        clauses.push("c.favorite = 1".to_string());
    }

    (clauses, values)
}

fn order_clause(sort: SortOrder) -> &'static str {
    match sort {
        SortOrder::Newest => "ORDER BY c.pinned DESC, c.created_at DESC, c.id DESC",
        SortOrder::Oldest => "ORDER BY c.pinned DESC, c.created_at ASC, c.id ASC",
        SortOrder::Largest => "ORDER BY c.pinned DESC, c.byte_size DESC, c.created_at DESC",
    }
}

pub fn list_page(conn: &Connection, query: &ListQuery) -> AppResult<ListPage> {
    let now = now_ms();
    let (clauses, values) = build_filters(query, now);
    let where_sql = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };

    let limit = if query.limit == 0 {
        100
    } else {
        query.limit.min(500)
    };
    let sql = format!(
        "SELECT {LIST_COLUMNS} FROM clips c {where_sql} {} LIMIT {limit} OFFSET {}",
        order_clause(query.sort),
        query.offset
    );

    let mut stmt = conn.prepare(&sql)?;
    let items = stmt
        .query_map(params_from_iter(values.iter()), read_common)?
        .collect::<Result<Vec<_>, _>>()?;

    let count_sql = format!("SELECT COUNT(*) FROM clips c {where_sql}");
    let total: i64 = conn.query_row(&count_sql, params_from_iter(values.iter()), |row| {
        row.get(0)
    })?;

    Ok(ListPage { items, total })
}

/// Media file names for the given ids, so callers can clean up afterwards.
fn media_for(conn: &Connection, ids: &[i64]) -> AppResult<Vec<String>> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let placeholders = vec!["?"; ids.len()].join(",");
    let sql = format!("SELECT image_file, thumb_file FROM clips WHERE id IN ({placeholders})");
    let mut stmt = conn.prepare(&sql)?;
    let mut files = Vec::new();
    let mut rows = stmt.query(params_from_iter(ids.iter()))?;
    while let Some(row) = rows.next()? {
        for index in 0..2 {
            if let Some(name) = row.get::<_, Option<String>>(index)? {
                files.push(name);
            }
        }
    }
    Ok(files)
}

pub fn delete_ids(conn: &Connection, ids: &[i64]) -> AppResult<(u32, Vec<String>)> {
    if ids.is_empty() {
        return Ok((0, Vec::new()));
    }
    let files = media_for(conn, ids)?;
    let placeholders = vec!["?"; ids.len()].join(",");
    let sql = format!("DELETE FROM clips WHERE id IN ({placeholders})");
    let removed = conn.execute(&sql, params_from_iter(ids.iter()))? as u32;
    Ok((removed, files))
}

pub fn clear_history(conn: &Connection, keep_pinned: bool) -> AppResult<ClearReport> {
    // "Keep protected" means both pinned and favorite rows: the Favorites screen
    // promises that clean-up never removes a starred item.
    let filter = if keep_pinned {
        "WHERE pinned = 0 AND favorite = 0"
    } else {
        ""
    };
    let ids: Vec<i64> = {
        let sql = format!("SELECT id FROM clips {filter}");
        let mut stmt = conn.prepare(&sql)?;
        let rows = stmt.query_map([], |row| row.get(0))?;
        rows.collect::<Result<Vec<i64>, _>>()?
    };
    let files = media_for(conn, &ids)?;
    let sql = format!("DELETE FROM clips {filter}");
    let removed = conn.execute(&sql, [])? as u32;
    Ok(ClearReport {
        removed,
        bytes_freed: storage::total_file_bytes(&files),
    })
}

/// Enforce retention limits. Pinned and favorite items are never pruned.
pub fn prune(
    conn: &Connection,
    max_items: i64,
    retention_days: i64,
    now: i64,
) -> AppResult<(u32, Vec<String>)> {
    let mut removed = 0u32;
    let mut files: Vec<String> = Vec::new();

    if retention_days > 0 {
        let cutoff = now - retention_days * 86_400_000;
        let ids: Vec<i64> = {
            let mut stmt = conn.prepare(
                "SELECT id FROM clips WHERE pinned = 0 AND favorite = 0 AND created_at < ?1",
            )?;
            let rows = stmt.query_map([cutoff], |row| row.get(0))?;
            rows.collect::<Result<Vec<i64>, _>>()?
        };
        let (count, media) = delete_ids(conn, &ids)?;
        removed += count;
        files.extend(media);
    }

    if max_items > 0 {
        let keep = max_items.max(0);
        let ids: Vec<i64> = {
            let mut stmt = conn.prepare(
                "SELECT id FROM clips WHERE pinned = 0 AND favorite = 0
                 ORDER BY created_at DESC, id DESC LIMIT -1 OFFSET ?1",
            )?;
            let rows = stmt.query_map([keep], |row| row.get(0))?;
            rows.collect::<Result<Vec<i64>, _>>()?
        };
        let (count, media) = delete_ids(conn, &ids)?;
        removed += count;
        files.extend(media);
    }

    Ok((removed, files))
}

pub struct Counts {
    pub item_count: i64,
    pub text_count: i64,
    pub code_count: i64,
    pub image_count: i64,
    pub files_count: i64,
    pub pinned_count: i64,
    pub favorite_count: i64,
}

pub fn counts(conn: &Connection) -> AppResult<Counts> {
    let mut stmt = conn.prepare(
        "SELECT
            (SELECT COUNT(*) FROM clips),
            (SELECT COUNT(*) FROM clips WHERE kind IN ('text', 'link')),
            (SELECT COUNT(*) FROM clips WHERE kind = 'code'),
            (SELECT COUNT(*) FROM clips WHERE kind = 'image'),
            (SELECT COUNT(*) FROM clips WHERE kind = 'files'),
            (SELECT COUNT(*) FROM clips WHERE pinned = 1),
            (SELECT COUNT(*) FROM clips WHERE favorite = 1)",
    )?;
    let counts = stmt.query_row([], |row| {
        Ok(Counts {
            item_count: row.get(0)?,
            text_count: row.get(1)?,
            code_count: row.get(2)?,
            image_count: row.get(3)?,
            files_count: row.get(4)?,
            pinned_count: row.get(5)?,
            favorite_count: row.get(6)?,
        })
    })?;
    Ok(counts)
}

pub fn all_media_files(conn: &Connection) -> AppResult<Vec<String>> {
    let mut stmt = conn.prepare(
        "SELECT image_file FROM clips WHERE image_file IS NOT NULL
         UNION SELECT thumb_file FROM clips WHERE thumb_file IS NOT NULL",
    )?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(0))?;
    Ok(rows.collect::<Result<Vec<String>, _>>()?)
}

/// Content hashes still present in the history. `archive/<hash>/` folders that
/// are not listed here belong to deleted clips and can be reclaimed.
pub fn all_hashes(conn: &Connection) -> AppResult<Vec<String>> {
    let mut stmt = conn.prepare("SELECT hash FROM clips")?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(0))?;
    Ok(rows.collect::<Result<Vec<String>, _>>()?)
}

pub fn set_archived_path(
    conn: &Connection,
    id: i64,
    original: &str,
    archived: &str,
) -> AppResult<()> {
    let mut map: std::collections::HashMap<String, String> = conn
        .query_row("SELECT archive_map FROM clips WHERE id = ?1", [id], |row| {
            row.get::<_, Option<String>>(0)
        })
        .ok()
        .flatten()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default();
    map.insert(original.to_string(), archived.to_string());
    conn.execute(
        "UPDATE clips SET archive_map = ?1, updated_at = ?2 WHERE id = ?3",
        params![serde_json::to_string(&map)?, now_ms(), id],
    )?;
    Ok(())
}

pub fn rebuild_search_index(conn: &Connection) -> AppResult<()> {
    conn.execute("INSERT INTO clips_fts(clips_fts) VALUES('rebuild')", [])?;
    Ok(())
}

pub fn stats(conn: &Connection, data_dir: &str) -> AppResult<StorageStats> {
    let counts = counts(conn)?;
    Ok(StorageStats {
        db_bytes: 0,
        media_bytes: 0,
        total_bytes: 0,
        archive_bytes: 0,
        backups_bytes: 0,
        item_count: counts.item_count,
        text_count: counts.text_count,
        code_count: counts.code_count,
        image_count: counts.image_count,
        files_count: counts.files_count,
        pinned_count: counts.pinned_count,
        favorite_count: counts.favorite_count,
        disk_free_bytes: 0,
        data_dir: data_dir.to_string(),
    })
}
