"""python tools/twisted/lay.py out key...   the three visible sides of every marked photo laid flat, with rulers"""
import sys, os
DEPTH = float(os.environ.get("DEPTH", 1))
from marks import MARKS; from rect import *
PH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../dev-assets/twisted-mirrors/photos/'); keys = [k for k in MARKS if any(a in k for a in sys.argv[2:])]
s = Image.new('RGB', (3 * 570, 580 * len(keys)))
for r, k in enumerate(keys):
    im = ImageOps.exif_transpose(Image.open(PH + k)).convert('RGB'); x, e = camera(MARKS[k], im.size); print(k, e.round(1), x.round(3).tolist()); F = flat(im, x, depth=DEPTH)
    for i, n in enumerate(('top', 'front', 'right')): s.paste(ruled(F[n], n), (i * 570, r * 580))
    ImageDraw.Draw(s).text((5, r * 580 + 563), k, fill=(255, 255, 255))
s.save(sys.argv[1], quality=90)
