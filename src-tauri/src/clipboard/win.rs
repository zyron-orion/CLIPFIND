//! Windows clipboard interop built directly on the Win32 clipboard API.
//!
//! * Listening uses `AddClipboardFormatListener` on a hidden message window,
//!   which is the documented, event-driven way to observe clipboard changes.
//! * Reading handles `CF_UNICODETEXT`, `CF_HDROP` (files/folders), the
//!   registered `PNG` format and `CF_DIB`/`CF_DIBV5` images.
//! * Writing restores the original format so a history entry can be pasted back
//!   into Explorer or any other application.

use std::ffi::c_void;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};

use windows_sys::Win32::Foundation::{GlobalFree, HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::DataExchange::{
    AddClipboardFormatListener, CloseClipboard, EmptyClipboard, GetClipboardData,
    IsClipboardFormatAvailable, OpenClipboard, RegisterClipboardFormatW,
    RemoveClipboardFormatListener, SetClipboardData,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Memory::{
    GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock, GMEM_MOVEABLE,
};
use windows_sys::Win32::UI::Shell::DragQueryFileW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, PostMessageW,
    PostQuitMessage, RegisterClassW, TranslateMessage, MSG, WNDCLASSW, WS_POPUP,
};

use super::ListenerState;
use crate::error::{AppError, AppResult};

const CF_UNICODETEXT_FMT: u32 = 13;
const CF_HDROP_FMT: u32 = 15;
const CF_DIB_FMT: u32 = 8;
const CF_DIBV5_FMT: u32 = 17;

const WM_CLIPBOARDUPDATE_MSG: u32 = 0x031D;
const WM_APP: u32 = 0x8000;
pub const WM_CF_PAUSE: u32 = WM_APP + 1;
pub const WM_CF_RESUME: u32 = WM_APP + 2;

/// Raw clipboard content, before it is normalised into a history entry.
#[derive(Debug, Clone)]
pub enum Captured {
    Text(String),
    Image { png: Option<Vec<u8>>, dib: Vec<u8> },
    Files(Vec<String>),
}

struct ClipboardGuard;

impl Drop for ClipboardGuard {
    fn drop(&mut self) {
        unsafe {
            CloseClipboard();
        }
    }
}

fn open_clipboard_retry() -> AppResult<ClipboardGuard> {
    // Another process may briefly hold the clipboard; retry instead of failing
    // the whole capture (this is the single most common clipboard race).
    for attempt in 0..12 {
        let ok = unsafe { OpenClipboard(std::ptr::null_mut()) };
        if ok != 0 {
            return Ok(ClipboardGuard);
        }
        std::thread::sleep(std::time::Duration::from_millis(10 + attempt * 5));
    }
    Err(AppError::ClipboardBusy(
        "another application is holding the clipboard".into(),
    ))
}

unsafe fn read_handle(format: u32) -> Option<*mut c_void> {
    let handle = GetClipboardData(format);
    if handle.is_null() {
        None
    } else {
        Some(handle)
    }
}

unsafe fn lock_and_copy(handle: *mut c_void) -> Option<Vec<u8>> {
    let size = GlobalSize(handle);
    if size == 0 {
        return None;
    }
    let pointer = GlobalLock(handle) as *const u8;
    if pointer.is_null() {
        return None;
    }
    let bytes = std::slice::from_raw_parts(pointer, size).to_vec();
    let _ = GlobalUnlock(handle);
    Some(bytes)
}

fn register_format(name: &str) -> u32 {
    let wide: Vec<u16> = name.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe { RegisterClipboardFormatW(wide.as_ptr()) }
}

/// Windows and password managers mark secrets with these formats so clipboard
/// history tools skip them. Never store or show such content.
fn clipboard_is_sensitive() -> bool {
    let ignore = register_format("Clipboard Viewer Ignore");
    let exclude = register_format("ExcludeClipboardContentFromMonitorProcessing");
    let can_include = register_format("CanIncludeInClipboardHistory");

    unsafe {
        if ignore != 0 && IsClipboardFormatAvailable(ignore) != 0 {
            return true;
        }
        if exclude != 0 && IsClipboardFormatAvailable(exclude) != 0 {
            return true;
        }
        if can_include != 0 && IsClipboardFormatAvailable(can_include) != 0 {
            // DWORD 0 means "do not keep this in clipboard history".
            if let Some(handle) = read_handle(can_include) {
                if let Some(bytes) = lock_and_copy(handle) {
                    if bytes.len() >= 4
                        && u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) == 0
                    {
                        return true;
                    }
                }
            }
        }
    }
    false
}

