"""Fit a perspective camera to each photo of the Void Pentultimate.

  python tools/voidpent/fit/camera.py      -> fit-out/voidpent/cameras.json and camera-<photo>.png

The solid is fixed (a regular dodecahedron with inradius 1, cut through the middle), so only the camera is
fitted: rotation, position and focal length. It starts from corners clicked on each photo and is then pulled
onto the dark grooves (cuts and edges) by chamfer distance. Photos: dev-assets/dodeca9/<id>/ (not in git).
"""
import json, itertools, os, sys
import numpy as np, cv2
from scipy.optimize import least_squares, linear_sum_assignment
from scipy.spatial.transform import Rotation as Rot

BASE = 'dev-assets/dodeca9/mf8-void-megaminx-pentultimate/'
OUT = 'fit-out/voidpent'
th = np.arccos(1 / 5 ** 0.5)
N = [np.array([0, 0, 1.0])] + [np.array([np.sin(th) * np.sin(a), np.sin(th) * np.cos(a), np.cos(th)]) for a in np.radians(72 * np.arange(5))]
N = np.array(N + [-n for n in N])
V = []
for t in itertools.combinations(range(12), 3):
    if abs(np.linalg.det(N[list(t)])) < 1e-6: continue
    p = np.linalg.solve(N[list(t)], np.ones(3))
    if np.all(N @ p <= 1 + 1e-6) and not any(np.linalg.norm(p - q) < 1e-6 for q in V): V.append(p)
V = np.array(V)
M = np.array([(a + b) / 2 for a, b in itertools.combinations(V, 2) if np.linalg.norm(a - b) < 0.9])
POINTS = np.vstack([V, M])   # vertices and edge middles
assert len(V) == 20 and len(M) == 30
FACE_R = 0.763932            # circumradius of a face

# the grooves: every face's five cut lines and five edges
SEGMENTS = []
for f in range(12):
    n = N[f]; vs = V[np.abs(V @ n - 1) < 1e-6]
    u = vs[0] - n; u /= np.linalg.norm(u); w = np.cross(n, u)
    vs = vs[np.argsort(np.arctan2((vs - n) @ w, (vs - n) @ u))]
    mids = [(vs[i] + vs[(i + 1) % 5]) / 2 for i in range(5)]
    for i in range(5):
        SEGMENTS += [(n, mids[i], mids[(i + 1) % 5]), (n, vs[i], vs[(i + 1) % 5])]

def project(P, c, w, h):
    Q = Rot.from_rotvec(c[:3]).apply(P) + c[3:6]
    return np.c_[w / 2 + c[6] * Q[:, 0] / Q[:, 2], h / 2 + c[6] * Q[:, 1] / Q[:, 2]]

def eye(c):
    return -Rot.from_rotvec(c[:3]).inv().apply(c[3:6])

def front(c, P):
    Q = Rot.from_rotvec(c[:3]).apply(P) + c[3:6]
    return Q[:, 2] < c[5] + 0.35

# clicked points: the five corners of the face nearest the middle (clockwise from the angle given), then any others
# as (photo pixel); every other point is matched to the nearest vertex or edge middle.
PHOTOS = {
    'mf8-white': dict(file='mf8shop/1212-1-orig.jpg', scale=4, off=(120, 40), angles=[-36, 36, 108, 180, 252],
                      face=[(345, 395), (985, 405), (1165, 990), (660, 1345), (170, 983)],
                      more=[(1062, 275), (700, 28), (290, 268), (90, 355), (1285, 355), (1305, 1015), (40, 1008)], f=1700, dist=11),
    'mf8-gray': dict(file='mf8shop/1212-2-500x500.jpg', scale=3.5, off=(80, 80), angles=[-36, 36, 108, 180, 252],
                     face=[(388, 375), (822, 368), (975, 780), (612, 1050), (258, 808)],
                     more=[(878, 268), (308, 285), (579, 105), (245, 212), (897, 575), (1075, 808), (150, 825)], f=1900, dist=14),
    'mf8-green-scrambled': dict(file='mf8shop/1212-3-500x500.jpg', scale=3, off=(60, 60), angles=[-36, 36, 108, 180, 252],
                                face=[(350, 372), (752, 360), (905, 742), (560, 975), (245, 752)],
                                more=[(550, 118), (250, 210), (852, 195), (85, 772), (1042, 765)], f=1900, dist=14),
    # edge views from the museum (another owner's stickers): the face's corner is at the top
    'museum-2': dict(file='museum/06000-02.jpg', scale=3, off=(0, 0), angles=[180, 252, 324, 36, 108],
                     face=[(480, 5), (832, 185), (738, 575), (228, 598), (140, 240)],
                     more=[(855, 885), (540, 1040), (190, 905), (40, 355), (1003, 300)], f=1200, dist=8),
    'museum-3': dict(file='museum/06000-03.jpg', scale=3, off=(0, 0), angles=[180, 252, 324, 36, 108],
                     face=[(455, 8), (812, 158), (728, 520), (228, 582), (135, 232)],
                     more=[(860, 848), (575, 1040), (212, 912), (30, 388), (990, 295)], f=1200, dist=8),
    # TheCubicle's white body: an edge turned to the camera (used for the size of the hole)
    'cubicle-white': dict(file='photos/cubicle-2.jpg', scale=4.5, off=(390, 100), angles=None,
                          face=[(638, 537)],
                          more=[(470, 245), (850, 262), (445, 848), (812, 855), (38, 575), (1222, 610), (632, 1208), (422, 58), (850, 68), (155, 375), (130, 752), (322, 1070), (940, 1100)], f=2230, dist=20),
}

