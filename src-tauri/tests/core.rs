//! Integration tests for the storage core: migrations, dedupe, search,
//! filtering, retention and settings persistence.

use std::path::PathBuf;
use std::sync::OnceLock;

use clipfind_lib::db::{queries, Db};
use clipfind_lib::models::{ClipKind, DateRange, ListQuery, NewClip, SortOrder};
use clipfind_lib::settings::now_ms;
use clipfind_lib::storage;
use clipfind_lib::text;

static STORAGE_INIT: OnceLock<()> = OnceLock::new();

fn init_storage() {
    STORAGE_INIT.get_or_init(|| {
        let mut dir = std::env::temp_dir();
        dir.push(format!("clipfind-test-media-{}", std::process::id()));
        let paths = storage::Paths::create(dir).expect("storage paths");
        storage::init(paths);
    });
}

fn temp_db(name: &str) -> Db {
    init_storage();
    let mut path = PathBuf::from(std::env::temp_dir());
    path.push(format!("clipfind-test-{name}-{}.db", std::process::id()));
    for suffix in ["", "-wal", "-shm"] {
        let _ = std::fs::remove_file(format!("{}{suffix}", path.to_string_lossy()));
    }
    Db::open(&path).expect("open db")
}

fn text_clip(content: &str) -> NewClip {
    let (kind, language) = text::classify_text(content);
    let hash = clipfind_lib::hash::hash_text(kind.as_str(), content);
    NewClip {
        kind,
        hash,
        search_text: text::build_search_text(Some(content), &[], language.as_deref()),
        content: Some(content.to_string()),
        preview: text::make_preview(content),
        language,
        files: Vec::new(),
        image_file: None,
        thumb_file: None,
        width: None,
        height: None,
        byte_size: content.len() as i64,
        char_count: Some(content.chars().count() as i64),
        truncated: false,
    }
}

fn query_with_search(search: &str) -> ListQuery {
    ListQuery {
        search: Some(search.to_string()),
        limit: 50,
        ..Default::default()
    }
}

#[test]
fn migrations_create_a_searchable_schema() {
    let db = temp_db("schema");
    let version: i64 = db
        .with(|conn| Ok(conn.query_row("PRAGMA user_version", [], |row| row.get(0))?))
        .unwrap();
    // Two migrations exist: base schema (v1) and the FTS update trigger (v2).
    assert_eq!(
        version, 2,
        "migrations must have run up to v2, got {version}"
    );

    let fts: String = db
        .with(|conn| {
            Ok(conn.query_row(
                "SELECT sql FROM sqlite_master WHERE name = 'clips_fts'",
                [],
                |row| row.get(0),
            )?)
        })
        .unwrap();
    assert!(fts.contains("fts5"), "FTS5 virtual table must exist: {fts}");
}

#[test]
fn inserting_the_same_content_twice_dedupes_and_bumps_usage() {
    let db = temp_db("dedupe");
    let clip = text_clip("hello clipboard");

    let (first, is_new) = db
        .with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();
    assert!(is_new);

    let (second, is_new_again) = db
        .with(|conn| queries::insert_clip(conn, &clip, now_ms() + 5))
        .unwrap();
    assert!(!is_new_again);
    assert_eq!(first.id, second.id);
    assert_eq!(second.copy_count, 2);
    assert!(second.created_at >= first.created_at);
}

#[test]
fn crlf_variants_dedupe() {
    let db = temp_db("crlf");
    let a = text_clip("line one\r\nline two\r\n");
    let b = text_clip("line one\nline two");
    let _ = db
        .with(|conn| queries::insert_clip(conn, &a, now_ms()))
        .unwrap();
    let (_, is_new) = db
        .with(|conn| queries::insert_clip(conn, &b, now_ms()))
        .unwrap();
    assert!(
        !is_new,
        "trailing whitespace / CRLF must not create a second row"
    );
}

#[test]
fn persian_search_matches_arabic_letter_variants() {
    let db = temp_db("persian");
    let clip = text_clip("کلیپ‌بورد من حافظه‌دار است");
    db.with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();

    let page = db
        .with(|conn| queries::list_page(conn, &query_with_search("کلیپ")))
        .unwrap();
    assert_eq!(
        page.total, 1,
        "searching the Persian word should find the item"
    );

    // The same word typed with Arabic yeh/kaf must still match.
    let page = db
        .with(|conn| queries::list_page(conn, &query_with_search("كليپ")))
        .unwrap();
    assert_eq!(page.total, 1, "Arabic letter variants must normalise");
}

