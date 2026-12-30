"""Fit the OS Cube's tiles to photos.

    python -I -X utf8 tools/oscube/fit.py            needs dev-assets/oscube/photos (see docs/os-cube.md)

Cube = [-1,1]^3 (one unit = half an edge). For every photo a pinhole camera is fitted to the outline of the
rounded cube only; the outlines of the tiles are then traced back onto the face planes and a tile (a square with
one large rounded corner, nearest the face centre) is fitted to them. Prints one row per photo and writes
fit-out/oscube/fit.json, which layover.py uses.
"""
import json, os, sys
import cv2, numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
PH = os.path.join(ROOT, 'dev-assets', 'oscube', 'photos'); OUT = os.path.join(ROOT, 'fit-out', 'oscube')
s1, s2 = 510 / 495, 350 / 495
V7 = [(-1, 1, 1), (-1, -1, 1), (1, 1, 1), (1, -1, 1), (1, 1, -1), (1, -1, -1), (-1, 1, -1)]
A = lambda s, *p: [(x * s, y * s) for x, y in p]
# rough corner picks to start from: F top left, F bottom left, near top, near bottom, R top right, R bottom right, U back
CBS = A(s1, (48, 108), (56, 397), (318, 153), (318, 445), (446, 80), (442, 375), (195, 48))
PHOTOS = {
    'cbs1': dict(body='white', picks=CBS, use='fit'),
    'cbs-or': dict(body='white', picks=CBS, use='hold out'),
    'cbs-blue': dict(body='white', picks=CBS, use='hold out'),
    'm09': dict(body='black', picks=A(s2, (17, 68), (55, 338), (187, 207), (205, 494), (478, 107), (473, 382), (290, 0)), use='fit'),
    'm07': dict(body='black', picks=A(s2, (17, 68), (55, 338), (187, 207), (205, 494), (478, 107), (473, 382), (290, 0)), use='hold out', by='white'),
}

def rot(w):
    return cv2.Rodrigues(np.asarray(w, float))[0]
def project(c, P):
    """c = rx ry rz tx ty distance f cx cy; the eye looks down -z, image y runs down."""
    Q = np.asarray(P, float) @ rot(c[:3]).T + [c[3], c[4], -c[5]]
    return np.c_[c[7] - c[6] * Q[:, 0] / Q[:, 2], c[8] + c[6] * Q[:, 1] / Q[:, 2]]
def back(c, uv, axis, h=1.0):
    """Points of the image on the plane coordinate[axis] = h."""
    R = rot(c[:3]); d = np.c_[(uv[:, 0] - c[7]) / c[6], -(uv[:, 1] - c[8]) / c[6], -np.ones(len(uv))]
    o = -R.T @ [c[3], c[4], -c[5]]; D = d @ R
    t = (h - o[axis]) / D[:, axis]
    return o + D * t[:, None]

_n = np.random.default_rng(1).normal(size=(500, 3)); _n /= np.linalg.norm(_n, axis=1)[:, None]
BALL = np.vstack([_n, np.eye(3), -np.eye(3)])
def outline_pts(r):
    c = np.array([[x, y, z] for x in (1, -1) for y in (1, -1) for z in (1, -1)], float) * (1 - r)
    return (c[:, None] + r * BALL[None]).reshape(-1, 3)
def hull_dist(c, r, uv):
    p = project(c, outline_pts(r)); h = ConvexHull(p)
    return (uv @ h.equations[:, :2].T + h.equations[:, 2]).max(1)

