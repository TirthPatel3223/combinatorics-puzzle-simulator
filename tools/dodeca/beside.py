"""python tools/dodeca/beside.py out.png <photo> <shot> [<photo> <shot> ...]: photo above the model, each cropped to what is on it."""
import sys
import numpy as np
from PIL import Image
S = 640
def crop(f, shot):
    im = Image.open(f).convert('RGB')
    if shot: im = im.crop((0, 60, int(im.width * .72), im.height))
    a = np.asarray(im).astype(int)
    bg = a[4, 4]
    m = (np.abs(a - bg).max(2) > (70 if shot else 30))
    ys, xs = np.where(m)
    if len(ys):
        lo = lambda v: int(np.percentile(v, .3)); hi = lambda v: int(np.percentile(v, 99.7))
        im = im.crop((lo(xs) - 8, lo(ys) - 8, hi(xs) + 8, hi(ys) + 8))
    im.thumbnail((S, S)); return im
args = sys.argv[2:]
n = len(args) // 2
sheet = Image.new('RGB', (S * n, S * 2), 'white')
for i in range(n):
    sheet.paste(crop(args[2 * i], False), (S * i, 0)); sheet.paste(crop(args[2 * i + 1], True), (S * i, S))
sheet.save(sys.argv[1])
