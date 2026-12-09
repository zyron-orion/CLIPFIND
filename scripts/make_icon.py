"""Generate the fallback vector CLIPFIND icon (rounded mark with a cyan C).

The shipped icon is the 3D artwork in `icon-source.png`; this script is kept
for regenerating a flat, brand-coloured fallback if that asset is unavailable.
"""

import math
from PIL import Image, ImageDraw, ImageFilter

SIZE = 1024
BG_TOP = (12, 18, 24)
BG_BOTTOM = (22, 32, 40)
CYAN = (56, 189, 248)
CYAN_DARK = (3, 105, 161)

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
gd.ellipse([-160, -220, SIZE + 160, 520], fill=(30, 100, 140, 46))
canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))

# --- The mark: a C that doubles as a magnifier lens ---
layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
ld = ImageDraw.Draw(layer)
cx, cy = SIZE / 2, SIZE / 2 + 4
centerline = 250
thickness = 126
# PIL thickens an arc inwards, so the bounding box is the centreline + half.
radius = centerline + thickness / 2
box = [cx - radius, cy - radius, cx + radius, cy + radius]
# The ring is open between 335° and 45°; the handle continues from 45°.
ld.arc(box, start=45, end=335, fill=CYAN, width=thickness)

angle = math.radians(45)
x1 = cx + centerline * math.cos(angle)
y1 = cy + centerline * math.sin(angle)
length = 160
x2 = cx + (centerline + length) * math.cos(angle)
y2 = cy + (centerline + length) * math.sin(angle)
ld.line([(x1, y1), (x2, y2)], fill=CYAN, width=thickness)

# Round caps on the handle and on the open end of the C.
for x, y in (
    (x1, y1),
    (x2, y2),
    (cx + centerline * math.cos(math.radians(335)), cy + centerline * math.sin(math.radians(335))),
):
    ld.ellipse(
        [x - thickness / 2, y - thickness / 2, x + thickness / 2, y + thickness / 2],
        fill=CYAN,
    )

# soft outer glow around the mark
halo = layer.filter(ImageFilter.GaussianBlur(46))
canvas.alpha_composite(halo)
canvas.alpha_composite(layer)

canvas.save("icon-fallback.png")
print("wrote icon-fallback.png")
