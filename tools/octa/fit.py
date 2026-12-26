"""Fit cut depth d, height h, sticker border and corner radius (and the camera) to each photo.
  python tools/octa/fit.py [photo|puzzle ...]   -> fit-out/octa/fit.json, fit-out/octa/fit/<photo>.png"""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np, cv2
cv2.setNumThreads(1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photo as P, model as M
V = 2 * M.R2 - 1; D45, DPLUS, D30 = M.R2 - 1, 1 / (1 + 2 * M.R2), (M.R3 - 1) / 4   # the cubes' own cut depths, half the cube's edge = 1
START = {'om1': (D45, M.R2), 'om1p': (DPLUS, M.R2), 'om2': (D45, V), 'om2p': (DPLUS, V), 'om3': (D45, M.R2), 'om4': (D45, M.R2), 'om30': (D30, V)}
FREEM = {'om2p': M.R2 * DPLUS, 'om30': 2 * D30, 'om1p': M.R2 * DPLUS}   # half width of the middle strip of an edge
FREEH = {'om3'}   # only here can a photo tell height and cut depth apart: elsewhere it sees d / h only
def shape(p, border, corner, d, h, m=None):
    planes, C = M.puzzle(p, d, h, m, (1 + M.R2) * DPLUS if p == 'om1p' else None); st = []
    for i, k, q in M.stickers(planes, C):
        s = P.inset(q, border + corner); r = corner
        if s is None: s = P.inset(q, border); r = 0
        if s is None: continue
        n = planes[i][0] / np.linalg.norm(planes[i][0]); u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u); off = s[0] @ n
        if r > 0:
            c = np.stack([s @ u, s @ w], 1); c = (c[:, None] + r * P.RING[None]).reshape(-1, 2).astype(np.float32); hu = cv2.convexHull(c)[:, 0]; s = hu[:, :1] * u + hu[:, 1:] * w + n * off
        st.append((i, k, s))
    return P.Shape(planes, np.concatenate(M.face_polys(planes)), st)
def job(k):
    p, img, mask = P.load(k); z = p['puzzle']; d, h = START[z]; flat = 'hull' not in p; memo = {}
    base = shape(z, .035, .03, d, h); R = base.R
    def make(v):
        key = (round(abs(v[0]), 4), round(abs(v[1]), 4), round(v[2], 4), round(v[3], 4) if z in FREEH else h, round(v[3], 4) if z in FREEM else None)
        if key not in memo:
            if len(memo) > 90: memo.clear()
            memo[key] = shape(z, *key)
        return memo[key]
    best = None; cam = np.array([.04, .04, .04, 4, 4, 4, .03 / R, .05, .05])
    old = json.load(open('fit-out/octa/fit.json')).get(k) if '--keep' in sys.argv else None
    if old: best = (0, np.array(old['cam']))
    else:
        c = [P.refine(lambda _: base, c, cam, mask, outline=.5 if flat else .15, levels=((2, 110),), rounds=1)[::-1] for c in P.guess(base, mask, 1500 if 'seed' in p else 6000, outline=1 if flat else .5, keep=8 if 'seed' in p else 14, near=p.get('seed'))]; c.sort(key=lambda q: q[0])
        for _, c in c[:3]:
            x, v = P.refine(lambda _: base, c, cam * .5, mask, outline=.5 if flat else .15, levels=((2, 220),), rounds=1)
            if best is None or v < best[0]: best = (v, x)
    x = np.array([*best[1], .035, .03, d, *([h] if z in FREEH else []), *([FREEM[z]] if z in FREEM else [])]); step = np.array([*cam * .6, .008, .01, .02, *([.03] if z in FREEH or z in FREEM else [])])
    x, v = P.refine(make, x, step, mask, outline=.5 if flat else .1, levels=((1.6, 320), (1., 520)), rounds=1); m = make(x[9:]); r = P.render(m, x[:9], mask.shape); ok = mask != 3; A, B = (mask == 2) & ok, (r == 2) & ok
    fm, f = P.face_map(m, x[:9], mask.shape); see = np.isin(fm, np.nonzero(f > .45)[0] + 1)
    os.makedirs('fit-out/octa/fit', exist_ok=True); cv2.imwrite(f'fit-out/octa/fit/{k}.png', P.sheet(img, mask, r))
    return k, dict(puzzle=z, cam=x[:9].tolist(), border=abs(x[9]), corner=abs(x[10]), d=x[11], h=x[12] if z in FREEH else h, m=x[12] if z in FREEM else None, all=P.dice(A, B), square=P.dice(A & see, B & see))
if __name__ == '__main__':
    a = [q for q in sys.argv[1:] if q[0] != '-']; ks = [k for k in P.PHOTOS if not a or k in a or P.PHOTOS[k]['puzzle'] in a]; path = 'fit-out/octa/fit.json'; os.makedirs('fit-out/octa', exist_ok=True); out = json.load(open(path)) if os.path.exists(path) else {}
    with ProcessPoolExecutor(min(len(ks), max(2, os.cpu_count() - 3))) as ex:
        for q in as_completed([ex.submit(job, k) for k in ks]):
            k, r = q.result(); out[k] = r; print(f"{k:4} {r['puzzle']:5} all {r['all']:.3f} square {r['square']:.3f} d {r['d']:.4f} h {r['h']:.4f} border {r['border']:.4f} corner {r['corner']:.4f}" + (f" m {r['m']:.4f}" if r['m'] else ''), flush=True)
    json.dump(out, open(path, 'w'), indent=1)