def grooves(img, light):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9) if light else (17, 17)))
    return ((bh > 14) if light else ((bh > 35) & (g < 110))).astype(np.uint8)

def match(c, img, w, h):
    vis = POINTS[front(c, POINTS)]
    i, j = linear_sum_assignment(np.linalg.norm(project(vis, c, w, h)[None] - img[:, None], axis=2))
    return vis[j[np.argsort(i)]]

def fit_points(c, obj, img, w, h, f):
    """Least squares on point pairs, with a loose hold on the focal length (it trades off against distance)."""
    return least_squares(lambda x: np.r_[(project(obj, x, w, h) - img).ravel(), (x[6] - f) / (f / 40)], c, loss='soft_l1', f_scale=2.0).x

def initial(p, img, w, h, centre):
    f, dist = p['f'], p['dist']
    t = [(centre[0] - w / 2) / f * dist, (centre[1] - h / 2) / f * dist, dist]
    face_n = len(p['face']) if p['angles'] else 0
    if face_n:
        obj = np.array([[FACE_R * np.sin(np.radians(a)), FACE_R * np.cos(np.radians(a)), 1] for a in p['angles']])
        # look straight at face 0, up = +y of the model (or -y when the face is shown with a corner up)
        flip = -1 if p['angles'][0] == 180 else 1
        R = np.diag([flip, -flip, -1.0])
        tilt = Rot.from_euler('x', -31.7, degrees=True) if flip < 0 else Rot.identity()
        c = np.r_[(tilt * Rot.from_matrix(R)).as_rotvec(), t, f]
        c = fit_points(c, obj, img[:5], w, h, f)
        # the other points one at a time: each is matched with the camera fitted so far
        for n in range(6, len(img) + 1):
            q = img[n - 1]
            vis = POINTS[front(c, POINTS)]
            near = vis[np.argmin(np.linalg.norm(project(vis, c, w, h) - q, axis=1))]
            obj = np.vstack([obj, near])
            c = fit_points(c, obj, img[:n], w, h, f)
        return c
    # an edge towards the camera, the edge vertical
    m = N[0] + N[2]; m /= np.linalg.norm(m); e = np.cross(N[0], N[2]); e /= np.linalg.norm(e)
    R = np.array([np.cross(e, m), -e, -m])
    c = np.r_[Rot.from_matrix(R).as_rotvec(), t, f]
    for _ in range(8):
        c = fit_points(c, match(c, img, w, h), img, w, h, f)
    return c

def samples(c):
    cam = eye(c); out = []
    for n, a, b in SEGMENTS:
        v = cam - (a + b) / 2
        if n @ v / np.linalg.norm(v) < 0.25: continue
        out.append(a + (b - a) * np.linspace(0.06, 0.94, 30)[:, None])
    return np.vstack(out)

def fit(name):
    p = PHOTOS[name]
    im = cv2.imread(BASE + p['file']); h, w = im.shape[:2]
    pts = np.array([(p['off'][0] + x / p['scale'], p['off'][1] + y / p['scale']) for x, y in p['face'] + p['more']])
    centre = (pts.max(0) + pts.min(0)) / 2
    c = initial(p, pts, w, h, centre)
    rms = float(np.sqrt(((project(match(c, pts, w, h), c, w, h) - pts) ** 2).sum(1).mean()))
    mask = grooves(im, name == 'cubicle-white')
    dt = cv2.distanceTransform(1 - mask, cv2.DIST_L2, 5)
    P = samples(c)
    def res(x, cap):
        q = project(P, x, w, h) * 2
        d = cv2.remap(dt, q[:, 0].astype(np.float32)[None], q[:, 1].astype(np.float32)[None], cv2.INTER_LINEAR, borderValue=50)[0]
        return np.minimum(d, cap) / cap
    start = c
    for cap in (6, 4, 3):
        c = least_squares(res, c, args=(cap,), x_scale=[.01, .01, .01, .01, .01, .3, 40], diff_step=1e-6, loss='soft_l1', f_scale=0.4).x
        P = samples(c)
    groove = float(np.median(res(c, 3) * 3) / 2)
    ov = cv2.resize(im, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    for n, a, b in SEGMENTS:
        if n @ (eye(c) - (a + b) / 2) < 0: continue
        q = project(np.array([a, b]), c, w, h) * 3
        cv2.line(ov, tuple(np.round(q[0]).astype(int)), tuple(np.round(q[1]).astype(int)), (0, 0, 255), 1, cv2.LINE_AA)
    cv2.imwrite(f'{OUT}/camera-{name}.png', ov)
    print(f'{name:22} points rms {rms:.2f} px, groove median {groove:.2f} px, distance {c[5]:.1f}, f {c[6]:.0f}')
    return dict(file=BASE + p['file'], w=w, h=h, cam=c.tolist(), pointsRms=rms, grooveMedian=groove)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    json.dump({k: fit(k) for k in (sys.argv[1:] or PHOTOS)}, open(f'{OUT}/cameras.json', 'w'), indent=1)
