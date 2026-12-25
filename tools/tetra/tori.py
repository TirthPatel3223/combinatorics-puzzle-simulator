"""The round body of the Tori Pyraminx: ball radius, radius of the ball that trims the corners, blend of the edges, size and flare of the holes, and where the cuts
run, fitted to colours and outline of two photos at once.   python tools/tetra/tori.py"""
import json, math, sys, numpy as np, cv2, numba
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import minimize
s2, s6 = math.sqrt(2), math.sqrt(6)
V = np.array([[0, 1, 0], [-s6 / 3, -1 / 3, s2 / 3], [s6 / 3, -1 / 3, s2 / 3], [0, -1 / 3, -2 * s2 / 3]]); N = -V
BASE = 'dev-assets/pyr29/photos/qiyi-tori-pyraminx_'
PHOTOS = {'box': ('0.png', (.54, .2, .95, .66)), 'dark': ('4.jpg', (.26, .42, .74, .89))}
HUES = {3: (20, 36), 1: (168, 8), 0: (45, 85), 2: (108, 125)}   # yellow F, red R, green D, blue L
def load(k, W=150):
    f, (x0, y0, x1, y1) = PHOTOS[k]; im = cv2.imread(BASE + f, cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: a = im[..., 3:] / 255.; im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    m = max(im.shape[:2]); im = im[int(y0 * m):int(y1 * m), int(x0 * m):int(x1 * m)]; s = W / max(im.shape[:2]); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    h, sat, v = [x.astype(int) for x in cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))]; lab = np.full(h.shape, -1)
    for i, (lo, hi) in HUES.items():
        if k == 'dark' and i == 2: continue   # blue ground
        lab[((h - lo) % 180 <= (hi - lo) % 180) & (sat > 110) & (v > 90)] = i
    out = np.full(lab.shape, -1)
    for i in HUES:
        n, c, st, _ = cv2.connectedComponentsWithStats((lab == i).astype(np.uint8))
        if n > 1:
            j = 1 + st[1:, 4].argmax()
            if st[j, 4] > .004 * lab.size: out[cv2.morphologyEx((c == j).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0] = i
    return im, out
@numba.njit(cache=True)
def value(x, y, z, g, N):
    ball, blend, hole, flare = g[0], g[1], g[2], g[3]; d = np.empty(5); far = -1e9; top = -1e9
    for i in range(4):
        a, b, c = x - N[i, 0] * (1 - ball), y - N[i, 1] * (1 - ball), z - N[i, 2] * (1 - ball); d[i] = math.sqrt(a * a + b * b + c * c) - ball; far = max(far, d[i]); t = x * N[i, 0] + y * N[i, 1] + z * N[i, 2]; top = max(top, t)
    q = x * x + y * y + z * z; d[4] = math.sqrt(q) - g[4]; far = max(far, d[4]); s = 0.
    for i in range(5): s += math.exp((d[i] - far) / blend)
    b = far + blend * math.log(s); h = hole - math.sqrt(max(0., q - top * top)); m = max(b, h); r = m + flare * math.log(math.exp((b - m) / flare) + math.exp((h - m) / flare)); return max(r, .6 - math.sqrt(q))
@numba.njit(cache=True)
def trace(M, cx, cy, s, w, g, N, H, W):
    out = np.full((H, W), -1, np.int64); gap = np.zeros((H, W)); eye = 1 / max(w, 1e-4)
    for i in range(H):
        for j in range(W):
            dx, dy, dz = (j - cx) / s, -(i - cy) / s, -eye; l = math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l; t = eye - 3.2; pv = 1.
            for _ in range(90):
                a, b, c = dx * t, dy * t, eye + dz * t; x, y, z = M[0, 0] * a + M[1, 0] * b + M[2, 0] * c, M[0, 1] * a + M[1, 1] * b + M[2, 1] * c, M[0, 2] * a + M[1, 2] * b + M[2, 2] * c; v = value(x, y, z, g, N)
                if v < .004: 
                    if x * x + y * y + z * z > .49:
                        best = -9.; k = 0
                        for f in range(4):
                            u = x * N[f, 0] + y * N[f, 1] + z * N[f, 2]
                            if u > best: best = u; k = f
                        out[i, j] = k; e = 9.
                        for f in range(4): e = min(e, abs(-x * N[f, 0] - y * N[f, 1] - z * N[f, 2] - g[5]))
                        gap[i, j] = e
                    break
                t += max(.006, v * .8)
                if t > eye + 3.2: break
    return out, gap
def cut_of(g):
    lo, hi = 1., 3.
    for _ in range(40):
        m = (lo + hi) / 2; p = V[0] * m; big = np.array([g[0], g[1], 1e-6, 1e-3, g[4]])
        if value(p[0], p[1], p[2], big, N) < 0: lo = m
        else: hi = m
    return -lo / 3
def view(x, g, shape): return trace(cv2.Rodrigues(np.array(x[:3]))[0], x[3], x[4], x[5], abs(x[6]), np.r_[g, cut_of(g)], N, *shape)
B = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
def err(x, g, lab, blue, s): f, _ = view(x, g, lab.shape); return sum(float(((B(f == i, s) - B(lab == i, s)) ** 2).mean()) for i in range(4) if blue or i != 2)
def nm(f, x, st, it):
    n = len(x); r = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=it, xatol=.004, fatol=1e-9, adaptive=True)); return r.fun, x + r.x * st
