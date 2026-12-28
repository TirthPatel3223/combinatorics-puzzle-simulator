"""Fits the cut and the eight photos' cameras together: python tools/bermudaminx/fit.py ball|cone|plane
Lines must lie on the photos' dark grooves. Writes fit-out/bermudaminx/<kind>.png and cams-<kind>.json."""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
from shape import *
os.makedirs('fit-out/bermudaminx', exist_ok=True)
PHOTO = dict(venus=4, jupiter=5, mercury=6, mars=7, saturn=8, uranus=9, earth=10, neptune=11)
def project(cam, P, w=750):
    Q = Rot.from_rotvec(cam[:3]).apply(P); z = np.exp(cam[5]) - Q[:, 2]; f = np.exp(cam[6]) * w; return np.c_[w / 2 + f * (Q[:, 0] / z + cam[3]), w / 2 - f * (Q[:, 1] / z + cam[4])]
def load(planet): return cv2.imread('dev-assets/bermudaminx/photos/zii-mfo-%02d.jpg' % PHOTO[planet])
LENS = (np.log(12), np.log(4.1))
TOPS = dict(venus='L', jupiter='F', mercury='R', mars='F', saturn='BL', uranus='F', earth='R', neptune='BR')
TH = np.arange(90) * 4 * D; RAY = np.c_[np.cos(TH), np.sin(TH)]
def start(p):
    """All photos show the white face with a corner at the bottom, and above it the face named in TOPS. The camera is set by the outline."""
    v = U(N[TOPS[p]] - (N[TOPS[p]] @ N['U']) * N['U']); z = N['U']; R = np.array([np.cross(v, z), v, z])  # rows: right, up, towards the eye
    c = np.r_[Rot.from_matrix(R).as_rotvec(), -.004, -.007, LENS]
    hsv = cv2.cvtColor(load(p), cv2.COLOR_BGR2HSV); m = (hsv[..., 2] < 80).astype(np.uint8)
    big = lambda m: (lambda st, lab: lab == 1 + st[1:, 4].argmax())(*(lambda r: (r[2], r[1]))(cv2.connectedComponentsWithStats(m.astype(np.uint8))))
    hull = lambda m: (np.argwhere(m)[:, ::-1] @ RAY.T).max(0); body = big(m); out = hull(body)
    # The white stickers: pale, inside the outline, and joined over the grooves between them.
    fill = cv2.fillPoly(np.zeros_like(m), [cv2.convexHull(np.argwhere(body)[:, ::-1].astype(np.int32))], 1); fill = cv2.erode(fill, np.ones((25, 25), np.uint8))
    white = big(cv2.morphologyEx(((hsv[..., 1] < 45) & (hsv[..., 2] > 185)).astype(np.uint8) & fill, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8))); mid = hull(white)
    C = np.array(CORNERS); Uc = C[C @ N['U'] > .99]; Uc = N['U'] + (Uc - N['U']) * .93
    f = least_squares(lambda c: np.r_[(project(c, C) @ RAY.T).max(0) - 3 - out, 2 * ((project(c, Uc) @ RAY.T).max(0) - mid), 20 * (c[5] - LENS[0])], c, loss='soft_l1', f_scale=2, x_scale=[.05, .05, .05, .005, .005, .05, .05])
    r = (project(f.x, C) @ RAY.T).max(0) - 3 - out; q = (project(f.x, Uc) @ RAY.T).max(0) - mid; return f.x, 'outline %.1f px, white face %.1f px' % (np.abs(r).mean(), np.abs(q).mean())
TOP = ['U', 'F', 'R', 'BR', 'BL', 'L']; SCENE = {p: Lines(p, TOP) for p in PHOTO}
EDGE = []
for i, a in enumerate(CORNERS):
    for b in CORNERS[:i]:
        fs = [f for f in NAMES if a @ N[f] > .999 and b @ N[f] > .999]
        if len(fs) == 2 and all(f in TOP for f in fs): EDGE.append((np.linspace(a, b, 16), N[fs[0]], N[fs[1]]))
def seen(cam, P, n): return ((eye(cam) - P) * n).sum(1) > .12 * np.linalg.norm(eye(cam) - P, axis=1)
def eye(cam): return Rot.from_rotvec(cam[:3]).inv().apply([-np.exp(cam[5]) * cam[3] * 0, 0, np.exp(cam[5])])
def dark(im, sigma):
    g = im.max(2).astype(np.float32); g = np.minimum(g, 150) / 150; return cv2.GaussianBlur(g, (0, 0), sigma)