def masks(img, body, by='colour'):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    if body == 'white':
        sil = (img.min(2) < 251).astype(np.uint8); tile = (hsv[..., 1] > 110).astype(np.uint8)
    else:
        sil = (g < 235).astype(np.uint8); tile = (np.ptp(img.astype(int), axis=2) > 42 if by == 'colour' else g > 150).astype(np.uint8)
        f = sil.copy(); cs, _ = cv2.findContours(f, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        big = max(cs, key=cv2.contourArea); f[:] = 0; cv2.drawContours(f, [big], -1, 1, -1); sil = f; tile &= cv2.erode(sil, np.ones((5, 5)))
    k = np.ones((3, 3), np.uint8)
    return cv2.morphologyEx(sil, cv2.MORPH_OPEN, k), cv2.morphologyEx(tile, cv2.MORPH_OPEN, k)

def fit_camera(img, sil, picks):
    H, W = img.shape[:2]
    big = max(cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    hull = cv2.convexHull(big.astype(np.float32))[:, 0]
    pts = []
    for a, b in zip(hull, np.roll(hull, -1, 0)):
        n = max(1, int(np.hypot(*(b - a)) / 3)); pts += [a + (b - a) * i / n for i in range(n)]
    pts = np.array(pts, float); pts = pts[(pts[:, 0] > 2) & (pts[:, 1] > 2) & (pts[:, 0] < W - 3) & (pts[:, 1] < H - 3)]
    picks = np.array(picks); best = None
    for ry in (-.4, -.7, -1.):
        x0 = np.r_[cv2.Rodrigues(cv2.Rodrigues(np.array([.45, 0, 0]))[0] @ cv2.Rodrigues(np.array([0, ry, 0]))[0])[0].ravel(), 0, 0, 9, W * 2.2, W / 2, H / 2]
        f = lambda c: np.r_[(project(c, V7) - picks).ravel(), (c[7:9] - [W / 2, H / 2]) * .05]
        s = least_squares(f, x0, x_scale=np.r_[.1, .1, .1, .1, .1, 1, 100, 10, 10], bounds=(np.r_[[-4] * 5, 3, W * .5, -W, -H], np.r_[[4] * 5, 60, W * 40, 2 * W, 2 * H]))
        if best is None or s.cost < best.cost: best = s
    return best, pts

def as_camera(img, sil, picks, tile):
    b, pts = fit_camera(img, sil, picks)
    H, W = img.shape[:2]
    g = lambda p: np.r_[hull_dist(p[:9], p[9], pts), (project(p[:9], V7) - np.array(picks)).ravel() * .01, (p[7:9] - [W / 2, H / 2]) * .01]
    s = least_squares(g, np.r_[b.x, .1], x_scale=np.r_[.1, .1, .1, .1, .1, 1, 100, 10, 10, .05], loss='soft_l1', bounds=(np.r_[[-4] * 5, 3, W * .5, -W, -H, .01], np.r_[[4] * 5, 60, W * 40, 2 * W, 2 * H, .3]))
    # The outline alone leaves the camera a little loose: also centre the four tiles of every face on that face. That
    # uses the puzzle's symmetry only, not the size or the shape of the tiles.
    x = s.x
    for _ in range(3):
        pix = tile_pixels(x[:9], tile)
        def centred(p):
            o = []
            for ax in range(3):
                e = np.array([np.r_[w.min(0), w.max(0)] for a, sg, uv in pix if a == ax for w in [back(p[:9], uv, ax)[:, [k for k in range(3) if k != ax]]]])
                o += list(e.mean(0)[:2] + e.mean(0)[2:])
            return np.array(o)
        s = least_squares(lambda p: np.r_[g(p), centred(p) * 150], x, x_scale=np.r_[.1, .1, .1, .1, .1, 1, 100, 10, 10, .05], bounds=(np.r_[[-4] * 5, 3, W * .5, -W, -H, .01], np.r_[[4] * 5, 60, W * 40, 2 * W, 2 * H, .3]))
        x = s.x
    return s.x, np.sqrt(np.mean(hull_dist(s.x[:9], s.x[9], pts) ** 2)), np.sqrt(b.cost)

def tile_sdf(q, p):
    """q: points (u, v) with the face centre at (0,0) and the outer corner at (1,1). p = outer, inner, r_outer, r_inner."""
    lo, hi = p[1], 1 - p[0]; c = (lo + hi) / 2; h = (hi - lo) / 2
    d = q - c; r = np.where((d[:, 0] < 0) & (d[:, 1] < 0), p[3], p[2])
    e = np.abs(d) - h + r[:, None]
    return np.minimum(e.max(1), 0) + np.hypot(np.maximum(e[:, 0], 0), np.maximum(e[:, 1], 0)) - r

FACES = [(0, 1), (1, 1), (2, 1)]
def tile_pixels(c, tile):
    """Outlines of the tiles in the picture, with the face and the quadrant they are on."""
    out = []
    for t in cv2.findContours(tile, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        if cv2.contourArea(t) < 900: continue
        uv = t[:, 0].astype(float); m = cv2.moments(t); mid = np.array([[m['m10'] / m['m00'], m['m01'] / m['m00']]])
        for ax, h in FACES:
            q = back(c, mid, ax, h)[0]; o = [k for k in range(3) if k != ax]
            if max(abs(q[o[0]]), abs(q[o[1]])) < .95:
                out.append((ax, tuple(np.sign(q[o])), uv)); break
    return out
def tile_points(c, tile):
    """The same, traced back onto the faces and folded into one quadrant."""
    return [(ax, sg, back(c, uv, ax)[:, [k for k in range(3) if k != ax]] * sg) for ax, sg, uv in tile_pixels(c, tile)]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); res = {}; allp = {}
    for n, o in PHOTOS.items():
        img = cv2.imread(os.path.join(PH, n + '.jpg')); sil, tile = masks(img, o['body'], o.get('by', 'colour'))
        x, rms, pick = as_camera(img, sil, o['picks'], tile); c = x[:9]
        tp = tile_points(c, tile); q = np.vstack([w for _, _, w in tp]); allp[n] = q
        s = least_squares(lambda p: tile_sdf(q, p), [.16, .09, .07, .13], bounds=([0] * 4, [.4] * 4), loss='soft_l1', f_scale=.01)
        d = tile_sdf(q, s.x)
        print(f"{n:9} {o['use']:9} outline rms {rms:.2f}px edge radius {x[9]:.3f} tiles {len(tp)}  outer {s.x[0]:.3f} inner {s.x[1]:.3f} r_out {s.x[2]:.3f} r_in {s.x[3]:.3f}  rms {np.sqrt(np.mean(d**2)):.4f}", f'picks {pick:.1f} dist {c[5]:.1f}')
        res[n] = dict(camera=list(c), edge=x[9], tile=list(s.x), use=o['use'], body=o['body'], by=o.get('by', 'colour'))
    json.dump(res, open(os.path.join(OUT, 'fit.json'), 'w'), indent=1)