#[test]
fn english_search_is_prefix_and_case_insensitive() {
    let db = temp_db("english");
    for content in [
        "const createApp = () => {}",
        "totally unrelated note",
        "README update",
    ] {
        let clip = text_clip(content);
        db.with(|conn| queries::insert_clip(conn, &clip, now_ms()))
            .unwrap();
    }

    let page = db
        .with(|conn| queries::list_page(conn, &query_with_search("CONS")))
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].kind, ClipKind::Code);
}

#[test]
fn multi_word_search_requires_all_terms() {
    let db = temp_db("multi");
    for content in ["alpha beta gamma", "alpha only", "beta only"] {
        let clip = text_clip(content);
        db.with(|conn| queries::insert_clip(conn, &clip, now_ms()))
            .unwrap();
    }
    let page = db
        .with(|conn| queries::list_page(conn, &query_with_search("alpha gamma")))
        .unwrap();
    assert_eq!(page.total, 1);
}

#[test]
fn kind_filter_expands_text_to_include_links() {
    let db = temp_db("kinds");
    let plain = text_clip("just a normal sentence about nothing");
    let url = text_clip("https://github.com/tauri-apps/tauri");
    assert_eq!(url.kind, ClipKind::Link);
    db.with(|conn| queries::insert_clip(conn, &plain, now_ms()))
        .unwrap();
    db.with(|conn| queries::insert_clip(conn, &url, now_ms()))
        .unwrap();

    let mut query = ListQuery::default();
    query.kinds = vec!["text".to_string()];
    let page = db.with(|conn| queries::list_page(conn, &query)).unwrap();
    assert_eq!(page.total, 2, "the text filter should include links");

    query.kinds = vec!["code".to_string()];
    let page = db.with(|conn| queries::list_page(conn, &query)).unwrap();
    assert_eq!(page.total, 0);
}

#[test]
fn date_range_filters_older_entries() {
    let db = temp_db("dates");
    let now = now_ms();
    let old = text_clip("old entry");
    let fresh = text_clip("fresh entry");
    db.with(|conn| queries::insert_clip(conn, &old, now - 10 * 86_400_000))
        .unwrap();
    db.with(|conn| queries::insert_clip(conn, &fresh, now))
        .unwrap();

    let mut query = ListQuery::default();
    query.date_range = DateRange::Week;
    let page = db.with(|conn| queries::list_page(conn, &query)).unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].preview, "fresh entry");

    let mut query = ListQuery::default();
    query.date_range = DateRange::All;
    let page = db.with(|conn| queries::list_page(conn, &query)).unwrap();
    assert_eq!(page.total, 2);
}

#[test]
fn pinning_and_favourites_survive_sorting() {
    let db = temp_db("flags");
    let a = text_clip("first item");
    let b = text_clip("second item");
    let (item_a, _) = db
        .with(|conn| queries::insert_clip(conn, &a, now_ms() - 1000))
        .unwrap();
    let (item_b, _) = db
        .with(|conn| queries::insert_clip(conn, &b, now_ms()))
        .unwrap();

    let pinned = db
        .with(|conn| queries::set_pinned(conn, item_a.id, true))
        .unwrap();
    assert!(pinned.pinned);
    db.with(|conn| queries::set_favorite(conn, item_b.id, true))
        .unwrap();

    let query = ListQuery::default();
    let page = db.with(|conn| queries::list_page(conn, &query)).unwrap();
    assert_eq!(page.items[0].id, item_a.id, "pinned items sort first");

    let mut pinned_only = ListQuery::default();
    pinned_only.pinned_only = true;
    let page = db
        .with(|conn| queries::list_page(conn, &pinned_only))
        .unwrap();
    assert_eq!(page.total, 1);

    let mut favorites_only = ListQuery::default();
    favorites_only.favorites_only = true;
    let page = db
        .with(|conn| queries::list_page(conn, &favorites_only))
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].id, item_b.id);
}

