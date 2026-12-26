"""Photos beside the model: python beside.py out.jpg height id=photo,photo ..."""
import sys, os, glob
from PIL import Image, ImageDraw
out, H, *rows = sys.argv[1:]; H = int(H)
D = 'dev-assets/bandaged42/'
def find(n):
    for p in glob.glob(D + '**/' + n + '.*', recursive=True):
        if not p.endswith('.json'): return p
def fit(im):
    im = im.convert('RGB'); return im.resize((max(1, im.width * H // im.height), H))
strips = []
for r in rows:
    i, ps = r.split('=')
    ims = [fit(Image.open(f'fit-out/bandaged/shots/{i}.corner.png'))] + [fit(Image.open(find(p))) for p in ps.split(',') if find(p)]
    s = Image.new('RGB', (sum(m.width + 4 for m in ims), H), 'red'); x = 0
    for m in ims: s.paste(m, (x, 0)); x += m.width + 4
    strips.append(s)
s = Image.new('RGB', (max(m.width for m in strips), len(strips) * (H + 4)), 'white')
for k, m in enumerate(strips): s.paste(m, (0, k * (H + 4)))
s.save(out, quality=85)
