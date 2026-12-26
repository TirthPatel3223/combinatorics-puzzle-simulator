"""Second geometry fit, with the off-axis camera of layover.py: proportions, border width and corner radius.
  python tools/octahedra/refit.py <gem|photo> ...      -> fit-out/octahedra/refit.json
Prints border and corner as shares of the puzzle's radius and the proportions; the camera is free too."""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit, layover as L
FREE = dict(dual=['a'], lanlan4=['a'], hexagram=['a'])   # proportions left free, see proto.py
TWO = '--two' in sys.argv
RING = np.array([[np.cos(a), np.sin(a)] for a in np.arange(12) * np.pi / 6])

class Poly:
    """The puzzle straight from its planes, with stickers of border m and corner radius r."""
    def __init__(self, g, geo, m, r):
        q = fit.Model(g, **{**fit.DEF.get(g, {}), **geo}); self.R = q.R; n = np.array([p[0] for p in q.solid], float); l = np.linalg.norm(n, axis=1)
        self.n = n / l[:, None]; self.d = np.array([p[1] for p in q.solid]) / l; self.keys = list(range(len(l))); self.body = np.array([v for _, f in q.faces for v in f]); self.st = []; self.polys = q.polys; self.shape(m, r)
    def shape(self, m, r, edge=None):
        """edge: another border along the solid's own edges (--two); only to see what is left of the misfit."""
        self.st = []; ax = {}
        for t, p in self.polys:
            b = m if edge is None else np.where(self.onedge(t, p), edge, m)
            s = fit.inset(p, b + r); k = r
            if s is None: s = fit.inset(p, b); k = 0
            if s is None: continue
            if t not in ax: u = np.cross(self.n[t], [.3, .5, .81]); u /= np.linalg.norm(u); ax[t] = (u, np.cross(self.n[t], u))
            u, w = ax[t]
            if k > 0:
                c = np.stack([s @ u, s @ w], 1); c = (c[:, None] + k * RING[None]).reshape(-1, 2).astype(np.float32); h = cv2.convexHull(c)[:, 0]; s = h[:, :1] * u + h[:, 1:] * w + self.n[t] * self.d[t]
            self.st.append(dict(face=t, at=s))
        self.pts = np.concatenate([s['at'] for s in self.st]); self.cut = np.cumsum([0] + [len(s['at']) for s in self.st])
    def onedge(self, t, p):
        """Which sides of a sticker's cell lie on another face too."""
        out = []
        for i in range(len(p)):
            q = np.array([p[i], p[(i + 1) % len(p)]]); on = np.abs(q @ self.n.T - self.d).max(0) < 1e-6; on[t] = False; out.append(on.any())
        return np.array(out)
def seen_faces(m, x, mask):
    """Faces whose stickers the mask can show (white ones on white plastic are missing)."""
    fm, f = L.face_map(m, x, mask.shape); r = L.render(m, x, mask.shape); bad = []
    for i in np.nonzero(f > 0)[0]:
        z = (fm == i + 1) & (r == 2)
        if z.sum() and (mask[z] == 2).mean() < .25: bad.append(int(i))
    return bad
def start(k, p, mask, base, sat):
    for fn in ('e', 'f'):
        try: c = json.load(open(f'{fit.WORK}/{fn}.json')).get(k)
        except FileNotFoundError: c = None
        if c and 'cam' in c and not sat and not p.get('search'): q = max(mask.shape) / p['native']; return [np.array([*c['cam'][:3], *[v * q for v in c['cam'][3:6]], c['cam'][6], 0, 0])]
    if not sat and not p.get('search'): return [np.array([*c, 0, 0]) for _, c in fit.init(fit.Model(p['gem'], **fit.DEF.get(p['gem'], {})), mask, 12000)[:8]]
    # Only stickers known: try poses with the puzzle a little larger than what the mask shows.
    out = []; rng = np.random.default_rng(3); s = 100 / max(mask.shape); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); t = fit.soft(mk, 1.6)[0]; ys, xs = np.nonzero(mk == 2)
    cx, cy, e = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(np.ptp(xs), np.ptp(ys)) / 2
    for _ in range(16000):
        q = rng.normal(size=4); q /= np.linalg.norm(q); a = 2 * np.arccos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * a * (1 if q[0] > 0 else -1)
        c = np.array([*v, cx + rng.normal() * 3, cy + rng.normal() * 3, e / base.R * rng.uniform(.95, 1.15), .22 / base.R, 0, 0]); r = L.render(base, c, mk.shape); fm, _ = L.face_map(base, c, mk.shape)
        b = (r == 2).astype(np.float32); keep = np.ones(mk.shape, np.float32)
        for i in set(np.unique(fm)) - {0}:
            z = (fm == i) & (r == 2)
            if z.sum() and (mk[z] == 2).mean() < .25: keep[fm == i] = .25
        out.append((float((((cv2.GaussianBlur(b, (0, 0), 1.6) - t) ** 2) * keep).mean()), np.array([*c[:3], c[3] / s, c[4] / s, c[5] / s, *c[6:]])))
    out.sort(key=lambda x: x[0]); return [c for _, c in out[:4]]
