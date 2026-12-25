"""Joint fit: camera pose of each photo + one set of gear/sticker constants, on the photos' own pixels.
Sticker masks are colour specific per face, so ridges between two colours pin the scale."""
import json, sys, numpy as np, cv2
from scipy.optimize import minimize
from pose import V, PH, OUT, proj
from rectify import TRI
import shape
from shapely.geometry import Polygon
FIT = {'GearOctahedronPhoto': ['xyz', 'xzY'], 'jaap': ['zYx', 'xYZ', 'YXZ'], 'jr272': ['xyz', 'xZy'], 'jr320': ['xyz', 'xzY']}
SC = {'GearOctahedronPhoto': .6, 'jaap': 2.0, 'jr272': .7, 'jr320': .7, 'jr194': .7, 'jr216': .7}
TINV = np.linalg.inv(np.vstack([TRI.T, np.ones(3)]))
def fpts(P, face): return (TINV @ np.vstack([P.T, np.ones(len(P))])).T @ np.array([V[k] for k in face], float)
def seed(w, face): return np.array(w) @ np.array([V[k] for k in face], float)
class Photo:
    def __init__(s, name, faces, p, c):
        s.name, s.faces, s.k = name, faces, SC[name]; im = cv2.imread(f'{PH}/{name}.jpg')
        if name.startswith('jr'): im = im[:634, :1130]
        s.im = cv2.resize(im, None, fx=s.k, fy=s.k, interpolation=cv2.INTER_AREA if s.k < 1 else cv2.INTER_CUBIC); s.c = np.array(c); s.p = np.r_[np.array(p, float), np.ones(8 - len(p))]; s.targets()
    def px(s, X, p=None): return (proj(s.p if p is None else p, X) + s.c) * s.k
    def targets(s):
        lab = cv2.cvtColor(cv2.GaussianBlur(s.im, (0, 0), .8), cv2.COLOR_BGR2LAB).astype(float); s.T = []; h, w = lab.shape[:2]
        for f in s.faces:
            def med(ws):
                r = []
                for q in ws:
                    for k in range(3):
                        x, y = s.px(seed(np.roll(q, k), f)[None])[0].astype(int)
                        if 3 <= x < w - 3 and 3 <= y < h - 3: r.append(np.median(lab[y - 2:y + 3, x - 2:x + 3].reshape(-1, 3), 0))
                return np.median(r, 0)
            col, blk = med([[.86, .07, .07], [.46, .46, .08], [.42, .48, .1]]), med([[.58, .21, .21], [.68, .16, .16]])
            d = col - blk; t = ((lab - blk) @ d) / (d @ d); off = np.linalg.norm(lab - blk - t[..., None] * d, axis=-1)
            m = np.clip((t - .35) / .3, 0, 1) * np.clip((55 - off) / 15, 0, 1)
            poly = s.px(np.array([seed(q, f) for q in np.eye(3) * 1.06 - .02]))
            reg = np.zeros((h, w), np.uint8); cv2.fillPoly(reg, [np.round(poly).astype(np.int32)], 1)
            if s.name == 'jr272' : cv2.circle(reg, (int(580 * s.k), int(448 * s.k)), int(20 * s.k), 0, -1)
            s.T.append((cv2.GaussianBlur((m * 255).astype(np.uint8), (0, 0), 1.5).astype(float) / 255, reg > 0, m))
    def render(s, St, f, p=None):
        im = np.zeros(s.im.shape[:2], np.uint8)
        for g in St:
            for q in shape.polys(g):
                cv2.fillPoly(im, [np.round(s.px(fpts(np.array(q.exterior.coords), f), p) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        return im
    def loss(s, St, p=None):
        L = 0
        for f, (T, reg, _) in zip(s.faces, s.T):
            r = cv2.GaussianBlur(s.render(St, f, p), (0, 0), 1.5).astype(float) / 255
            L += ((r - T)[reg] ** 2).mean()
        return L / len(s.faces)
    def dice(s, St):
        o = []
        for f, (_, reg, m) in zip(s.faces, s.T):
            a, b = (s.render(St, f) > 127) & reg, (m > .5) & reg; o.append(round(float(2 * (a & b).sum() / (a.sum() + b.sum())), 3))
        return o
    def fitpose(s, St, blurs=(5, 2), n=25):
        """Gauss-Newton on the blurred masks; the principal point is free too (the photos are cropped)."""
        from scipy.optimize import least_squares
        for bl in blurs:
            x0 = np.r_[s.p, s.c]; D = x0[5]; sc = np.r_[.004, .004, .004, .004, .004, .02 * D, .004 * x0[6], .004, 6, 6]
            T = [cv2.GaussianBlur(m, (0, 0), bl)[reg][::3] for _, reg, m in s.T]
            def put(q):
                x = x0 + q * sc; x[6] = (x0[6] + q[6] * sc[6]) * x[5] / D; s.p, s.c = x[:8], x[8:]
            def res(q):
                put(q); return np.r_[np.concatenate([cv2.GaussianBlur(s.render(St, f).astype(np.float32) / 255, (0, 0), bl)[reg][::3] - t for (f, (_, reg, _m), t) in zip(s.faces, s.T, T)]), q[8:] * .3, q[5] * .3]
            r = least_squares(res, np.zeros(10), diff_step=None, method='trf', x_scale=1.0, max_nfev=n, jac=lambda q: np.stack([(res(q + e) - res(q - e)) / (2 * .7) for e in np.eye(10) * .7], 1)); put(r.x)
        return r.cost
def unpack(x): return dict(v=x[:5], e=x[5:10], m=x[10], t=x[11], r=.006)
if __name__ == '__main__':
    P0 = json.load(open(f'{OUT}/poses0.json')); ph = [Photo(n, f, P0[n]['p'], P0[n]['c']) for n, f in FIT.items()]
    x = np.array([0.30, 0.49, 0.066, 0.22, 0.016, 0.30, 0.49, 0.062, 0.18, 0.022, 0.016, 0.125])
    for it in range(3):
        St = shape.stickers(unpack(x))
        for q in ph:
            q.fitpose(St, (6, 3, 1.5) if it == 0 else (2, 1.2)); q.targets()
        print('poses', {q.name: q.dice(St) for q in ph}, flush=True)
        def L(y):
            try: S_ = shape.stickers(unpack(y))
            except Exception: return 9
            return sum(q.loss(S_) for q in ph)
        r = minimize(L, x, method='Nelder-Mead', options=dict(maxfev=250, initial_simplex=np.vstack([x] + [x * (1 + (.05 if it < 2 else .02) * (np.arange(12) == j)) for j in range(12)]))); x = r.x
        St = shape.stickers(unpack(x)); print(it, round(r.fun, 4), np.round(x, 4).tolist(), {q.name: q.dice(St) for q in ph}, flush=True)
        json.dump(dict(x=list(x), poses={q.name: dict(p=list(q.p), c=list(q.c)) for q in ph}), open(f'{OUT}/joint.json', 'w'))
    for q in ph:
        o = q.im.copy()
        for f in q.faces: cv2.drawContours(o, cv2.findContours((q.render(St, f) > 127).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, (255, 0, 255), 1)
        cv2.imwrite(f'{OUT}/joint_{q.name}.png', o)
