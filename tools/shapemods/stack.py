"""Stacks pictures into one sheet: stack.py out.png columns width files..."""
import sys
from PIL import Image
out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); a = []
for f in sys.argv[4:]:
    i = Image.open(f).convert('RGB'); a.append(i.resize((W, i.height * W // i.width), 3))
rows = [a[i:i + cols] for i in range(0, len(a), cols)]; S = Image.new('RGB', (W * cols, sum(max(i.height for i in r) for r in rows)), 'white'); y = 0
for r in rows:
    for k, i in enumerate(r): S.paste(i, (k * W, y))
    y += max(i.height for i in r)
S.save(out)
