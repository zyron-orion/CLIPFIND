"""Generate the CLIPFIND app icon (rounded mark with a neon-green C)."""

import math
from PIL import Image, ImageDraw, ImageFilter

SIZE = 1024
BG_TOP = (12, 18, 24)
BG_BOTTOM = (22, 32, 40)
GREEN = (61, 220, 132)
GREEN_DARK = (26, 140, 84)

canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))

# Vertical gradient body
body = Image.new("RGB", (SIZE, SIZE))
draw = ImageDraw.Draw(body)
for y in range(SIZE):
    t = y / (SIZE - 1)
    color = tuple(int(BG_TOP[i] + (BG_BOTTOM[i] - BG_TOP[i]) * t) for i in range(3))
    draw.line([(0, y), (SIZE, y)], fill=color)

# Rounded mask
mask = Image.new("L", (SIZE, SIZE), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, SIZE, SIZE], radius=224, fill=255)
canvas.paste(body, (0, 0), mask)

# Subtle inner highlight
glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([-160, -220, SIZE + 160, 520], fill=(40, 120, 90, 46))
canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))

# --- The mark: a thick C with a clipboard bar ---
layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
ld = ImageDraw.Draw(layer)
cx, cy = SIZE / 2, SIZE / 2 + 8
radius = 268
thickness = 128
# arc from 42° to 318° (open on the right)
box = [cx - radius, cy - radius, cx + radius, cy + radius]
ld.arc(box, start=40, end=320, fill=GREEN, width=thickness)

# PIL strokes the arc with flat ends, which is exactly the cut we want.

# Clipboard bar inside the C
bar_w, bar_h = 168, 46
ld.rounded_rectangle(
    [cx - bar_w / 2 + 6, cy - bar_h / 2, cx + bar_w / 2 + 6, cy + bar_h / 2],
    radius=23,
    fill=GREEN,
)

# soft outer glow around the mark
halo = layer.filter(ImageFilter.GaussianBlur(46))
canvas.alpha_composite(halo)
canvas.alpha_composite(layer)

canvas.save("icon-source.png")
print("wrote icon-source.png")
