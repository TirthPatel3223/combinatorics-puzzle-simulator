"""Third fit of the LanLan 4x4 Octahedron: its small corner triangles have a narrower black border than the
large stickers, which refit.py's one border cannot show. Cut distance, both borders, both corner radii and the
camera together, starting from refit.json; then the small stickers alone, over their own neighbourhoods.
The model here has sharp edges; the app's borders now come from lanlan4_round.py, which adds the rounding.
  python tools/octahedra/lanlan4_fit.py            (after refit.py) -> $OCTA_OUT/small.json"""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit, layover as L, refit as F

UNIT_MM = 74 / 2 ** .5      # edge 74 mm; a corner is 1
HALF_GAP = .15              # config.ts: the app insets from the shrunk plastic

class Two(F.Poly):
    """Poly with its own border and corner radius for the small cells."""
    def shape2(self, m, r, sm, sr):
        polys = self.polys
        if not hasattr(self, 'small'): self.small = [self.area(p) < .03 for _, p in polys]
        self.polys = [q for q, s in zip(polys, self.small) if s]; self.shape(sm, sr); tiny = self.st
        self.polys = [q for q, s in zip(polys, self.small) if not s]; self.shape(m, r); self.polys = polys
        self.st = self.st + tiny; self.pts = np.concatenate([s['at'] for s in self.st]); self.cut = np.cumsum([0] + [len(s['at']) for s in self.st]); return len(tiny)
    @staticmethod
    def area(p): return np.linalg.norm(sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(p) - 1))) / 2

def job(k):
    p, img, mask = L.load(k); start = json.load(open(f'{fit.WORK}/refit.json'))[k]; flat = not ('sat' in p)
    cam = np.array(start['cam'], float); cam[3:6] *= max(img.shape) / start['px']
    R = Two('lanlan4', dict(a=.285), 0, 0).R
    # x = camera(9), border, corner, small border, small corner (model units), a
    x = np.array([*cam, start['border'] * R, start['corner'] * R, start['border'] * R * .5, start['corner'] * R * .5, start['geo']['a']])
    step = np.array([.02, .02, .02, 2, 2, 1.5, .02 / R, .03, .03, .006 * R, .006 * R, .008 * R, .006 * R, .008])
    memo = {}
    def make(y):
        a = round(float(y[13]), 4)
        if a not in memo:
            if len(memo) > 80: memo.clear()
            memo[a] = Two('lanlan4', dict(a=a), .03 * R, 0)
        memo[a].shape2(abs(y[9]), abs(y[10]), abs(y[11]), abs(y[12])); return memo[a]
    for sig, W, its in ((1.4, 420, 450), (.8, 700, 300)):
        s = min(1, W / max(mask.shape)); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); t = fit.soft(mk, sig)
        px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8]]
        def fun(d, idx, keep):
            y = x.copy(); y[idx] += d * step[idx]
            a, b = fit.soft(L.render(make(y), px(y), mk.shape), sig)
            return float((((a - t[0]) ** 2) * keep).mean() + (.5 * ((b - t[1]) ** 2).mean() if flat else 0))
        def run(idx, keep, its):
            n = len(idx); r = minimize(fun, np.zeros(n), args=(idx, keep), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=its, xatol=.01, fatol=1e-9, adaptive=True)); x[idx] += r.x * step[idx]
        run(np.arange(14), np.ones(mk.shape, np.float32), its)
        # The neighbourhoods of the small triangles only.
        m = make(x); big = np.zeros(mk.shape, np.uint8); f = L.facing(m, px(x)); pr = L.project(m.pts, px(x))
        n_small = m.shape2(abs(x[9]), abs(x[10]), abs(x[11]), abs(x[12]))
        for j in range(len(m.st) - n_small, len(m.st)):
            if f[m.st[j]['face']] > .3: L.fill(big, pr[m.cut[j]:m.cut[j + 1]], 1)
        keep = cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(W * .045) | 1,) * 2)).astype(np.float32)
        run(np.array([11, 12]), keep, 160)
        print(k, W, ' '.join(f'{v:.4f}' for v in x[9:]), flush=True)
    mm = lambda v: float(abs(v)) / R * UNIT_MM - 0
    return k, dict(a=float(x[13]), border=mm(x[9]) - HALF_GAP, corner=mm(x[10]), small_border=mm(x[11]) - HALF_GAP, small_corner=mm(x[12]))

if __name__ == '__main__':
    out = {}
    with ProcessPoolExecutor(2) as ex:
        for k, r in ex.map(job, ['lanlan4-black', 'lanlan4-white']):
            out[k] = r; print(k, ' '.join(f'{a}={b:.4f}' for a, b in r.items()), flush=True)
    json.dump(out, open(f'{fit.WORK}/small.json', 'w'), indent=1)