G0 = np.array([2.3, .19, .3, .13, 1.75]); ST = np.array([.09, .09, .09, 3, 3, 3, .04])
def pose(a):
    k, seed = a; _, lab = load(k, 60); rng = np.random.default_rng(seed); ys, xs = np.nonzero(lab >= 0); c = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2; s = max(np.ptp(xs), np.ptp(ys)) / 3.1; got = []
    for _ in range(60):   # the colours tell which face is in front
        q = rng.normal(size=3); q *= rng.uniform(0, 1.1) / np.linalg.norm(q); x = np.r_[q, c, s, .08]; got.append((err(x, G0, lab, k == 'box', 1.6), x))
    got.sort(key=lambda t: t[0]); return k, min((nm(lambda y: err(y, G0, lab, k == 'box', 1.5), x, ST, 160) for _, x in got[:3]), key=lambda t: t[0])
def camera(a):
    k, x, g, W, s = a; lab = load(k, W)[1]; z = W / 60; up = np.array([1, 1, 1, z, z, z, 1]); f = lambda y: err(y * up, g, lab, k == 'box', s); rng = np.random.default_rng(3)
    if W == 60: x = min([x, *(x + rng.normal(size=7) * ST * [2.5, 2.5, 2.5, .6, .6, .6, .5] for _ in range(50))], key=f)
    return nm(f, x, ST * (.7 if W == 60 else .3), 130)[1]
if __name__ == '__main__':
    best = json.load(open('fit-out/toribest.json')); keys = list(PHOTOS); cams = dict(zip(keys, map(np.array, best[3]))); g = np.array(best[2])   # from toriscan.py: the best of a grid of shapes
    low = lambda g: np.maximum(g, [1.2, .02, .05, .02, 1.2])
    with ProcessPoolExecutor(2) as ex:
        for W, s, it in ((60, 1.4, 2), (100, 1.4, 2), (140, 1.4, 1)):
            z = W / 60; labs = {k: load(k, W)[1] for k in keys}; up = np.array([1, 1, 1, z, z, z, 1])
            for _ in range(it):   # the cameras one by one, then the body, by turns
                cams.update(zip(keys, ex.map(camera, [(k, cams[k], g, W, s) for k in keys])))
                e, g = nm(lambda y: sum(err(cams[k] * up, low(y), labs[k], k == 'box', s) for k in keys), g, np.array([.2, .03, .03, .03, .08]), 90); g = low(g)
            print(W, round(e, 5), np.round(g, 3), flush=True)
    t = []
    for k in keys:
        im, lab = load(k, 420); z = 7; x = np.r_[cams[k][:3], cams[k][3:6] * z, cams[k][6]]; f, gap = view(x, g, lab.shape); on = [i for i in range(4) if k == 'box' or i != 2]; hit = sum(((f == i) & (lab == i)).sum() for i in on); print(k, 'Dice', round(2 * hit / sum((f == i).sum() + (lab == i).sum() for i in on), 3))
        ov = im.copy(); ov[cv2.morphologyEx((f + 1).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)) > 0] = (255, 0, 255); ov[(gap < .012) & (f >= 0)] = (0, 0, 0); p = np.full((420, 420, 3), 255, np.uint8); p[:ov.shape[0], :ov.shape[1]] = ov; t.append(p); q = p * 0 + 255; q[:ov.shape[0], :ov.shape[1]] = im; t.append(q)
    cv2.imwrite('fit-out/tori.png', np.hstack(t)); print('tori:', dict(zip(['ball', 'blend', 'hole', 'flare', 'trim'], np.round(g, 3))))
