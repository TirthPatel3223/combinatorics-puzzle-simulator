"""How wide and how thick the black ring of a printed puzzle is, read off one photo together with its camera:
python tools/rings/ring.py. The coloured area gives the inner rim, the outline on the white backdrop the outer one."""
import os
import sys

import cv2
import numpy as np
from scipy.optimize import least_squares

sys.path[:0] = ['tools/assorted', 'tools/petals', 'tools/rings']
sys.argv += ['']
from marks import A, MARKS, camera, front  # noqa: E402
from pose import load, project  # noqa: E402
from puzzles import DISCS  # noqa: E402

UP = 4
# The photos are cut off right at the puzzle: white is added round them.
PAD = 20


def union(discs, more, h, n=900, inside=False):
    """The rim of the circles made larger by `more`, at a height."""
    out = []
    for x, y, r, *_ in discs:
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        p = np.c_[x + (r + more) * np.cos(a), y + (r + more) * np.sin(a)]
        if inside:
            p = p[np.all([np.hypot(p[:, 0] - u, p[:, 1] - v) >= s + more - 1e-9 for u, v, s, *_ in discs], 0)]
        out.append(p)
    p = np.concatenate(out)
    return np.c_[p[:, 0], np.full(len(p), h), -p[:, 1]]


def signed(mask):
    d = cv2.distanceTransform(mask, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - mask, cv2.DIST_L2, 5)
    return d.astype(np.float32) / UP


def at(field, xy):
    return cv2.remap(field, ((xy[:, :1] + PAD) * UP).astype(np.float32), ((xy[:, 1:] + PAD) * UP).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[:, 0]


def silhouette(discs, w, top, foot, cam, size):
    """Points on the outline of the ring as seen: those of its two rims that nothing else covers."""
    H, W = size
    P = [union(discs, w, z) for z in (top, foot)]
    Q = [project(cam, p, W, H) for p in P]
    m = np.zeros((H * UP + 160, W * UP + 160), np.uint8)
    for x, y, r, *_ in discs:
        a = np.linspace(0, 2 * np.pi, 90)
        for z0 in np.linspace(foot, top, 14):
            c = np.c_[x + (r + w) * np.cos(a), np.full(90, z0), -(y + (r + w) * np.sin(a))]
            cv2.fillPoly(m, [np.round(project(cam, c, W, H) * UP + 80).astype(np.int32)], 1)
    inner = cv2.erode(m, np.ones((5, 5), np.uint8))
    out = []
    for q in Q:
        i = np.round(q * UP + 80).astype(int)
        i = np.clip(i, 0, [m.shape[1] - 1, m.shape[0] - 1])
        out.append(inner[i[:, 1], i[:, 0]] == 0)
    return P, out


for name, photo, top, marks, more in MARKS:
    if not more.get('backdrop'):
        continue
    im = load(f'{A}/{photo}')
    h, w = im.shape[:2]
    big = cv2.resize(im, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    big = cv2.copyMakeBorder(big, *[PAD * UP] * 4, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    hi, lo = big.max(2).astype(int), big.min(2).astype(int)

    def largest(m):
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((13, 13)))
        c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
        return cv2.drawContours(np.zeros_like(m), [c], -1, 1, -1)

    whole = largest(lo < 215)
    colour = largest(((hi - lo > 45) & (hi > 80)) | ((lo > 150) & (cv2.erode(whole, np.ones((60, 60))) == 1)))
    W, C = signed(whole), signed(colour)
    discs = DISCS[name]
    rim = union(discs, 0, top, inside=True)
    cam, _ = camera(np.array([(x, top, -y) for x, y, _, _ in marks]), np.array([m[2:] for m in marks], float), w, h)
    for start in (.12,):
        v = np.r_[cam, start, .3]
        for _ in range(12):
            P, on = silhouette(discs, v[7], top + .01, top - v[8], v[:7], (h, w))

            def off(u):
                a = at(C, project(u[:7], rim, w, h)) / np.sqrt(len(rim))
                b = [union(discs, u[7], z)[o] for z, o in zip((top + .01, top - u[8]), on)]
                n = sum(len(x) for x in b)
                b = np.concatenate([at(W, project(u[:7], x, w, h)) for x in b if len(x)]) / np.sqrt(n)
                return np.r_[a, b, .02 * (u[5] - np.log(14.)), .3 * (u[8] - .35), 100 * front(u)]
            v = least_squares(off, v, x_scale=[.02, .02, .02, .01, .01, .3, .3, .05, .1], max_nfev=25, loss='soft_l1', f_scale=.1).x
        r = off(v)
        if os.environ.get('OUT'):
            o = big.copy()
            P, on = silhouette(discs, v[7], top + .01, top - v[8], v[:7], (h, w))
            for q, c in ((project(v[:7], rim, w, h), (255, 0, 255)), (project(v[:7], P[0][on[0]], w, h), (255, 255, 0)), (project(v[:7], P[1][on[1]], w, h), (0, 128, 255))):
                for x in q[::3]:
                    cv2.circle(o, tuple(int(z) for z in (x + PAD) * UP), 3, c, -1)
            cv2.drawContours(o, cv2.findContours(colour, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], -1, (0, 255, 0), 2)
            cv2.imwrite(os.environ['OUT'] + '/dbg-' + name + '.png', o[::2, ::2])
        print(f'{name:16s} width {v[7]:.3f} thick {v[8]:.3f}  inner {np.sqrt((r[:len(rim)] ** 2).sum()):.2f} px, outer {np.sqrt((r[len(rim):-3] ** 2).sum()):.2f} px  distance {np.exp(v[5]):.1f}', [round(float(x), 4) for x in v[:7]], flush=True)
