"""The sizes of the Lefun Centrosphere from its photos: python tools/assorted/cagefit.py [photo ...]
The solid is a cube less a trench round the ball on every side (inside the hole's wall, outside the ball, above a sloping floor) and
less the slits the frame keeps from the edges' fins. It is ray-marched; compared are its lines with the strong lines of the photo."""
import os, sys; os.environ.setdefault('OMP_NUM_THREADS', '1'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.optimize import minimize, least_squares
from scipy.spatial.transform import Rotation as R
from birdfit import first
from pose import project
B = 'dev-assets/walls11/photos/'
V = lambda **k: {tuple(int(x + '1') if x != '0' else 0 for x in s): (u / 1400, v / 1400) for s, (u, v) in k.items()}
# corners read off by eye (left, right, top ...), in 1400ths of the picture
A = {'m1': ('museum/08202-01.jpg', None, {(-1, 1, 1): (25, 235), (1, 1, 1): (655, 500), (1, 1, -1): (1375, 265), (-1, 1, -1): (740, 2), (1, -1, 1): (675, 1395), (-1, -1, 1): (95, 1050), (1, -1, -1): (1305, 1055)}),
     'm2': ('museum/08202-02.jpg', None, {(-1, 1, 1): (15, 215), (1, 1, 1): (755, 485), (1, 1, -1): (1395, 180), (-1, 1, -1): (700, 2), (1, -1, 1): (775, 1395), (-1, -1, 1): (65, 1085), (1, -1, -1): (1375, 1000)}),
     'm3': ('museum/08202-03.jpg', None, {(-1, 1, 1): (0, 255), (1, 1, 1): (835, 540), (1, 1, -1): (1390, 205), (-1, 1, -1): (610, 2)})}
NAMES = ['ball', 'hole', 'floor', 'slope', 'cut', 'step']; P0 = np.array([.68, .8, .52, .9, .235, 1.0]); S = 200
if os.environ.get('START'): P0 = np.array([float(v) for v in os.environ['START'].split(',')])
def solid(P, s):
    rb, rh, f0, k, c, st = s; a = np.abs(P); q = a * a; n2 = q.sum(-1); out = a.max(-1) < 1; r = np.sqrt(np.maximum(n2[..., None] - q, 0)); far = n2 > rb * rb
    tr = np.zeros(out.shape, bool)
    for i in range(3): tr |= (r[..., i] < rh) & (a[..., i] > f0 + k * (r[..., i] - .5)); j, l = (i + 1) % 3, (i + 2) % 3; tr |= (r[..., j] < rh) & (r[..., l] < rh) & (r[..., i] > st) & (a[..., i] < c + .01)
    return out & ~(tr & far)
def label(P, s):
    """Which piece: beyond the stepped cuts or not."""
    rb, rh, f0, k, c, st = s; o = np.zeros(P.shape[:-1], int)
    for i in range(3): a = P[..., i]; r2 = (P * P).sum(-1) - a * a; h = np.where(r2 < st * st, c, 0); o = o * 3 + (a > h) + 2 * (a < -h)
    return o
def draw(cam, s, w, h, n=120):
    M = R.from_rotvec(cam[:3]).as_matrix(); f = np.exp(cam[6]) * w; y, x = np.mgrid[:h, :w] + .5; d = np.stack([(x - w / 2) / f - cam[3], (h / 2 - y) / f - cam[4], -np.ones_like(x)], -1) @ M; o = np.array([0, 0, np.exp(cam[5])]) @ M
    with np.errstate(all='ignore'): a, b = (-1 - o) / d, (1 - o) / d; t0 = np.minimum(a, b).max(-1); t1 = np.maximum(a, b).min(-1)
    i = t1 > t0; O, D = o, d[i]; lo, hi = t0[i], t1[i]; T = np.full(lo.shape, np.nan); st = (hi - lo) / n; st = np.minimum(st, .02); left = np.arange(len(lo)); t = lo + 1e-4
    for _ in range(n + 60):
        hit = solid(O + t[left, None] * D[left], s); T[left[hit]] = t[left[hit]]; left = left[~hit]
        if not len(left): break
        t[left] += .018; left = left[t[left] < hi[left]]
    a, b = T - .018, T.copy()
    for _ in range(6): m = (a + b) / 2; g = solid(O + m[:, None] * D, s); b = np.where(g, m, b); a = np.where(g, a, m)
    ok = ~np.isnan(T); Z = np.full((h, w), 99.); L = np.full((h, w), -1); F = np.full((h, w), -1); P = O + b[:, None] * D; z = Z[i]; z[ok] = b[ok]; Z[i] = z; l = L[i]; l[ok] = label(P[ok], s); L[i] = l; e = F[i]; e[ok] = np.abs(P[ok]).argmax(-1); F[i] = e
    return Z, L, F
def lines(Z, L, F):
    e = np.zeros(Z.shape)
    for ax in (0, 1): e = np.maximum(e, (np.abs(np.diff(Z, axis=ax, append=np.take(Z, [-1], ax))) > .06) | (np.diff(L, axis=ax, append=np.take(L, [-1], ax)) != 0) | (np.diff(F, axis=ax, append=np.take(F, [-1], ax)) != 0))
    return e.astype(np.float32)
def load(k):
    f, _, m = A[k]; im = cv2.imdecode(np.fromfile(B + f, np.uint8), 1); h = int(S * im.shape[0] / im.shape[1]); im = cv2.resize(im, (S, h), interpolation=cv2.INTER_AREA); cam, e = first({p: (u / 1400, v / 1400) for p, (u, v) in m.items()}, S, h)
    g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32), (0, 0), .8); G = sum(cv2.Sobel(g, cv2.CV_32F, a, 1 - a) ** 2 for a in (0, 1)).sum(-1) ** .5; G = np.minimum(G / (np.percentile(G, 90) + 1e-6), 1); return im, G, cam, e
if __name__ == '__main__':
    keys = sys.argv[1:] or ['m1', 'm2']; D = {k: load(k) for k in keys}; print({k: round(d[3] * 100, 2) for k, d in D.items()})
    sc = np.array([.015, .012, .02, .1, .01, .015])
    def cost(x, sig):
        s = P0 + x * sc; tot = .002 * (x ** 2).sum()
        for k, (im, G, cam, _) in D.items():
            l = cv2.GaussianBlur(lines(*draw(cam, s, S, G.shape[0])), (0, 0), sig); g = GS[k, sig]; tot -= (l * g).sum() / np.sqrt((l * l).sum() * (g * g).sum())
        return tot
    GS = {(k, sig): cv2.GaussianBlur(D[k][1], (0, 0), sig) for k in D for sig in (2.5, 1.2)}
    x = np.zeros(6)
    for sig, it in ((1.2, 130),): r = minimize(cost, x, (sig,), method='Nelder-Mead', options=dict(maxfev=it, initial_simplex=np.vstack([x, x + np.eye(6)]))); x = r.x; print(sig, round(r.fun, 4), dict(zip(NAMES, (P0 + x * sc).round(3))), flush=True)
    s = P0 + x * sc; T = []
    for k, (im, G, cam, _) in D.items():
        big = cv2.resize(im, None, fx=3, fy=3, interpolation=3); l = lines(*draw(cam, s, S * 3, G.shape[0] * 3)); o = big.copy(); o[l > 0] = (255, 0, 255); T.append(np.hstack([big, o]))
    cv2.imwrite('dev-assets/walls11/cage' + os.environ.get('N', '') + '.png', np.vstack(T))
