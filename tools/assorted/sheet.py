"""Contact sheet: python -I tools/assorted/sheet.py out.png cell cols file[@x0,y0,x1,y1]..."""
import sys; sys.stdout.reconfigure(encoding="utf-8")
from PIL import Image, ImageDraw
out, s, c, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
W = Image.new('RGB', (c * s, -(-len(fs) // c) * s), 'white'); d = ImageDraw.Draw(W)
for i, f in enumerate(fs):
    f, _, b = f.partition('@'); im = Image.open(f).convert('RGBA'); g = Image.new('RGBA', im.size, 'white'); g.alpha_composite(im); im = g.convert('RGB'); w, h = im.size
    if b: x = [float(q) for q in b.split(',')]; im = im.crop([int(x[0] * w), int(x[1] * h), int(x[2] * w), int(x[3] * h)])
    k = min(s / im.width, s / im.height); im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS); W.paste(im, (i % c * s, i // c * s)); d.text((i % c * s + 4, i // c * s + 2), f.split('/')[-1][:-4][-26:], fill='red', font_size=20)
W.save(out)
