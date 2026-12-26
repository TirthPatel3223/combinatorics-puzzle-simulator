"""Stage 1: cameras and pillow sphere from the sticker centroids -> fit-out/gear-mastermorphix/cameras.json"""
import json, sys, os
import numpy as np
from scipy import optimize
import cv2
sys.path.insert(0, os.path.dirname(__file__))
from geom import *
from photos import OUT, load, masks

# plate and the three gears (top, then counter-clockwise) of the front face, px
SEED = {
    'storer': [(594, 597), (544, 368), (424, 780), (770, 603)],
    'mixed': [(553, 615), (496, 379), (368, 796), (759, 648)],
    'cubicle2': [(471, 560), (484, 377), (299, 642), (663, 624)],
    'cubicle1': [(550, 550), (527, 337), (410, 715), (703, 575)],
    'oskar': [(614, 587), (625, 388), (432, 678), (789, 661)],
    'move': [(734, 673), (683, 420), (518, 825), (918, 715)],
}
FAM = {'gear': (EDGE, None), 'plate': (PLATE, None), 'tri': (FACE, 1), 'brk': (EDGE, 2), 'tip': (TIP, 1)}
FRONT = dict(storer='yellow', mixed='yellow', cubicle2='red', cubicle1='blue', oskar='green', move='yellow')
SKIP = dict(mixed=[(496, 379)], cubicle2=[(484, 377)])  # gears that stand turned

def items():
    out = []
    for m in G:
        out += [('gear', m, 1), ('plate', m, 1), ('tri', m, 1), ('brk', m, 1), ('brk', m, -1), ('tip', m, 1)]
    keep, seen = [], set()
    for f, m, s in out:  # the plate appears three times
        k = (f, s, tuple(np.round(m @ N0, 3)), tuple(np.round(m @ FAM[f][0][2], 3)))
        if k not in seen:
            seen.add(k); keep.append((f, m, s))
    return keep

ITEMS = items()

def points(sh):
    tri, bx, by, tip, Rs, off = sh
    xy = dict(gear=(0, 0), plate=(0, 0), tri=(-tri, tri), tip=(0, tip))
    D = []
    for f, m, s in ITEMS:
        q = (s * bx, by) if f == 'brk' else xy[f]
        D.append(dirs(FAM[f][0], q)[0] @ m.T)
    D = np.array(D); N = np.array([m @ N0 for _, m, _ in ITEMS])
    r = cap_radius(D, N, Rs, off) if False else np.array([cap_radius(d[None], n, Rs, off)[0] for d, n in zip(D, N)])
    P = D * r[:, None]
    nn = P + N * off; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    return P, nn

PIECE = dict(gear=(0, 1, 1), brk=(0, 1, 1), tri=(0, 0, 1), tip=(1, 1, 1), plate=(-1, 1, 1))


def rigid(n, i):
    """Whether sticker i of photo n is in the part that stands exactly in place: in `mixed`, `cubicle2`
    and `move` only the layer -X (the other two parts are turned, and stand a few degrees off)."""
    f, m, _ = ITEMS[i]
    return n not in ('mixed', 'cubicle2', 'move') or (m @ np.array(PIECE[f], float))[0] < -.5


