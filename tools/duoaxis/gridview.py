"""Overlay a labelled 50 px grid on a photo, to read off rough face corners."""
import sys

from PIL import Image, ImageDraw

im = Image.open(sys.argv[1]).convert("RGB")
W, H = im.size
d = ImageDraw.Draw(im)
for x in range(0, W, 50):
    d.line([(x, 0), (x, H)], fill=(255, 0, 255) if x % 100 == 0 else (150, 120, 150), width=1)
    d.text((x + 2, 2), str(x), fill=(200, 0, 200))
for y in range(0, H, 50):
    d.line([(0, y), (W, y)], fill=(255, 0, 255) if y % 100 == 0 else (150, 120, 150), width=1)
    d.text((2, y + 2), str(y), fill=(200, 0, 200))
if W < 700:
    im = im.resize((W * 2, H * 2), Image.LANCZOS)
im.save(sys.argv[2])
