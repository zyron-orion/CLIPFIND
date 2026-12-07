//! Image helpers: clipboard DIB conversion, PNG persistence and thumbnails.
//!
//! Clipboard images arrive as an uncompressed DIB (`CF_DIB`). Browsers usually
//! also expose a registered "PNG" format, which we prefer because it keeps the
//! original bytes and transparency.

use std::path::Path;

use image::{ImageFormat, RgbaImage};

/// Convert a clipboard DIB (BITMAPINFOHEADER + pixel data, no file header) to RGBA.
pub fn dib_to_rgba(dib: &[u8]) -> Option<RgbaImage> {
    if dib.len() < 40 {
        return None;
    }
    let bi_size = u32::from_le_bytes(dib[0..4].try_into().ok()?) as usize;
    if bi_size < 40 || dib.len() < bi_size {
        return None;
    }
    let width = i32::from_le_bytes(dib[4..8].try_into().ok()?);
    let height = i32::from_le_bytes(dib[8..12].try_into().ok()?);
    let bpp = u16::from_le_bytes(dib[14..16].try_into().ok()?);
    let compression = u32::from_le_bytes(dib[16..20].try_into().ok()?);
    let clr_used = u32::from_le_bytes(dib[32..36].try_into().ok()?);

    if width <= 0 || width > 20_000 || height == 0 || height.abs() > 20_000 {
        return None;
    }
    let w = width as u32;
    let h = height.unsigned_abs();
    let top_down = height < 0;

    // Palette / mask data sits between the header block and the pixels.
    let mut offset = bi_size;
    if compression == 3 && bi_size == 40 {
        // BI_BITFIELDS with a plain BITMAPINFOHEADER: three DWORD masks follow
        // the header. A V4/V5 header already carries them inside `bi_size`.
        offset += 12;
    }
    if bpp <= 8 {
        let colors = if clr_used > 0 { clr_used } else { 1 << bpp };
        offset += (colors as usize) * 4;
    }
    if offset > dib.len() {
        return None;
    }

    let pixels = &dib[offset..];
    let stride = ((w as usize * bpp as usize + 31) / 32) * 4;

    match bpp {
        32 | 24 => {
            if pixels.len() < stride * h as usize {
                return None;
            }
            let bytes_pp = (bpp / 8) as usize;
            let mut out = RgbaImage::new(w, h);
            let mut any_alpha = false;
            for row in 0..h {
                let src_row = if top_down { row } else { h - 1 - row } as usize;
                let row_start = src_row * stride;
                for col in 0..w as usize {
                    let index = row_start + col * bytes_pp;
                    if index + bytes_pp > pixels.len() {
                        continue;
                    }
                    let b = pixels[index];
                    let g = pixels[index + 1];
                    let r = pixels[index + 2];
                    let a = if bytes_pp == 4 {
                        pixels[index + 3]
                    } else {
                        255
                    };
                    if a != 0 {
                        any_alpha = true;
                    }
                    out.put_pixel(col as u32, row, image::Rgba([r, g, b, a]));
                }
            }
            if !any_alpha {
                // Many apps leave the alpha channel at zero; treat those pixels
                // as fully opaque instead of rendering them transparent.
                for pixel in out.pixels_mut() {
                    pixel.0[3] = 255;
                }
            }
            Some(out)
        }
        _ => decode_via_bmp_file(dib),
    }
}

/// Fallback for paletted / exotic DIBs: wrap the DIB in a BMP file header and
/// let the `image` crate decode it.
fn decode_via_bmp_file(dib: &[u8]) -> Option<RgbaImage> {
    let mut file = Vec::with_capacity(dib.len() + 14);
    file.extend_from_slice(b"BM");
    let size = (dib.len() + 14) as u32;
    file.extend_from_slice(&size.to_le_bytes());
    file.extend_from_slice(&[0, 0, 0, 0]); // reserved
    let bi_size = u32::from_le_bytes(dib.get(0..4)?.try_into().ok()?);
    file.extend_from_slice(&(14 + bi_size).to_le_bytes());
    file.extend_from_slice(dib);
    image::load_from_memory_with_format(&file, ImageFormat::Bmp)
        .ok()
        .map(|img| img.to_rgba8())
}

/// Dimensions from a PNG header, readable before decoding the pixels.
pub fn png_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.len() < 24 || &bytes[..8] != b"\x89PNG\r\n\x1a\n" || &bytes[12..16] != b"IHDR" {
        return None;
    }
    let width = u32::from_be_bytes(bytes[16..20].try_into().ok()?);
    let height = u32::from_be_bytes(bytes[20..24].try_into().ok()?);
    Some((width, height))
}

