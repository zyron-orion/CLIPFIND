//! Content hashing for de-duplication.

use sha2::{Digest, Sha256};

pub fn sha256_hex(parts: &[&[u8]]) -> String {
    let mut hasher = Sha256::new();
    for part in parts {
        hasher.update(part);
    }
    hex::encode(hasher.finalize())
}

/// Text is hashed after CRLF normalisation and trailing-whitespace trimming so
/// the same content copied twice in slightly different line endings dedupes.
pub fn normalize_text(text: &str) -> String {
    let unified = text.replace("\r\n", "\n").replace('\r', "\n");
    unified.trim_end().to_string()
}

pub fn hash_text(kind: &str, text: &str) -> String {
    let normalized = normalize_text(text);
    sha256_hex(&[kind.as_bytes(), b":", normalized.as_bytes()])
}

pub fn hash_bytes(kind: &str, bytes: &[u8]) -> String {
    sha256_hex(&[kind.as_bytes(), b":", bytes])
}

pub fn hash_files(paths: &[String]) -> String {
    let mut joined = String::new();
    for path in paths {
        joined.push_str(&path.replace('\\', "/").to_ascii_lowercase());
        joined.push('\n');
    }
    sha256_hex(&[b"files:", joined.as_bytes()])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn line_endings_dedupe() {
        let a = hash_text("text", "hello\r\nworld\r\n");
        let b = hash_text("text", "hello\nworld");
        assert_eq!(a, b);
    }

    #[test]
    fn different_kinds_never_collide() {
        assert_ne!(hash_text("text", "x"), hash_text("code", "x"));
    }

    #[test]
    fn file_case_and_slashes_dedupe() {
        let a = hash_files(&["C:\\Temp\\A.txt".to_string()]);
        let b = hash_files(&["c:/temp/a.txt".to_string()]);
        assert_eq!(a, b);
    }
}
