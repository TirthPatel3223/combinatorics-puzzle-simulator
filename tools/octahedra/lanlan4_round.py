"""Fit of the LanLan 4x4 Octahedron's outer rounding, together with both sticker borders, on the BLACK puzzle
only (the white one is held out). The real plastic is rounded by a few mm along the octahedron's edges and at
its points. The model is a rolling ball of radius r: each face keeps a flat triangle that stops r/sqrt2 from
the edges, stickers are inset from that flat part (by the border, plus half the gap on sides that are cuts)
and the silhouette is the rounded one. Camera, borders, corner radii, cut distance and r are fitted.
  python tools/octahedra/lanlan4_round.py            (after refit.py) -> $OCTA_OUT/round.json"""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit, layover as L, refit as F

UNIT_MM = 74 / 2 ** .5      # edge 74 mm; a corner is 1
HALF_GAP = .15              # config.ts: cut faces stand back by half the gap
PHOTO = 'lanlan4-black'

def silhouette(r):
    """Points of the rounded solid: a ball of radius r rolled inside the octahedron |x|+|y|+|z| <= 1."""
    out = []; t = np.linspace(0, 1, 7)
    for axis in range(3):
        for s in (1, -1):
            v = np.zeros(3); v[axis] = s * (1 - 3 ** .5 * r); o = [i for i in range(3) if i != axis]
            def n(u, w): m = np.ones(3); m[axis] = s; m[o[0]] = u; m[o[1]] = w; return m / np.linalg.norm(m)
            out += [v + r * n(u, w) for u in 2 * t - 1 for w in 2 * t - 1]
    return np.array(out)

def clip(p, a, nn):
    """Part of the polygon on the side of the line through a that nn points to."""
    s = (p - a) @ nn; out = []
    for i in range(len(p)):
        j = (i + 1) % len(p)
        if s[i] >= -1e-12: out.append(p[i])
        if (s[i] > 1e-12 and s[j] < -1e-12) or (s[i] < -1e-12 and s[j] > 1e-12): out.append(p[i] + (p[j] - p[i]) * s[i] / (s[i] - s[j]))
    out = [q for i, q in enumerate(out) if np.linalg.norm(q - out[i - 1]) > 1e-7]
    return np.array(out) if len(out) >= 3 else None

class Round:
    """What layover.py needs of a mesh (body, pts, cut, st, n, d, R), for given borders and rounding."""
    def __init__(self, a):
        base = F.Poly('lanlan4', dict(a=a), 0, 0); self.n, self.d, self.keys, self.R = base.n, base.d, base.keys, base.R; self.polys = base.polys
        q = fit.Model('lanlan4', a=a); self.tri = {t: v for t, v in q.faces}
        self.area = [np.linalg.norm(sum(np.cross(p[i] - p[0], p[i + 1] - p[0]) for i in range(1, len(p) - 1))) / 2 for _, p in self.polys]
        self.flat_memo = {}
    def flat(self, r):
        """Every cell cut back to the flat part of its face: polygon, and which of its sides are rounding lines."""
        key = round(r, 5)
        if key in self.flat_memo: return self.flat_memo[key]
        out = []
        for (t, p), area in zip(self.polys, self.area):
            tri = self.tri[t]; c = tri.mean(0); inner = c + (1 - 3 ** .5 * r) * (tri - c); n = self.n[t]; lines = []
            for i in range(len(inner)):
                a, b = inner[i], inner[(i + 1) % len(inner)]; nn = np.cross(n, b - a); nn /= np.linalg.norm(nn)
                if (c - a) @ nn < 0: nn = -nn
                lines.append((a, nn))
            for a, nn in lines:
                p = clip(p, a, nn)
                if p is None: break
            if p is None: continue
            soft = [any(abs((p[i] - a) @ nn) < 1e-8 and abs((p[(i + 1) % len(p)] - a) @ nn) < 1e-8 for a, nn in lines) for i in range(len(p))]
            out.append((t, p, np.array(soft), area < .03))
        if len(self.flat_memo) > 40: self.flat_memo.clear()
        self.flat_memo[key] = out; return out
    def inset(self, t, p, margin):
        """p moved in by margin[i] on side i, within face t."""
        n = self.n[t]; c = p.mean(0); out = p
        for i in range(len(p)):
            a, b = p[i], p[(i + 1) % len(p)]; nn = np.cross(n, b - a); nn /= np.linalg.norm(nn)
            if (c - a) @ nn < 0: nn = -nn
            out = clip(out, a + margin[i] * nn, nn)
            if out is None: return None
        return out
    def shape(self, border, corner, small_border, small_corner, r):
        """All lengths in model units, as in the app: border and corner from the flat plastic, r the rounding."""
        hg = HALF_GAP / UNIT_MM; self.st = []; self.body = silhouette(r)
        for t, p, soft, small in self.flat(r):
            b, k = (small_border, small_corner) if small else (border, corner)
            margin = b + hg * ~soft
            s = self.inset(t, p, margin + k)
            if s is None: k = 0; s = self.inset(t, p, margin)
            if s is None: continue
            if k > 0:
                n = self.n[t]; u = np.cross(n, [.3, .5, .81]); u /= np.linalg.norm(u); w = np.cross(n, u)
                ring = np.stack([s @ u, s @ w], 1); ring = (ring[:, None] + k * F.RING[None]).reshape(-1, 2).astype(np.float32); h = cv2.convexHull(ring)[:, 0]
                s = h[:, :1] * u + h[:, 1:] * w + n * self.d[t]
            self.st.append(dict(face=t, at=s))
        self.pts = np.concatenate([s['at'] for s in self.st]); self.cut = np.cumsum([0] + [len(s['at']) for s in self.st])
        return self

