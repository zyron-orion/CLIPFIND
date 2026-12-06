//! Text analysis: search normalisation (Persian + English), content-kind
//! detection and language guessing for code snippets.

use crate::models::ClipKind;

/// Uppercase Persian letters max length used by the preview.
const PREVIEW_MAX_CHARS: usize = 420;

/// Characters that must never reach the FTS5 index untouched: zero-width
/// joiners break word matching in Persian text.
const ZERO_WIDTH: [char; 4] = ['\u{200c}', '\u{200d}', '\u{200e}', '\u{200f}'];

/// Normalise text for full-text search.
///
/// Persian/Arabic users copy text that mixes Arabic Yeh (U+064A), Arabic Kaf
/// (U+0643), Arabic-Indic digits and zero-width non-joiners. FTS5 stores them
/// as distinct tokens, so a search for "کلیپ" would miss "كليپ". Both the index
/// and the query go through this function.
pub fn normalize_for_search(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        let mapped = match ch {
            c if ZERO_WIDTH.contains(&c) => ' ',
            // Arabic letter variants -> Persian equivalents
            '\u{064a}' | '\u{0649}' | '\u{0626}' => 'ی',
            '\u{0643}' => 'ک',
            '\u{0623}' | '\u{0625}' | '\u{0622}' | '\u{0671}' => 'ا',
            '\u{0629}' => 'ه',
            '\u{06c0}' => 'ه',
            // Tatweel (kashida) is decorative
            '\u{0640}' => '\u{0020}',
            // Arabic-Indic and extended Arabic-Indic digits -> ASCII
            '\u{0660}'..='\u{0669}' => {
                char::from_u32(ch as u32 - 0x0660 + '0' as u32).unwrap_or(ch)
            }
            '\u{06f0}'..='\u{06f9}' => {
                char::from_u32(ch as u32 - 0x06f0 + '0' as u32).unwrap_or(ch)
            }
            // Arabic diacritics (harakat) carry no search value
            '\u{064b}'..='\u{065f}' | '\u{0670}' => ' ',
            c => c,
        };
        out.push(mapped);
    }
    out
}

/// Split a user query into searchable tokens.
pub fn query_tokens(input: &str) -> Vec<String> {
    normalize_for_search(input)
        .split(|c: char| {
            !(c.is_alphanumeric() || c == '_' || c == '-' || c == '.' || c == '@' || c == '/')
        })
        .map(|t| t.trim_matches(['-', '.'].as_slice()).to_string())
        .filter(|t| !t.is_empty())
        .take(12)
        .collect()
}

/// Build an FTS5 MATCH expression: every token must appear, and the last
/// character is treated as a prefix so results stream in while typing.
pub fn build_fts_query(input: &str) -> Option<String> {
    let tokens = query_tokens(input);
    if tokens.is_empty() {
        return None;
    }
    let parts: Vec<String> = tokens
        .iter()
        .map(|token| {
            let cleaned: String = token.chars().filter(|c| *c != '"' && *c != '*').collect();
            if cleaned.is_empty() {
                String::new()
            } else if cleaned.chars().count() <= 2 {
                // Very short tokens stay exact — prefixing "a*" matches almost
                // everything and makes the list feel random.
                format!("\"{cleaned}\"")
            } else {
                format!("\"{cleaned}\"*")
            }
        })
        .filter(|p| !p.is_empty())
        .collect();
    if parts.is_empty() {
        None
    } else {
        Some(parts.join(" AND "))
    }
}

/// Compact, human-readable preview: at most three lines / ~420 chars.
pub fn make_preview(text: &str) -> String {
    let mut out = String::new();
    for (idx, line) in text.lines().enumerate() {
        if idx >= 3 {
            out.push('…');
            break;
        }
        if idx > 0 {
            out.push('\n');
        }
        let trimmed = if line.chars().count() > 200 {
            let cut: String = line.chars().take(200).collect();
            format!("{cut}…")
        } else {
            line.to_string()
        };
        out.push_str(&trimmed);
        if out.chars().count() > PREVIEW_MAX_CHARS {
            break;
        }
    }
    if out.trim().is_empty() {
        out = text.chars().take(PREVIEW_MAX_CHARS).collect();
    }
    out.trim_end().to_string()
}

/// SQLite FTS payload: content + file names + language so a search also matches
/// paths and "typescript".
pub fn build_search_text(
    content: Option<&str>,
    files: &[String],
    language: Option<&str>,
) -> String {
    let mut raw = String::new();
    if let Some(text) = content {
        raw.push_str(text);
    }
    for name in files {
        raw.push('\n');
        raw.push_str(name);
    }
    if let Some(lang) = language {
        raw.push('\n');
        raw.push_str(lang);
    }
    normalize_for_search(&raw)
}

fn looks_like_url(text: &str) -> bool {
    let t = text.trim();
    if t.is_empty() || t.chars().any(|c| c.is_whitespace()) {
        return false;
    }
    let lower = t.to_ascii_lowercase();
    let schemes = [
        "http://", "https://", "ftp://", "file://", "www.", "mailto:",
    ];
    if !schemes.iter().any(|s| lower.starts_with(s)) {
        return false;
    }
    // Guard against pasting a whole log line that merely starts with a URL.
    t.chars().count() < 2000
}