fn read_text() -> Option<String> {
    if unsafe { IsClipboardFormatAvailable(CF_UNICODETEXT_FMT) } == 0 {
        return None;
    }
    let handle = unsafe { read_handle(CF_UNICODETEXT_FMT) }?;
    let bytes = unsafe { lock_and_copy(handle) }?;
    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
        .take_while(|unit| *unit != 0)
        .collect();
    if units.is_empty() {
        return None;
    }
    let text = String::from_utf16_lossy(&units);
    if text.trim().is_empty() {
        None
    } else {
        Some(text)
    }
}

fn read_files() -> Option<Vec<String>> {
    if unsafe { IsClipboardFormatAvailable(CF_HDROP_FMT) } == 0 {
        return None;
    }
    let handle = unsafe { read_handle(CF_HDROP_FMT) }?;
    let count = unsafe { DragQueryFileW(handle, u32::MAX, std::ptr::null_mut(), 0) };
    if count == 0 {
        return None;
    }
    let mut paths = Vec::with_capacity(count as usize);
    for index in 0..count {
        let length = unsafe { DragQueryFileW(handle, index, std::ptr::null_mut(), 0) };
        if length == 0 {
            continue;
        }
        let mut buffer = vec![0u16; length as usize + 1];
        let written =
            unsafe { DragQueryFileW(handle, index, buffer.as_mut_ptr(), buffer.len() as u32) };
        if written == 0 {
            continue;
        }
        let path = String::from_utf16_lossy(&buffer[..written as usize]);
        if !path.is_empty() {
            paths.push(path);
        }
    }
    if paths.is_empty() {
        None
    } else {
        Some(paths)
    }
}

fn read_image() -> Option<Captured> {
    // Prefer a real PNG stream: it keeps alpha and avoids re-encoding.
    let png_format = {
        let name: Vec<u16> = "PNG\0".encode_utf16().collect();
        unsafe { RegisterClipboardFormatW(name.as_ptr()) }
    };
    if png_format != 0 && unsafe { IsClipboardFormatAvailable(png_format) } != 0 {
        if let Some(handle) = unsafe { read_handle(png_format) } {
            if let Some(bytes) = unsafe { lock_and_copy(handle) } {
                if bytes.len() > 8 {
                    return Some(Captured::Image {
                        png: Some(bytes),
                        dib: Vec::new(),
                    });
                }
            }
        }
    }
    for format in [CF_DIBV5_FMT, CF_DIB_FMT] {
        if unsafe { IsClipboardFormatAvailable(format) } == 0 {
            continue;
        }
        if let Some(handle) = unsafe { read_handle(format) } {
            if let Some(bytes) = unsafe { lock_and_copy(handle) } {
                if bytes.len() > 40 {
                    return Some(Captured::Image {
                        png: None,
                        dib: bytes,
                    });
                }
            }
        }
    }
    None
}

/// Read whatever the clipboard currently holds, preferring the most specific
/// representation. Returns `None` for empty or unsupported content.
pub fn read_clipboard(
    capture_text: bool,
    capture_images: bool,
    capture_files: bool,
) -> AppResult<Option<Captured>> {
    let _guard = open_clipboard_retry()?;

    if clipboard_is_sensitive() {
        return Ok(None);
    }

    if capture_files {
        if let Some(paths) = read_files() {
            return Ok(Some(Captured::Files(paths)));
        }
    }
    if capture_text {
        if let Some(text) = read_text() {
            return Ok(Some(Captured::Text(text)));
        }
    }
    if capture_images {
        if let Some(image) = read_image() {
            return Ok(Some(image));
        }
    }
    Ok(None)
}

