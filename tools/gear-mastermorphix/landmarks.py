"""Stage 1b: free 3D positions of the sticker centroids (tetrahedral symmetry only, no assumed surface) and all cameras."""
import json, sys, os
import numpy as np, cv2
from scipy import optimize
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load, masks
from cameras import ITEMS, FAM, SEED, SKIP

# free coordinates (chart x, chart y, distance)
def lm(v):
    gy, gr, t, tr, bx, by, br, ty, tyr = v
    return dict(gear=(0, gy, gr), plate=(0, 0, 1), tri=(-t, t, tr), brk=(bx, by, br), tip=(0, ty, tyr))
V0 = [0, 1.04, .14, 1.2, .42, .02, 1.12, .22, 1.35]
def pts(v):
    L = lm(v); P = []
    for f, m, s in ITEMS:
        x, y, r = L[f]
        P.append(dirs(FAM[f][0], (s * x, y))[0] @ m.T * r)
    return np.array(P)
TA = np.array([1, 1, 1]) / S3
_t = [np.array([-1, -1, 1]) / S3, np.array([-1, 1, -1]) / S3]
_up = lambda v: np.arctan2(v @ np.cross(N0, TA), v @ (TA - N0 * (N0 @ TA))) % (2 * np.pi)
TB, TC = sorted(_t, key=_up)
LEFT, RIGHT, FR = -TC, -TB, N0  # the face left of the front one shares the edge A-B


def item(f, N, N2=None, T=None):
    un = lambda v: v / np.linalg.norm(v)
    d = dict(gear=lambda: un(un(N) + un(T)), tip=lambda: un(un(N) * .25 + un(T)), tri=lambda: un(N + N2) + .15 * N, brk=lambda: un(un(N + T) + .7 * un(N + N2)), plate=lambda: N)[f]()
    P = pts(V0); ok = [i for i, (g, m, _) in enumerate(ITEMS) if g == f and np.allclose(m @ N0, N)]
    return max(ok, key=lambda i: P[i] @ d / np.linalg.norm(P[i]))