/// Heuristic code detector. Returns a language hint when the text looks like
/// source code rather than prose.
pub fn detect_language(text: &str) -> Option<&'static str> {
    let trimmed = text.trim();
    if trimmed.chars().count() < 8 {
        return None;
    }
    let lower = trimmed.to_ascii_lowercase();
    let lines: Vec<&str> = trimmed.lines().take(60).collect();
    let multi_line = lines.len() >= 2;
    let indented = lines
        .iter()
        .skip(1)
        .any(|l| l.starts_with("    ") || l.starts_with('\t'));
    let has_braces = trimmed.contains('{') && trimmed.contains('}');
    let has_semicolon_end = lines.iter().any(|l| l.trim_end().ends_with(';'));
    let has_arrow = trimmed.contains("=>") || trimmed.contains("->") || trimmed.contains("::");

    let mut score = 0;
    if multi_line {
        score += 1;
    }
    if indented {
        score += 1;
    }
    if has_braces {
        score += 1;
    }
    if has_semicolon_end {
        score += 1;
    }
    if has_arrow {
        score += 1;
    }

    // Language signatures, ordered by how distinctive they are.
    let signatures: &[(&str, &[&str])] = &[
        (
            "rust",
            &[
                "fn main(",
                "let mut ",
                "impl ",
                "pub fn ",
                "use std::",
                "unwrap()",
                "&str",
                "println!",
            ],
        ),
        (
            "typescript",
            &[
                "interface ",
                ": string",
                ": number",
                "export const",
                "import type",
                "import {",
                "React.",
            ],
        ),
        (
            "javascript",
            &[
                "const ",
                "function ",
                "console.log",
                "=> {",
                "export default",
                "require(",
                "document.",
            ],
        ),
        (
            "python",
            &[
                "def ", "import ", "self.", "__init__", "elif ", "print(", "None:", "# ",
            ],
        ),
        ("json", &["{\"", "\": \"", "\": {", "[\n  {"]),
        (
            "sql",
            &[
                "select ",
                "insert into",
                "create table",
                "update ",
                "delete from",
                "where ",
            ],
        ),
        ("html", &["<!doctype", "<html", "<div", "</", "class=\""]),
        (
            "css",
            &["{", "}", "color:", "background:", "display:", "@media"],
        ),
        (
            "csharp",
            &[
                "public class",
                "using System",
                "namespace ",
                "Console.Write",
                "static void Main",
            ],
        ),
        (
            "java",
            &[
                "public class",
                "public static void",
                "System.out",
                "import java.",
            ],
        ),
        (
            "go",
            &["func main(", "package main", "fmt.", ":=", "import ("],
        ),
        (
            "bash",
            &["#!/bin/", "sudo ", "$ ", "echo ", "export ", "cd "],
        ),
        ("yaml", &[":\n  ", "- ", "apiVersion:", "version:"]),
    ];

    let mut best: Option<(&'static str, usize)> = None;
    for (lang, needles) in signatures {
        let hits = needles
            .iter()
            .filter(|n| lower.contains(&n.to_lowercase()))
            .count();
        if hits > 0 {
            let weight = hits * 2;
            if best.map(|(_, b)| weight > b).unwrap_or(true) {
                best = Some((lang, weight));
            }
            score += hits;
        }
    }

    if let Some((lang, _)) = best {
        if score >= 2 {
            return Some(lang);
        }
        return None;
    }
    if score >= 3 {
        return Some("plain");
    }
    None
}

/// Classify clipboard text.
pub fn classify_text(text: &str) -> (ClipKind, Option<String>) {
    if looks_like_url(text) {
        return (ClipKind::Link, None);
    }
    match detect_language(text) {
        Some(lang) => (ClipKind::Code, Some(lang.to_string())),
        None => (ClipKind::Text, None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn persian_variants_normalise_to_same_token() {
        let a = normalize_for_search("كليپ‌بورد");
        let b = normalize_for_search("کلیپ بورد");
        assert_eq!(a, b);
    }

    #[test]
    fn query_builds_prefix_match() {
        let q = build_fts_query("hello world").unwrap();
        assert_eq!(q, "\"hello\"* AND \"world\"*");
    }

    #[test]
    fn short_tokens_are_exact() {
        let q = build_fts_query("a bc").unwrap();
        assert_eq!(q, "\"a\" AND \"bc\"");
    }

    #[test]
    fn url_detection() {
        let (kind, _) = classify_text("https://github.com/tauri-apps/tauri");
        assert!(matches!(kind, ClipKind::Link));
    }

    #[test]
    fn persian_prose_is_not_code() {
        let (kind, _) = classify_text("مدیر کلیپ‌بورد مدرن و سریع برای ویندوز");
        assert!(matches!(kind, ClipKind::Text));
    }

    #[test]
    fn rust_snippet_is_code() {
        let src = "fn main() {\n    let mut x = 1;\n    println!(\"{}\", x);\n}";
        let (kind, lang) = classify_text(src);
        assert!(matches!(kind, ClipKind::Code));
        assert_eq!(lang.as_deref(), Some("rust"));
    }

    #[test]
    fn multiline_prose_stays_text() {
        let text = "این یک متن چند خطی است\nکه هیچ نشانه‌ای از کد ندارد\nو باید متن بماند.";
        let (kind, _) = classify_text(text);
        assert!(matches!(kind, ClipKind::Text));
    }
}
