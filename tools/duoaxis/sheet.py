"""Contact sheet of images: python -I sheet.py <src-dir> <out.png> [names...]."""
import os
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
names = sys.argv[3:] or sorted(os.listdir(src))
W = 600
cells = []
for n in names:
    im = Image.open(os.path.join(src, n)).convert("RGB")
    im = im.resize((W, int(im.height * W / im.width)))
    cells.append((n, im))
cols = 3
H = max(c[1].height for c in cells)
sheet = Image.new("RGB", (cols * W, ((len(cells) + cols - 1) // cols) * H), (90, 90, 90))
d = ImageDraw.Draw(sheet)
for i, (n, im) in enumerate(cells):
    x, y = (i % cols) * W, (i // cols) * H
    sheet.paste(im, (x, y))
    d.rectangle([x, y, x + 330, y + 16], fill=(0, 0, 0))
    d.text((x + 3, y + 3), n, fill=(255, 255, 255))
sheet.save(out)
