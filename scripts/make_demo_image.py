"""Generate demo images for screenshots / manual testing."""

from PIL import Image, ImageDraw, ImageFilter

W, H = 1024, 640
img = Image.new("RGB", (W, H))
d = ImageDraw.Draw(img)

# sky gradient
for y in range(H):
    t = y / H
    r = int(18 + 40 * t)
    g = int(32 + 90 * t)
    b = int(48 + 70 * t)
    d.line([(0, y), (W, y)], fill=(r, g, b))

# sun glow
glow = Image.new("RGB", (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([W - 380, 60, W - 60, 380], fill=(120, 180, 90))
img = Image.composite(
    Image.new("RGB", (W, H), (70, 120, 60)),
    img,
    glow.convert("L").filter(ImageFilter.GaussianBlur(90)),
)

d = ImageDraw.Draw(img)
# mountains
d.polygon([(0, 470), (240, 250), (430, 430), (600, 210), (820, 420), (1024, 300), (1024, 640), (0, 640)], fill=(20, 40, 48))
d.polygon([(0, 540), (300, 360), (520, 520), (760, 380), (1024, 520), (1024, 640), (0, 640)], fill=(12, 26, 32))
# water reflection
d.rectangle([0, 560, W, H], fill=(10, 30, 44))
for i in range(30):
    y = 570 + i * 2
    d.line([(0, y), (W, y)], fill=(16 + i, 44 + i, 58 + i))

img = img.filter(ImageFilter.GaussianBlur(0.4))
img.save("docs/demo-lake.png")
print("wrote docs/demo-lake.png", img.size)
