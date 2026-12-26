"""Photos with a grid of tenths, to read outline hints off: python -I grid.py out.png cell file[@crop]..."""
import sys
from PIL import Image, ImageDraw
o, s, *fs = sys.argv[1:]; s = int(s); C = min(3, len(fs)); W = Image.new('RGB', (C * s, -(-len(fs) // C) * s), 'white')
for i, f in enumerate(fs):
    f, _, b = f.partition('@'); im = Image.open(f).convert('RGBA'); g = Image.new('RGBA', im.size, 'white'); g.alpha_composite(im); im = g.convert('RGB'); w, h = im.size
    if b: x = [float(q) for q in b.split(',')]; im = im.crop([int(x[0] * w), int(x[1] * h), int(x[2] * w), int(x[3] * h)])
    k = min(s / im.width, s / im.height); im = im.resize((int(im.width * k), int(im.height * k))); d = ImageDraw.Draw(im)
    for j in range(1, 20): d.line([(im.width * j / 20, 0), (im.width * j / 20, im.height)], fill='red' if j % 2 == 0 else '#f0a0a0'); d.line([(0, im.height * j / 20), (im.width, im.height * j / 20)], fill='red' if j % 2 == 0 else '#f0a0a0')
    W.paste(im, (i % C * s, i // C * s))
W.save(o)