fn set_handle(format: u32, bytes: &[u8]) -> AppResult<()> {
    unsafe {
        let memory = GlobalAlloc(GMEM_MOVEABLE, bytes.len());
        if memory.is_null() {
            return Err(AppError::Windows("GlobalAlloc failed".into()));
        }
        let pointer = GlobalLock(memory) as *mut u8;
        if pointer.is_null() {
            GlobalFree(memory);
            return Err(AppError::Windows("GlobalLock failed".into()));
        }
        std::ptr::copy_nonoverlapping(bytes.as_ptr(), pointer, bytes.len());
        let _ = GlobalUnlock(memory);
        if SetClipboardData(format, memory).is_null() {
            // The clipboard did not take ownership, so the block is ours to free.
            GlobalFree(memory);
            return Err(AppError::Windows(format!(
                "SetClipboardData failed for format {format}"
            )));
        }
    }
    Ok(())
}

fn with_open_clipboard<T>(write: impl FnOnce() -> AppResult<T>) -> AppResult<T> {
    let _guard = open_clipboard_retry()?;
    unsafe {
        if EmptyClipboard() == 0 {
            return Err(AppError::Windows("EmptyClipboard failed".into()));
        }
    }
    write()
}

pub fn write_text(text: &str) -> AppResult<()> {
    let units: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
    let mut bytes = Vec::with_capacity(units.len() * 2);
    for unit in units {
        bytes.extend_from_slice(&unit.to_le_bytes());
    }
    with_open_clipboard(|| set_handle(CF_UNICODETEXT_FMT, &bytes))
}

pub fn write_files(paths: &[String]) -> AppResult<()> {
    // DROPFILES header followed by a double-NUL terminated UTF-16 path list.
    let mut buffer: Vec<u8> = Vec::with_capacity(64 + paths.len() * 64);
    buffer.extend_from_slice(&20u32.to_le_bytes()); // pFiles
    buffer.extend_from_slice(&0i32.to_le_bytes()); // pt.x
    buffer.extend_from_slice(&0i32.to_le_bytes()); // pt.y
    buffer.extend_from_slice(&0i32.to_le_bytes()); // fNC
    buffer.extend_from_slice(&1i32.to_le_bytes()); // fWide
    for path in paths {
        for unit in path.encode_utf16() {
            buffer.extend_from_slice(&unit.to_le_bytes());
        }
        buffer.extend_from_slice(&0u16.to_le_bytes());
    }
    buffer.extend_from_slice(&0u16.to_le_bytes());
    with_open_clipboard(|| set_handle(CF_HDROP_FMT, &buffer))
}

pub fn write_dib(dib: &[u8]) -> AppResult<()> {
    with_open_clipboard(|| set_handle(CF_DIB_FMT, dib))
}

static WINDOW_STATE: Mutex<Option<Arc<ListenerState>>> = Mutex::new(None);
static EVENT_SINK: Mutex<Option<std::sync::mpsc::Sender<()>>> = Mutex::new(None);

unsafe extern "system" fn wnd_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match message {
        WM_CLIPBOARDUPDATE_MSG => {
            let enabled = WINDOW_STATE
                .lock()
                .ok()
                .and_then(|state| {
                    state
                        .as_ref()
                        .map(|state| state.enabled.load(Ordering::Relaxed))
                })
                .unwrap_or(false);
            if enabled {
                if let Ok(sink) = EVENT_SINK.lock() {
                    if let Some(sender) = sink.as_ref() {
                        let _ = sender.send(());
                    }
                }
            }
            0
        }
        WM_CF_PAUSE => {
            RemoveClipboardFormatListener(hwnd);
            if let Ok(state) = WINDOW_STATE.lock() {
                if let Some(state) = state.as_ref() {
                    state.registered.store(false, Ordering::Relaxed);
                }
            }
            0
        }
        WM_CF_RESUME => {
            let ok = AddClipboardFormatListener(hwnd) != 0;
            if let Ok(state) = WINDOW_STATE.lock() {
                if let Some(state) = state.as_ref() {
                    state.registered.store(ok, Ordering::Relaxed);
                    if !ok {
                        state.set_error(Some(
                            "AddClipboardFormatListener failed — clipboard monitoring is inactive"
                                .into(),
                        ));
                    }
                }
            }
            0
        }
        windows_sys::Win32::UI::WindowsAndMessaging::WM_CLOSE => {
            DestroyWindow(hwnd);
            0
        }
        windows_sys::Win32::UI::WindowsAndMessaging::WM_DESTROY => {
            PostQuitMessage(0);
            0
        }
        _ => DefWindowProcW(hwnd, message, wparam, lparam),
    }
}

