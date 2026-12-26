"""Stage 1c: the pillow surface and the cameras from the sticker centroids plus the outer contours -> shell.json"""
import json, os, sys
import cv2, numpy as np
from scipy import optimize
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load, masks
from cameras import ITEMS, FAM, SKIP, rigid
from landmarks import SIDE, item
from silhouette import KEEP, contour

FLAT = 5  # surface parameters
SH0 = [2.6, 14, 0, 0, 0]


def grazing(cam, uv, sh):
    """min over each image ray of |P| / surface - 1: zero on the outline."""
    x = (uv[:, 0] - cam.c[0]) / cam.s; y = (cam.c[1] - uv[:, 1]) / cam.s
    # point at camera depth z: X = (x + tx) (1 - k z) - tx
    z = np.linspace(-1.1, 1.3, 33)[None]
    X = (x[:, None] + cam.t[0]) * (1 - cam.k * z) - cam.t[0]; Y = (y[:, None] + cam.t[1]) * (1 - cam.k * z) - cam.t[1]
    P = np.stack([X, Y, np.broadcast_to(z, X.shape)], -1).reshape(-1, 3) @ cam.R
    r = np.linalg.norm(P, axis=1); g = (r / surface(P / r[:, None], sh)).reshape(X.shape)
    i = np.clip(np.argmin(g, 1), 1, g.shape[1] - 2); k = np.arange(len(g))
    a, b, c = g[k, i - 1], g[k, i], g[k, i + 1]
    return b - (a - c) ** 2 / (8 * np.maximum(a - 2 * b + c, 1e-9)) - 1


def main():
    q = json.load(open(f'{OUT}/landmarks.json')); names = [n for n in q['cams'] if n not in os.environ.get('HOLD', '').split(',')]
    R0 = {n: np.array(q['cams'][n]['R0']) for n in names}; NN = np.array([m @ N0 for _, m, _ in ITEMS])
    obs = {}
    for n in names:
        a = []
        for c, m in masks(load(n)).items():
            k, lab, st, ce = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4); H, W = m.shape
            a += [ce[i] for i in range(1, k) if st[i][4] > 1500 and st[i][0] > 1 and st[i][1] > 1 and st[i][0] + st[i][2] < W - 1 and st[i][1] + st[i][3] < H - 1]
        obs[n] = np.array(a)
    sil = {n: contour(n)[::2] for n in KEEP if n in names}
    fams = ['gear', 'plate', 'tri', 'brk', 'tip']
    L0 = [0, .14, .42, .02, .22]

    def points(v, sh):
        gy, t, bx, by, ty = v
        L = dict(gear=(0, gy), plate=(0, 0), tri=(-t, t), brk=(bx, by), tip=(0, ty))
        D = np.array([dirs(FAM[f][0], (s * L[f][0], L[f][1]))[0] @ m.T for f, m, s in ITEMS])
        return D * surface(D, sh)[:, None]
    x = np.r_[L0, SH0, np.concatenate([(q['cams'][n]['p'][:7] + [0, 0]) for n in names])]; nv = 5 + FLAT
    lm = q['lm']; x[:5] = lm['gear'][1], lm['tri'][1], lm['brk'][0], lm['brk'][1], lm['tip'][1]; tgt = np.array([lm[f][2] for f in ('gear', 'tri', 'brk', 'tip')])
    dd = np.vstack([dirs(FAM[f][0], lm[f][:2]) for f in ('gear', 'tri', 'brk', 'tip')])
    x[5:nv] = optimize.least_squares(lambda v: np.r_[surface(dd, v) / surface(N0[None], v) - tgt, .002 * (v - SH0) / [1, 5, .1, .1, .1]], SH0, x_scale=[.3, 3, .05, .05, .05]).x
    print('start', np.round(x[:nv], 3))
    x[nv:] = np.concatenate([q['cams'][n]['p'] for n in names])
    lo = np.r_[-.1, .05, .3, -.1, .1, 1.2, 3, -.6, -.4, -.6, np.tile([-2, -2, -2, -3000, -3000, 80, .004, -4, -4], len(names))]
    hi = np.r_[.1, .3, .6, .1, .4, 12, 60, .6, .4, .6, np.tile([2, 2, 2, 3000, 3000, 1500, .3, 4, 4], len(names))]
    sc = np.r_[np.full(5, .02), .3, 3, .05, .05, .05, np.tile([.05, .05, .05, 5, 5, 5, .02, .3, .3], len(names))]
    for it, lim in enumerate((45, 45, 40, 35, 30, 25, 25)):
        W = (0, .1, .2, .35, .35, .35, .35)[it]
        P = points(x[:5], x[5:nv]); pairs = []
        for j, n in enumerate(names):
            cam = Cam(R0[n], x[nv + 9 * j:nv + 9 * j + 9]); u = cam.project(P); c = cam.facing(P, NN); best = {}
            for o in obs[n]:
                if any(np.hypot(*(o - a)) < 12 for a in SKIP.get(n, [])): continue
                d = np.hypot(*(u - o).T) + 1e3 * ((c < .25) | ~np.array([rigid(n, i) for i in range(len(ITEMS))]))
                i = int(np.argmin(d))
                if d[i] < lim and (i not in best or best[i][0] > d[i]): best[i] = (d[i], *o)
            for f, N, N2, T, a, b in SIDE.get(n, []): i = item(f, N, N2, T); best.update({i: (0, a, b)} if rigid(n, i) else {})
            pairs += [(j, i, a, b) for i, (_, a, b) in best.items()]
        J = np.array([p[0] for p in pairs]); I = np.array([p[1] for p in pairs]); O = np.array([p[2:] for p in pairs])

        def res(x, raw=False):
            P = points(x[:5], x[5:nv]); r = np.zeros((len(pairs), 2)); g = []
            for j, n in enumerate(names):
                c = x[nv + 9 * j:nv + 9 * j + 9]; k = J == j; cam = Cam(R0[n], c)
                r[k] = (cam.project(P[I[k]]) - O[k]) / c[5]
                if n in sil: g.append(grazing(cam, sil[n], x[5:nv]))
            if raw: return r, g
            return np.r_[r.ravel(), W * np.concatenate(g), .02 * x[nv:].reshape(-1, 9)[:, 7:].ravel(), .01 * x[7:nv] / .1]
        s = optimize.least_squares(res, np.clip(x, lo + 1e-6, hi - 1e-6), bounds=(lo, hi), loss='soft_l1', f_scale=.01, x_scale=sc, max_nfev=40); x = s.x
        r, g = res(x, True); r = np.hypot(*r.T)
        print(it, len(pairs), 'rms', np.sqrt((r ** 2).mean()).round(4), 'med', np.median(r).round(4), 'outline', [float(np.median(np.abs(a)).round(4)) for a in g], np.round(x[:nv], 3), flush=True)
    for j, n in enumerate(names):
        k = J == j; print(n, k.sum(), np.sqrt((r[k] ** 2).mean()).round(4), np.round(x[nv + 9 * j:nv + 9 * j + 9], 3), [(ITEMS[i][0], round(float(a), 3)) for i, a in zip(I[k], r[k]) if a > .02])
    L = dict(zip(('gy', 't', 'bx', 'by', 'ty'), x[:5].tolist()))
    json.dump(dict(lm=L, surf=x[5:nv].tolist(), cams={n: dict(R0=R0[n].tolist(), p=x[nv + 9 * j:nv + 9 * j + 9].tolist()) for j, n in enumerate(names)}), open(f'{OUT}/shell.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
