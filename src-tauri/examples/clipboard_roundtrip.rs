//! Manual clipboard write check (used by QA):
//!   cargo run --example clipboard_roundtrip -- text
//!   cargo run --example clipboard_roundtrip -- files <path> [<path>...]
//!
//! Writes to the real Windows clipboard so the result can be verified with
//! `Get-Clipboard` or by pasting into another application.

#[cfg(windows)]
fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let mode = args.first().map(|value| value.as_str()).unwrap_or("text");

    let result = match mode {
        "text" => clipfind_lib::clipboard::win::write_text("CLIPFIND roundtrip ✓ 123"),
        "files" => {
            let paths: Vec<String> = args.iter().skip(1).cloned().collect();
            if paths.is_empty() {
                eprintln!("usage: clipboard_roundtrip files <path> [<path>...]");
                std::process::exit(2);
            }
            clipfind_lib::clipboard::win::write_files(&paths)
        }
        "dib" => {
            let Some(path) = args.get(1) else {
                eprintln!("usage: clipboard_roundtrip dib <image.png>");
                std::process::exit(2);
            };
            let bytes = std::fs::read(path).expect("image file");
            let rgba = clipfind_lib::images::png_to_rgba(&bytes).expect("png decodes");
            clipfind_lib::clipboard::win::write_dib(&clipfind_lib::images::rgba_to_dib(&rgba))
        }
        other => {
            eprintln!("unknown mode: {other}");
            std::process::exit(2);
        }
    };

    match result {
        Ok(()) => println!("clipboard write OK ({mode})"),
        Err(error) => {
            eprintln!("clipboard write failed: {error}");
            std::process::exit(1);
        }
    }
}

#[cfg(not(windows))]
fn main() {
    eprintln!("this example only runs on Windows");
}