/// Create the hidden message window and pump messages until WM_QUIT.
pub fn run_message_loop(
    state: Arc<ListenerState>,
    sink: std::sync::mpsc::Sender<()>,
) -> AppResult<()> {
    {
        let mut state_slot = WINDOW_STATE
            .lock()
            .map_err(|_| AppError::Other("clipboard state lock poisoned".into()))?;
        *state_slot = Some(state.clone());
        let mut sink_slot = EVENT_SINK
            .lock()
            .map_err(|_| AppError::Other("clipboard sink lock poisoned".into()))?;
        *sink_slot = Some(sink);
    }

    unsafe {
        let instance = GetModuleHandleW(std::ptr::null());
        let class_name: Vec<u16> = "CLIPFIND.ClipboardListener\0".encode_utf16().collect();

        let mut window_class: WNDCLASSW = std::mem::zeroed();
        window_class.lpfnWndProc = Some(wnd_proc);
        window_class.hInstance = instance;
        window_class.lpszClassName = class_name.as_ptr();

        if RegisterClassW(&window_class) == 0 {
            let message =
                "RegisterClassW failed — a previous clipboard listener may still be alive";
            state.set_error(Some(message.to_string()));
            return Err(AppError::Windows(message.to_string()));
        }

        let empty: Vec<u16> = "\0".encode_utf16().collect();
        let hwnd = CreateWindowExW(
            0,
            class_name.as_ptr(),
            empty.as_ptr(),
            WS_POPUP,
            0,
            0,
            0,
            0,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            instance,
            std::ptr::null(),
        );
        if hwnd.is_null() {
            return Err(AppError::Windows("CreateWindowExW failed".into()));
        }
        state.hwnd.store(hwnd as isize, Ordering::SeqCst);

        if state.enabled.load(Ordering::Relaxed) {
            if AddClipboardFormatListener(hwnd) != 0 {
                state.registered.store(true, Ordering::Relaxed);
            } else {
                state.set_error(Some("AddClipboardFormatListener failed".into()));
            }
        }

        let mut message: MSG = std::mem::zeroed();
        loop {
            let result = GetMessageW(&mut message, std::ptr::null_mut(), 0, 0);
            if result == 0 || result == -1 {
                break;
            }
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }

        state.hwnd.store(0, Ordering::SeqCst);
        state.registered.store(false, Ordering::Relaxed);
    }
    Ok(())
}

pub fn set_registered(hwnd: isize, enabled: bool) {
    if hwnd == 0 {
        return;
    }
    unsafe {
        PostMessageW(
            hwnd as HWND,
            if enabled { WM_CF_RESUME } else { WM_CF_PAUSE },
            0,
            0,
        );
    }
}

pub fn request_shutdown(hwnd: isize) {
    if hwnd == 0 {
        return;
    }
    unsafe {
        PostMessageW(
            hwnd as HWND,
            windows_sys::Win32::UI::WindowsAndMessaging::WM_CLOSE,
            0,
            0,
        );
    }
}

/// Send Ctrl+V to the focused window. Used by the quick panel after it hides.
pub fn send_paste() -> AppResult<()> {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VK_CONTROL, VK_V,
    };

    let key = |vk: u16, flags: u32| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    let inputs = [
        key(VK_CONTROL, 0),
        key(VK_V, 0),
        key(VK_V, KEYEVENTF_KEYUP),
        key(VK_CONTROL, KEYEVENTF_KEYUP),
    ];

    let sent = unsafe { SendInput(4, inputs.as_ptr(), std::mem::size_of::<INPUT>() as i32) };
    if sent != 4 {
        // A partially injected chord can leave Ctrl or V logically "down", which
        // would turn the user's next click into a Ctrl+click. Release both.
        let releases = [key(VK_V, KEYEVENTF_KEYUP), key(VK_CONTROL, KEYEVENTF_KEYUP)];
        unsafe { SendInput(2, releases.as_ptr(), std::mem::size_of::<INPUT>() as i32) };
        return Err(AppError::Windows("could not send Ctrl+V".into()));
    }
    Ok(())
}