#[test]
fn deleting_updates_the_search_index() {
    let db = temp_db("delete");
    let clip = text_clip("unique-token-xyz");
    let (item, _) = db
        .with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();
    assert_eq!(
        db.with(|conn| queries::list_page(conn, &query_with_search("unique-token-xyz")))
            .unwrap()
            .total,
        1
    );

    db.with(|conn| queries::delete_ids(conn, &[item.id]))
        .unwrap();
    assert_eq!(
        db.with(|conn| queries::list_page(conn, &query_with_search("unique-token-xyz")))
            .unwrap()
            .total,
        0,
        "FTS triggers must remove deleted rows from the index"
    );
}

#[test]
fn retention_prunes_unpinned_items_only() {
    let db = temp_db("retention");
    let now = now_ms();
    for index in 0..5 {
        let clip = text_clip(&format!("entry number {index}"));
        db.with(|conn| queries::insert_clip(conn, &clip, now - index * 1000))
            .unwrap();
    }
    // Pin the oldest one — it must survive pruning.
    let oldest = db
        .with(|conn| {
            queries::list_page(
                conn,
                &ListQuery {
                    sort: SortOrder::Oldest,
                    ..Default::default()
                },
            )
        })
        .unwrap()
        .items[0]
        .clone();
    db.with(|conn| queries::set_pinned(conn, oldest.id, true))
        .unwrap();

    let (removed, _) = db.with(|conn| queries::prune(conn, 2, 0, now)).unwrap();
    assert_eq!(
        removed, 2,
        "only the unpinned rows beyond the limit are removed"
    );

    let page = db
        .with(|conn| queries::list_page(conn, &ListQuery::default()))
        .unwrap();
    assert_eq!(page.total, 3);
    assert!(page.items.iter().any(|item| item.id == oldest.id));
}

#[test]
fn retention_days_removes_old_entries() {
    let db = temp_db("retention-days");
    let now = now_ms();
    let old = text_clip("ancient entry");
    let fresh = text_clip("today entry");
    db.with(|conn| queries::insert_clip(conn, &old, now - 40 * 86_400_000))
        .unwrap();
    db.with(|conn| queries::insert_clip(conn, &fresh, now))
        .unwrap();

    let (removed, _) = db.with(|conn| queries::prune(conn, 0, 30, now)).unwrap();
    assert_eq!(removed, 1);
    let page = db
        .with(|conn| queries::list_page(conn, &ListQuery::default()))
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].preview, "today entry");
}

#[test]
fn settings_roundtrip_and_validation() {
    let db = temp_db("settings");
    let mut settings = db.load_settings().unwrap();
    assert_eq!(settings.theme, "dark", "dark is the default theme");
    assert_eq!(settings.shortcut, "CmdOrCtrl+Shift+V");

    settings.theme = "light".into();
    settings.max_items = 12;
    settings.retention_days = -5;
    db.save_settings(&settings).unwrap();

    let loaded = db.load_settings().unwrap();
    assert_eq!(loaded.theme, "light");
    assert_eq!(loaded.max_items, 100, "out-of-range values are clamped");
    assert_eq!(
        loaded.retention_days, 0,
        "negative retention becomes 'forever'"
    );
}

#[test]
fn clear_history_keeps_pinned_entries() {
    let db = temp_db("clear");
    let keep = text_clip("keep me");
    let drop = text_clip("drop me");
    let (keep_item, _) = db
        .with(|conn| queries::insert_clip(conn, &keep, now_ms()))
        .unwrap();
    db.with(|conn| queries::insert_clip(conn, &drop, now_ms()))
        .unwrap();
    db.with(|conn| queries::set_pinned(conn, keep_item.id, true))
        .unwrap();

    let report = db.with(|conn| queries::clear_history(conn, true)).unwrap();
    assert_eq!(report.removed, 1);

    let page = db
        .with(|conn| queries::list_page(conn, &ListQuery::default()))
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].id, keep_item.id);
}