def look(d, p): return cv2.remap(d, p[:, 0].astype(np.float32), p[:, 1].astype(np.float32), cv2.INTER_LINEAR, borderValue=1).ravel()
EP = np.concatenate([e[0] for e in EDGE])
# As many points as the lines of the printed nets have: a cut that leaves shorter lines must pay.
FULL = {p: .9 * SCENE[p].at(ball(.789, 0))[1].sum() for p in PHOTO}
def residual(cam, planet, beyond, d):
    P, w = SCENE[planet].at(beyond); return np.r_[look(d, project(cam, P)) * w * (1200 / max(300, w.sum())) ** .5, .05 * max(0, FULL[planet] - w.sum()), .7 * look(d, project(cam, EP))]
KIND = {'ball': (lambda x: ball(*x), [.74, .4]), 'cone': (lambda x: cone(*x), [0., .62]), 'plane': (lambda x: ball(x[0], 0), [.789])}
def pull(cam): return np.r_[2 * (cam[5] - LENS[0]), 0]
def camera(a):
    p, c, kind, x, d = a; return least_squares(lambda c: np.r_[residual(c, p, KIND[kind][0](x), d), pull(c)], c, x_scale=[.02, .02, .02, .004, .004, .02, .02], diff_step=1e-4, max_nfev=12).x
def alone(a):
    p, c, kind, x, d = a; f = least_squares(lambda z: np.r_[residual(z[:7], p, KIND[kind][0](z[7:]), d), pull(z[:7])], np.r_[c, x], x_scale=[.02, .02, .02, .004, .004, .02, .02] + [.02] * len(x), diff_step=3e-4, max_nfev=15); return f.x[7:]
SCAN = {'ball': [(d, b) for d in np.arange(.3, .82, .04) for b in np.arange(.02, 1.1, .12)], 'cone': [(t, h) for t in np.arange(-1, .31, .13) for h in np.arange(.2, 1, .05)], 'plane': [(d,) for d in np.arange(.6, .9, .01)]}
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    kind = sys.argv[1]; make, x0 = KIND[kind]; ims = {p: load(p) for p in PHOTO}; cams = {}; os.makedirs('fit-out/bermudaminx', exist_ok=True)
    for p in PHOTO: cams[p], c = start(p); print(p, c, end='; ')
    print(); names = list(PHOTO); ds = {p: dark(im, 4) for p, im in ims.items()}
    # The cameras stand; a scan over the cut's numbers finds where to start.
    grid = [np.array(v) for v in SCAN[kind]]; tot = [sum((residual(cams[p], p, make(v), ds[p]) ** 2).sum() for p in names[:4]) for v in grid]; x = grid[int(np.argmin(tot))]; print('scan starts at', x.round(3))
    with ProcessPoolExecutor(4) as pool:
        for sigma in (6, 3):
            ds = {p: dark(im, sigma) for p, im in ims.items()}
            for turn in range(2):
                cams = dict(zip(names, pool.map(camera, [(p, cams[p], kind, x, ds[p]) for p in names])))
                x = least_squares(lambda y: np.concatenate([residual(cams[p], p, make(y), ds[p]) for p in names]), x, x_scale=[.02] * len(x), diff_step=2e-3, max_nfev=8).x
            grey = {p: residual(cams[p], p, make(x), ds[p]).mean() for p in names}
            print(kind, 'blur', sigma, 'x', x.round(4), 'mean grey %.4f' % np.mean(list(grey.values())), flush=True)
        each = list(pool.map(alone, [(p, cams[p], kind, x, ds[p]) for p in names]))
    for p, e in zip(names, each): print('  ', p, 'alone', e.round(4), 'grey %.3f' % grey[p])
    json.dump({'x': list(x), 'each': [list(e) for e in each], 'cams': {p: list(c) for p, c in cams.items()}}, open(f'fit-out/bermudaminx/cams-{kind}.json', 'w'))
    tiles = []
    for p in names:
        im = ims[p].copy(); P, w = SCENE[p].at(make(x))
        for a in project(cams[p], P)[w > .5]: cv2.circle(im, tuple(int(v) for v in a.round()), 2, (0, 255, 0), -1)
        for a in project(cams[p], EP): cv2.circle(im, tuple(int(v) for v in a.round()), 2, (255, 255, 0), -1)
        tiles.append(im[0:730])
    cv2.imwrite(f'fit-out/bermudaminx/{kind}.png', cv2.resize(np.vstack([np.hstack(tiles[:4]), np.hstack(tiles[4:])]), None, fx=.62, fy=.62, interpolation=cv2.INTER_AREA))