/// Dimensions from a DIB header (BITMAPINFOHEADER), before decoding pixels.
pub fn dib_dimensions(dib: &[u8]) -> Option<(u32, u32)> {
    if dib.len() < 12 {
        return None;
    }
    let width = i32::from_le_bytes(dib[4..8].try_into().ok()?);
    let height = i32::from_le_bytes(dib[8..12].try_into().ok()?);
    if width <= 0 || height == 0 {
        return None;
    }
    Some((width as u32, height.unsigned_abs()))
}

pub fn png_to_rgba(bytes: &[u8]) -> Option<RgbaImage> {
    image::load_from_memory_with_format(bytes, ImageFormat::Png)
        .ok()
        .map(|img| img.to_rgba8())
}

pub fn dimensions(img: &RgbaImage) -> (u32, u32) {
    (img.width(), img.height())
}

pub fn save_png(img: &RgbaImage, path: &Path) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    img.save_with_format(path, ImageFormat::Png)
        .map_err(|err| std::io::Error::other(err.to_string()))
}

/// Downscale for the history list. Never upscales.
pub fn save_thumbnail(img: &RgbaImage, path: &Path, max_edge: u32) -> std::io::Result<()> {
    let long_edge = img.width().max(img.height());
    let thumb = if long_edge > max_edge {
        let ratio = max_edge as f32 / long_edge as f32;
        let w = ((img.width() as f32 * ratio).round() as u32).max(1);
        let h = ((img.height() as f32 * ratio).round() as u32).max(1);
        image::imageops::resize(img, w, h, image::imageops::FilterType::Triangle)
    } else {
        img.clone()
    };
    save_png(&thumb, path)
}

/// Build a DIB buffer suitable for `SetClipboardData(CF_DIB)`.
pub fn rgba_to_dib(img: &RgbaImage) -> Vec<u8> {
    let w = img.width();
    let h = img.height();
    let stride = ((w as usize * 32 + 31) / 32) * 4;
    let image_size = stride * h as usize;
    let mut out = Vec::with_capacity(40 + image_size);

    out.extend_from_slice(&40u32.to_le_bytes()); // biSize
    out.extend_from_slice(&(w as i32).to_le_bytes()); // biWidth
    out.extend_from_slice(&(h as i32).to_le_bytes()); // biHeight (bottom-up)
    out.extend_from_slice(&1u16.to_le_bytes()); // biPlanes
    out.extend_from_slice(&32u16.to_le_bytes()); // biBitCount
    out.extend_from_slice(&0u32.to_le_bytes()); // BI_RGB
    out.extend_from_slice(&(image_size as u32).to_le_bytes());
    out.extend_from_slice(&0i32.to_le_bytes()); // biXPelsPerMeter
    out.extend_from_slice(&0i32.to_le_bytes()); // biYPelsPerMeter
    out.extend_from_slice(&0u32.to_le_bytes()); // biClrUsed
    out.extend_from_slice(&0u32.to_le_bytes()); // biClrImportant

    out.resize(40 + image_size, 0);
    let buffer = out.as_mut_slice();
    for row in 0..h as usize {
        let target_row = h as usize - 1 - row;
        let line = &mut buffer[40 + target_row * stride..40 + target_row * stride + stride];
        for col in 0..w as usize {
            let pixel = img.get_pixel(col as u32, row as u32).0;
            let base = col * 4;
            line[base] = pixel[2];
            line[base + 1] = pixel[1];
            line[base + 2] = pixel[0];
            line[base + 3] = 255;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rgba_roundtrip_through_dib() {
        let mut img = RgbaImage::new(2, 2);
        img.put_pixel(0, 0, image::Rgba([255, 0, 0, 255]));
        img.put_pixel(1, 0, image::Rgba([0, 255, 0, 255]));
        img.put_pixel(0, 1, image::Rgba([0, 0, 255, 255]));
        img.put_pixel(1, 1, image::Rgba([10, 20, 30, 255]));

        let dib = rgba_to_dib(&img);
        let decoded = dib_to_rgba(&dib).expect("dib decodes");
        assert_eq!(decoded.dimensions(), (2, 2));
        assert_eq!(decoded.get_pixel(0, 0).0, [255, 0, 0, 255]);
        assert_eq!(decoded.get_pixel(0, 1).0, [0, 0, 255, 255]);
    }

    #[test]
    fn missing_alpha_is_treated_as_opaque() {
        let mut dib = rgba_to_dib(&RgbaImage::new(1, 1));
        // zero the alpha byte of the only pixel
        let last = dib.len() - 1;
        dib[last] = 0;
        let decoded = dib_to_rgba(&dib).unwrap();
        assert_eq!(decoded.get_pixel(0, 0).0[3], 255);
    }
}