#[test]
fn favorites_survive_retention_and_clear() {
    let db = temp_db("favorites-protected");
    let now = now_ms();
    let favorite = text_clip("starred entry");
    let older = text_clip("older plain entry");
    let newer = text_clip("newer plain entry");

    let (favorite_item, _) = db
        .with(|conn| queries::insert_clip(conn, &favorite, now - 40 * 86_400_000))
        .unwrap();
    db.with(|conn| queries::set_favorite(conn, favorite_item.id, true))
        .unwrap();
    db.with(|conn| queries::insert_clip(conn, &older, now - 2 * 86_400_000))
        .unwrap();
    db.with(|conn| queries::insert_clip(conn, &newer, now - 86_400_000))
        .unwrap();

    // Age-based retention must not remove the starred row.
    let (removed, _) = db.with(|conn| queries::prune(conn, 0, 30, now)).unwrap();
    assert_eq!(removed, 0, "favorites are protected from age-based pruning");

    // The item limit only counts unprotected rows; the favorite stays extra.
    let (removed, _) = db.with(|conn| queries::prune(conn, 1, 0, now)).unwrap();
    assert_eq!(removed, 1, "only the oldest unprotected row is dropped");

    // "Keep protected items" keeps both pinned and favorite rows.
    let report = db.with(|conn| queries::clear_history(conn, true)).unwrap();
    assert_eq!(
        report.removed, 1,
        "only the remaining unprotected row is cleared"
    );

    let page = db
        .with(|conn| queries::list_page(conn, &ListQuery::default()))
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].id, favorite_item.id);
}

#[test]
fn file_entries_are_parsed_from_json() {
    let mut clip = text_clip("placeholder");
    clip.kind = ClipKind::Files;
    clip.files = vec![clipfind_lib::models::FileEntry {
        name: "report.pdf".into(),
        path: "C:\\Users\\Public\\report.pdf".into(),
        is_dir: false,
        size: 2048,
        archived: None,
        exists: false,
    }];
    clip.hash = "files-hash".into();
    clip.search_text = text::build_search_text(None, &["report.pdf".to_string()], None);

    let db = temp_db("files");
    let (item, _) = db
        .with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();
    assert_eq!(item.kind, ClipKind::Files);
    assert_eq!(item.files.len(), 1);
    assert_eq!(item.files[0].name, "report.pdf");
    assert!(
        !item.files[0].exists,
        "the fake path does not exist on disk"
    );

    let page = db
        .with(|conn| queries::list_page(conn, &query_with_search("report")))
        .unwrap();
    assert_eq!(page.total, 1, "file names are searchable");
}

#[test]
fn database_integrity_check_passes() {
    let db = temp_db("integrity");
    let clip = text_clip("integrity check");
    db.with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();
    let result = db.quick_check().unwrap();
    assert!(result.eq_ignore_ascii_case("ok"));
}

#[test]
fn search_with_special_punctuation_does_not_error() {
    let db = temp_db("punctuation");
    let clip = text_clip("some text with symbols");
    db.with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();

    for needle in ["!!!", "\"", "*", "()", "-", "?:"] {
        let page = db.with(|conn| queries::list_page(conn, &query_with_search(needle)));
        assert!(page.is_ok(), "query {needle:?} must not fail");
    }
}

#[test]
fn backup_roundtrip_restores_history_and_search_index() {
    init_storage();
    let paths = storage::paths();
    let db_path = paths
        .data
        .join(format!("backup-test-{}.db", std::process::id()));
    let _ = std::fs::remove_file(&db_path);
    let db = Db::open(&db_path).expect("open backup test db");

    let clip = text_clip("backup me please");
    db.with(|conn| queries::insert_clip(conn, &clip, now_ms()))
        .unwrap();

    let archive =
        clipfind_lib::backup::create_backup(&db, 1, Some("itest")).expect("create backup");
    assert!(
        std::path::Path::new(&archive.path).exists(),
        "backup file exists"
    );
    assert!(archive.bytes > 0);

    db.with(|conn| queries::clear_history(conn, false)).unwrap();
    assert_eq!(db.with(|conn| queries::counts(conn)).unwrap().item_count, 0);

    let report = clipfind_lib::backup::restore_backup(&db, std::path::Path::new(&archive.path))
        .expect("restore backup");
    assert_eq!(report.items, 1);

    let page = db
        .with(|conn| queries::list_page(conn, &ListQuery::default()))
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].preview, "backup me please");

    let found = db
        .with(|conn| queries::list_page(conn, &query_with_search("backup")))
        .unwrap();
    assert_eq!(found.total, 1, "FTS index is rebuilt after a restore");

    let _ = std::fs::remove_file(&archive.path);
}