def job(k):
    p, img, mask = L.load(k); g = p['gem']; sat = 'sat' in p; flat = not (sat or p.get('hull')); geo0 = {q: fit.DEF[g][q] for q in FREE.get(g, [])}
    base = Poly(g, geo0, 0, 0); R = base.R; base.shape(.035 * R, .02 * R); best = None
    for x in start(k, p, mask, base, sat):
        bad = seen_faces(base, x, mask) if sat else []; r = L.refine(base, mask, x, bad, flat)
        if best is None or r[1] < best[0]: best = (r[1], r[0])
    x = np.array([*best[1], .035 * R, .02 * R, *geo0.values(), *([.035 * R] if TWO else [])]); step = np.array([.03, .03, .03, 3, 3, 2, .03 / R, .04, .04, .008 * R, .008 * R] + [.03] * len(geo0) + [.008 * R] * TWO); names = list(geo0); memo = {}
    for sig, W in ((1.6, 330), (.9, 600)):
        s = min(1, W / max(mask.shape)); mk = cv2.resize(mask, None, fx=s, fy=s, interpolation=cv2.INTER_NEAREST); t = fit.soft(mk, sig); px = lambda y: [*y[:3], y[3] * s, y[4] * s, y[5] * s, max(1e-4, abs(y[6])), y[7], y[8]]
        fm, f = L.face_map(base, px(x), mk.shape); bad = seen_faces(base, px(x), mk) if sat else []; drop = [i for i in range(len(f)) if 0 < f[i] < .4 or i in bad]; keep = np.ones(mk.shape, np.float32); keep[np.isin(fm, [i + 1 for i in drop])] = 0
        def make(y):
            key = tuple(round(v, 4) for v in y[11:11 + len(names)])
            if key not in memo:
                if len(memo) > 80: memo.clear()
                memo[key] = Poly(g, dict(zip(names, key)), .03 * R, 0)
            memo[key].shape(abs(y[9]), abs(y[10]), abs(y[-1]) if TWO else None); return memo[key]
        def fun(d):
            y = x + d * step
            try: a, b = fit.soft(L.render(make(y), px(y), mk.shape), sig)
            except Exception: return 9.
            return float((((a - t[0]) ** 2) * keep).mean() + (.5 * ((b - t[1]) ** 2).mean() if flat else 0)) + .02 * max(0, abs(y[7]) - .5) + .02 * max(0, abs(y[8]) - .5) + .02 * max(0, abs(y[6]) * R - .5)
        for _ in range(2):
            n = len(x); r = minimize(fun, np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=600, xatol=.003, fatol=1e-9, adaptive=True)); x = x + r.x * step
    m = make(x); r = L.render(m, x[:9], mask.shape); fm, f = L.face_map(m, x[:9], mask.shape); bad = seen_faces(m, x[:9], mask) if sat else []; see = np.isin(fm, [i + 1 for i in range(len(f)) if f[i] > .5 and i not in bad]); ok = ~np.isin(fm, [i + 1 for i in bad])
    A, B = mask == 2, r == 2; ov = img.copy(); cs, _ = cv2.findContours(B.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov, cs, -1, (255, 0, 255), 1); diff = np.zeros_like(img); diff[A & B] = 200; diff[A & ~B] = (0, 0, 255); diff[B & ~A] = (255, 120, 0); os.makedirs(f'{fit.WORK}/refit', exist_ok=True); cv2.imwrite(f'{fit.WORK}/refit/{k}.png', np.hstack([img, ov, diff]))
    return k, dict(gem=g, px=max(img.shape), cam=x[:9].tolist(), border=abs(x[9]) / R, corner=abs(x[10]) / R, geo=dict(zip(names, x[11:].tolist())), edge=abs(x[-1]) / R if TWO else None, all=L.dice(A & ok, B & ok), square=L.dice(A & see, B & see), skipped=bad)
if __name__ == '__main__':
    ks = [k for a in sys.argv[1:] if a[0] != '-' for k in L.USE if k == a or str(L.PHOTOS[k]['gem']) == a] or L.USE; path = f"{fit.WORK}/refit{'-two' if TWO else ''}.json"; out = json.load(open(path)) if os.path.exists(path) else {}
    with ProcessPoolExecutor(min(len(ks), int(os.environ.get('OCTA_JOBS', 4)))) as ex:
        for q in as_completed([ex.submit(job, k) for k in ks]):
            k, r = q.result(); out[k] = r; print(f"{k:4} all {r['all']:.3f} square {r['square']:.3f} border {r['border']:.4f} corner {r['corner']:.4f} " + ' '.join(f'{a}={b:.4f}' for a, b in r['geo'].items()), r['skipped'] or '', f"edge border {r['edge']:.4f}" if r['edge'] else '', flush=True); json.dump(out, open(path, 'w'), indent=1)