# component centroids on the side faces (px), by hand
SIDE = dict(
    storer=[('tip', LEFT, None, TA, 310.0, 135.1), ('gear', LEFT, None, TA, 186.2, 245.7), ('brk', LEFT, FR, TA, 210.4, 366.4), ('tri', LEFT, FR, None, 207.3, 508.9),
            ('brk', LEFT, FR, TB, 139.0, 607.2), ('gear', LEFT, None, TB, 71.8, 638.5), ('tip', LEFT, None, TB, 100.0, 818.3)],
    mixed=[('brk', LEFT, FR, TA, 144.9, 360.6), ('tri', LEFT, FR, None, 144.7, 502.3), ('brk', LEFT, FR, TB, 81.4, 603.4)],
    cubicle1=[('tip', LEFT, None, TA, 329.3, 115.7), ('gear', LEFT, None, TA, 212.2, 215.7), ('brk', LEFT, FR, TA, 234.6, 305.4), ('tri', LEFT, FR, None, 228.6, 415.6),
              ('brk', LEFT, FR, TB, 151.9, 524.2), ('gear', LEFT, None, TB, 80.2, 571.7), ('tip', LEFT, None, TB, 102.2, 727.7)],
    cubicle2=[('tri', LEFT, FR, None, 203.7, 370.2), ('tri', RIGHT, FR, None, 767.5, 337.4)],
)
if __name__ == '__main__':
    q = json.load(open(f'{OUT}/cameras.json')); names = list(SEED)
    obs = {}
    for n in names:
        a = []
        for c, m in masks(load(n)).items():
            k, lab, st, ce = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4); H, W = m.shape
            for i in range(1, k):
                x, y, w, h, A = st[i]
                if A > 1500 and x > 1 and y > 1 and x + w < W - 1 and y + h < H - 1: a.append(ce[i])
        obs[n] = np.array(a)
    R0 = {n: np.array(q['cams'][n]['R0']) for n in names}
    x = np.r_[V0, np.concatenate([(q['cams'][n]['p'] + [0, 0])[:9] for n in names])]; nv = len(V0)
    NN = np.array([m @ N0 for _, m, _ in ITEMS])
    for it, lim in enumerate((45, 40, 35, 30, 25, 20, 16, 12, 12)):
        P = pts(x[:nv]); pairs = []
        for j, n in enumerate(names):
            cam = Cam(R0[n], x[nv + 9 * j:nv + 9 * j + 9]); u = cam.project(P); c = cam.facing(P, NN); dd = []
            for o in obs[n]:
                if any(np.hypot(*(o - a)) < 12 for a in SKIP.get(n, [])): continue
                d = np.hypot(*(u - o).T) + 1e3 * (c < .3)
                if n == 'move': d = d + 1e3 * (np.linalg.norm(NN - N0, axis=1) > .01)
                i = int(np.argmin(d))
                if d[i] < lim: dd.append((d[i], i, *o))
            best = {}; dd = [d for d in dd if np.allclose(NN[d[1]], N0)]
            for d in sorted(dd, reverse=True): best[d[1]] = d
            pairs += [(j, i, a, b) for _, i, a, b in best.values()] + [(j, item(f, N, N2, T), a, b) for f, N, N2, T, a, b in SIDE.get(n, [])]
        J = np.array([p[0] for p in pairs]); I = np.array([p[1] for p in pairs]); O = np.array([p[2:] for p in pairs])
        def res(x):
            P = pts(x[:nv]); r = np.zeros((len(pairs), 2))
            for j, n in enumerate(names):
                c = x[nv + 9 * j:nv + 9 * j + 9]; k = J == j
                r[k] = (Cam(R0[n], c).project(P[I[k]]) - O[k]) / c[5]
            return r
        lo = np.r_[[-.1, .8, .05, .9, .3, -.1, .9, .1, 1], np.tile([-2, -2, -2, -3000, -3000, 80, .004, -4, -4], len(names))]
        hi = np.r_[[.1, 1.4, .3, 1.7, .6, .1, 1.5, .4, 2], np.tile([2, 2, 2, 3000, 3000, 1500, .4, 4, 4], len(names))]
        s = optimize.least_squares(lambda x: np.r_[res(x).ravel(), .002 * x[nv:].reshape(-1, 9)[:, 7:].ravel()], np.clip(x, lo + 1e-6, hi - 1e-6), bounds=(lo, hi), loss='soft_l1', f_scale=.01, x_scale=np.r_[np.full(nv, .02), np.tile([.05, .05, .05, 5, 5, 5, .02, .3, .3], len(names))])
        x = s.x; r = np.hypot(*res(x).T)
        print(it, len(pairs), 'rms', round(float(np.sqrt((r ** 2).mean())), 4), 'med', round(float(np.median(r)), 4), np.round(x[:nv], 3))
    for j, n in enumerate(names):
        k = J == j; print(n, k.sum(), 'rms', np.sqrt((r[k] ** 2).mean()).round(4), np.round(x[nv + 9 * j:nv + 9 * j + 9], 3), [(ITEMS[i][0], round(float(a), 3)) for i, a in zip(I[k], r[k]) if a > .02])
    json.dump(dict(lm=lm(x[:nv].tolist()), cams={n: dict(R0=R0[n].tolist(), p=x[nv + 9 * j:nv + 9 * j + 9].tolist()) for j, n in enumerate(names)}), open(f'{OUT}/landmarks.json', 'w'), indent=1)
    for f, (a, b, c) in lm(x[:nv]).items():
        d = dirs(FAM[f][0], (a, b))[0]; print(f, 'dist', round(c, 4), 'height over face plane', round(float(c * d @ N0), 4), 'off axis', round(float(c * np.sqrt(1.000001 - (d @ N0) ** 2)), 4))
