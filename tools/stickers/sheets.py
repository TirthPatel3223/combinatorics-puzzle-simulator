"""Lays pictures out on sheets: sheets.py <list.json of [id, file]> <out dir> <pictures per sheet> <size>"""
import json, sys
from PIL import Image

src, out, per, size = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
items = json.load(open(src))
cols = {12: 4, 20: 5, 30: 6}.get(per, max(1, round((per * 1.25) ** 0.5)))
for n in range(0, len(items), per):
    part = items[n : n + per]
    sheet = Image.new("RGB", (cols * size, -(-len(part) // cols) * size), "#dfe3ea")
    for i, (_, f) in enumerate(part):
        sheet.paste(Image.open(f).resize((size, size)), (i % cols * size, i // cols * size))
    sheet.save(f"{out}/sheet-{n // per + 1:02d}.jpg", quality=88)