MM = 1 / UNIT_MM
NAMES = ['border', 'corner', 'small_border', 'small_corner', 'a', 'round']
UNIT = np.array([MM, MM, MM, MM, 1, MM])                      # fitted numbers are mm except a

def job(r0):
    p, img, mask = L.load(PHOTO); start = json.load(open(f'{fit.WORK}/refit.json'))[PHOTO]
    cam = np.array(start['cam'], float); cam[3:6] *= max(img.shape) / start['px']
    x = np.array([*cam, 2.1, 1.9, .8, 1.2, .285, r0])
    step = np.array([.02, .02, .02, 2, 2, 1.5, .02, .03, .03, .25, .35, .2, .3, .006, .7])
    memo = {}
    def make(y):
        a = round(float(y[13]), 4)
        if a not in memo:
            if len(memo) > 60: memo.clear()
            memo[a] = Round(a)
        v = np.abs(y[9:]) * UNIT
        return memo[a].shape(v[0], v[1], v[2], v[3], v[5])
    for sig, W, its in ((1.6, 360, 700), (1.2, 500, 600), (.8, 800, 450)):
        s = min(1, W / max(mask.shape)); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); t = fit.soft(mk, sig)
        px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8]]
        def fun(d):
            y = x + d * step
            a, b = fit.soft(L.render(make(y), px(y), mk.shape), sig)
            return float(((a - t[0]) ** 2).mean() + .5 * ((b - t[1]) ** 2).mean())
        n = len(x)
        res = minimize(fun, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=its, xatol=.01, fatol=1e-9, adaptive=True)); x = x + res.x * step
    m = make(x); r = L.render(m, px_full(x), mask.shape); A, B = mask == 2, r == 2
    diff = np.zeros_like(img); diff[A & B] = 200; diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0)
    os.makedirs(f'{fit.WORK}/round', exist_ok=True); cv2.imwrite(f'{fit.WORK}/round/from-{r0}.png', np.hstack([img, diff]))
    out = dict(zip(NAMES, (float(v) for v in np.abs(x[9:]))))
    out.update(loss=float(res.fun), sticker=float(L.dice(A, B)), outline=float(L.dice(mask > 0, r > 0)), cam=x[:9].tolist(), px=max(img.shape))
    return r0, out

def px_full(y): return [*y[:6], max(1e-4, abs(y[6])), y[7], y[8]]

if __name__ == '__main__':
    starts = [float(a) for a in sys.argv[1:]] or [.5, 2.5, 4.5]
    out = {}
    with ProcessPoolExecutor(int(os.environ.get('OCTA_JOBS', 3))) as ex:
        for r0, r in ex.map(job, starts):
            out[str(r0)] = r; print(f'from r={r0}:', ' '.join(f'{k}={r[k]:.4f}' for k in NAMES + ['loss', 'sticker', 'outline']), flush=True)
    best = min(out.values(), key=lambda r: r['loss'])
    json.dump(dict(best=best, starts=out), open(f'{fit.WORK}/round.json', 'w'), indent=1)
    print('best:', ' '.join(f'{k}={best[k]:.4f}' for k in NAMES + ['sticker', 'outline']))