if __name__ == '__main__':
    obs = {}
    for n in SEED:
        pts = []
        for c, m in masks(load(n)).items():
            k, lab, st, ce = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)
            H, W = m.shape
            for i in range(1, k):
                x, y, w, h, a = st[i]
                if a > 1500 and x > 1 and y > 1 and x + w < W - 1 and y + h < H - 1:
                    pts.append((*ce[i], a, c))
        obs[n] = pts
    sh0 = np.array([0.14, 0.40, 0.0, 0.25, 2.2, 1.2])
    tipA, tipB, tipC = (np.array(v) for v in ((1, 1, 1), (-1, -1, 1), (-1, 1, -1)))
    ang = lambda v: np.arctan2(v @ np.cross(N0, tipA), v @ (tipA - N0 * (N0 @ tipA)) * 1.0)
    order = [np.array([0, 1, 1]), *sorted([np.array([-1, 0, 1]), np.array([-1, 1, 0])], key=lambda v: ang(v) % (2 * np.pi))]
    names = list(SEED); R0 = {}; p0 = {}
    P0 = [N0 * (sh0[4] - sh0[5])] + [e / S2 * cap_radius((e / S2)[None], N0, sh0[4], sh0[5])[0] for e in order]
    P0 = np.array(P0)
    for n in names:
        px = np.array(SEED[n], float); best = None
        up = tipA - N0 * (N0 @ tipA); up /= np.linalg.norm(up)
        R = np.stack([np.cross(up, N0), up, N0])
        for a in np.linspace(-.8, .8, 5):
            for b in np.linspace(-.8, .8, 5):
                f = lambda p: ((Cam(R, p).project(P0) - px) / 100).ravel()
                s = optimize.least_squares(f, [a, b, 0, *px[0], 300, .12], bounds=([-2] * 3 + [-2000, -2000, 100, .119], [2] * 3 + [2000, 2000, 900, .121]), x_scale=[.1, .1, .1, 30, 30, 30, .01])
                if best is None or s.cost < best.cost: best = s
        R0[n], p0[n] = R, best.x
        print(n, 'seed cost', round(best.cost, 4), np.round(best.x, 3))
    x = np.r_[sh0, np.concatenate([p0[n] for n in names])]
    nm = len(sh0)
    for it, lim in enumerate((60, 35, 20, 12, 10, 10)):
        P, nn = points(x[:nm]); pairs = []
        for j, n in enumerate(names):
            cam = Cam(R0[n], x[nm + 7 * j:nm + 7 * j + 7]); q = cam.project(P); c = cam.facing(P, nn)
            for (u, v, a, col) in obs[n]:
                if any(np.hypot(u - a1, v - b1) < 12 for a1, b1 in SKIP.get(n, [])): continue
                d = np.hypot(q[:, 0] - u, q[:, 1] - v) + 1e3 * (c < .25)
                i = int(np.argmin(d))
                if n == 'move' and (ITEMS[i][1] @ N0 - N0).any(): continue
                if d[i] < lim: pairs.append((j, i, u, v))
        def res(x, full=False):
            P, _ = points(x[:nm]); r = []
            qs = [Cam(R0[n], x[nm + 7 * j:nm + 7 * j + 7]).project(P) for j, n in enumerate(names)]
            s = [x[nm + 7 * j + 5] for j in range(len(names))]
            return np.array([(qs[j][i] - (u, v)) / s[j] for j, i, u, v in pairs])
        lo = np.r_[[.05, .2, -.2, .05, 1.2, .2], np.tile([-2, -2, -2, -3000, -3000, 80, .02], len(names))]
        hi = np.r_[[.3, .7, .2, .6, 6, 5], np.tile([2, 2, 2, 3000, 3000, 1500, .3], len(names))]
        fix = lambda x: np.r_[res(x).ravel(), 10 * (x[4] - x[5] - 1)]
        s = optimize.least_squares(fix, np.clip(x, lo + 1e-6, hi - 1e-6), bounds=(lo, hi), loss='soft_l1', f_scale=.01, x_scale=np.r_[[.02] * 4, .3, .3, np.tile([.05, .05, .05, 5, 5, 5, .02], len(names))])
        x = s.x; r = np.hypot(*res(x).T)
        print(it, len(pairs), 'rms', np.sqrt((r ** 2).mean()).round(4), 'med', np.median(r).round(4), 'shape', np.round(x[:nm], 4))
    for j, n in enumerate(names):
        print(n, np.round(x[nm + 7 * j:nm + 7 * j + 7], 3), 'n', sum(p[0] == j for p in pairs), 'rms', np.sqrt((r[[p[0] == j for p in pairs]] ** 2).mean()).round(4))
    for f in FAM:
        k = [ITEMS[p[1]][0] == f for p in pairs]; print(f, sum(k), np.sqrt((r[k] ** 2).mean()).round(4))
    json.dump(dict(shape=x[:nm].tolist(), cams={n: dict(R0=R0[n].tolist(), p=x[nm + 7 * j:nm + 7 * j + 7].tolist()) for j, n in enumerate(names)}), open(f'{OUT}/cameras.json', 'w'), indent=1)
