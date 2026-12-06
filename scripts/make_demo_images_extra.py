"""Generates the extra demo images used for README screenshots."""

from PIL import Image, ImageDraw, ImageFilter

W, H = 960, 600

# --- 1) soft gradient "wallpaper" ---
grad = Image.new("RGB", (W, H))
d = ImageDraw.Draw(grad)
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=(int(20 + 40 * t), int(30 + 110 * t), int(60 + 120 * t)))
grad = grad.filter(ImageFilter.GaussianBlur(2))
grad.save("docs/demo-gradient.png")

# --- 2) geometric tiles ---
tiles = Image.new("RGB", (W, H), (14, 20, 26))
d = ImageDraw.Draw(tiles)
palette = [(61, 220, 132), (31, 120, 160), (120, 160, 60), (24, 60, 90)]
size = 120
for row in range(H // size + 1):
    for col in range(W // size + 1):
        color = palette[(row + col) % len(palette)]
        x0 = col * size + 8
        y0 = row * size + 8
        d.rounded_rectangle([x0, y0, x0 + size - 16, y0 + size - 16], radius=22, fill=color)
tiles = tiles.filter(ImageFilter.GaussianBlur(0.6))
tiles.save("docs/demo-tiles.png")

print("wrote docs/demo-gradient.png and docs/demo-tiles.png")
