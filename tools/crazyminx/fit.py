"""Fits the camera and the cut sizes of a crazy megaminx to photos (the fitter of tools/dodeca/fit.py, with circles).
  python tools/crazyminx/fit.py <spec>:<photo>[:x0,y0,x1,y1] ...     photo = path under dev-assets/crazyminx/photos
Specs: <rings><layer>, e.g. 1p = one circle, plane layers; 3b = three circles, ball layers; 1c = cone layers.
Stickerless photos: put `s` in front (s1p:...), the sizes then come from the thin seams.  -> fit-out/crazyminx/"""
import sys, os, json, shutil, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dodeca'))
import fit as F0, seams as S0, torch
from model import *
from specs import SPECS, make
START = {1: [(.45, .25, .61)], 2: [(.38, .22, .46), (.5, .42, .61)], 3: [(.32, .22, .37), (.42, .36, .47), (.52, .46, .61)]}
def spec(rings, kind):
    def cuts(q):
        z = 0 * q('r0'); out = [('cone', F, (z, torch.atan(q(f'r{i}')))) for i in range(rings)]
        if kind == 'p': return [('plane', F, (q('d'),))] + out
        if kind == 'b': r = 1 / q('b'); return [('ball', F, (q('d') + r, r))] + out
        return [('cone', F, (q('t'), q('a')))] + out
    layer = {'p': {'d': (.68, .55, .8)}, 'b': {'d': (.62, .3, .8), 'b': (.3, .02, 1.3)}, 'c': {'t': (-.3, -2., .6), 'a': (1.1, .6, 1.5)}}[kind]
    return lambda: make(cuts, {**layer, **{f'r{i}': START[rings][i] for i in range(rings)}})
for n in (1, 2, 3):
    for k in 'pbc': SPECS[f'{n}{k}'] = spec(n, k)
F0.OUT = 'fit-out/crazyminx'
if __name__ == '__main__':
    for a in sys.argv[1:]:
        p = a.split(':'); name, photo = p[0], 'dev-assets/crazyminx/photos/' + p[1]; box = [float(x) for x in p[2].split(',')] if len(p) > 2 else None
        d = os.path.basename(os.path.dirname(photo))[:22] + '-' + os.path.splitext(os.path.basename(photo))[0]
        try:
            if name[0] == 's':
                S0.seams(name[1:], photo, box); old = f"fit-out/dodeca/seams-{name[1:]}-{os.path.basename(os.path.dirname(photo))}-{os.path.splitext(os.path.basename(photo))[0]}"
            else: F0.fit(name, photo, box); old = f"{F0.OUT}/{name}-{os.path.splitext(os.path.basename(photo))[0]}-s"
            print('   =', d, flush=True)
            for e in ('png', 'json'): shutil.move(f'{old}.{e}', f'fit-out/crazyminx/{name}-{d}.{e}')
        except Exception as e: print(a, 'FAILED', repr(e)[:300], flush=True)
