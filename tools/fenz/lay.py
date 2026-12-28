"""Cameras of the photos from marked corners, written to tools/gridmods/photos.json and layover.json for tools/gridmods/layover.py.
  python tools/fenz/lay.py [flower-earth4 ...]     only these photos    (photos: dev-assets/fenz/raw, from grigorusha.com)"""
import json, os, sys, cv2, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
D = np.pi / 180
aim = lambda a, e: np.array([np.sin(a * D) * np.cos(e * D), np.sin(e * D), np.cos(a * D) * np.cos(e * D)])
turn = lambda a, t, v: Rn.from_rotvec(a * t * D).apply(v)
A = 720 / 7 * D; C = np.cos(A) / (1 - np.cos(A)); RISE = np.arcsin(np.sqrt((1 + 2 * C) / 3)) / D
FL = [aim(0, RISE), aim(-120, RISE), aim(120, RISE)]; PY = [aim(0, 19.4712), aim(-120, 19.4712), aim(120, 19.4712), np.array([0, -1., 0])]
TIP = np.sqrt((1 - C) / (1 + C)) / np.cos(2 * np.pi / 7)
def tip(f, k): a, b = FL[f], FL[(f + 1) % 3]; return a + TIP * turn(a, -360 / 7 * k, (b - C * a) / np.linalg.norm(b - C * a))
F, L, R, W = 0, 1, 2, 3
# Front views: the faces right and left, then the corners of the right one (common tip, next, notch, last) and two of the left one.
S = .7
FRONT = {'earth1': (F, L, (0, 0), [(195, 24), (378, 152), (371, 300), (181, 347), (29, 132), (81, 385)]), 'mars1': (L, R, (0, 0), [(205, 25), (362, 145), (373, 288), (205, 320), (38, 148), (118, 385)]),
  'mars2': (F, L, (446, 0), [(645, 27), (810, 142), (812, 300), (645, 343), (475, 150), (540, 390)]), 'mercury1': (L, R, (446, 420), [(653, 452), (826, 575), (818, 740), (632, 765), (480, 562), (525, 812)]),
  'mercury2': (F, L, (892, 420), [(1092, 452), (1262, 560), (1265, 712), (1107, 752), (926, 577), (1007, 812)]), 'mercury3': (R, F, (1338, 420), [(1553, 450), (1690, 562), (1702, 712), (1555, 755), (1370, 567), (1453, 810)]),
  'venus1': (L, R, (1314, 420), [(1512, 455), (1680, 555), (1683, 700), (1527, 755), (1350, 573), (1437, 812)])}
# Views of three faces: the left one, then the common tip, the far ends of the edges left-top, top-below, below-left, the notched tips of top, left, below.
THREE = {'earth3': (L, [(322, 262), (110, 48), (567, 253), (175, 549), (258, 54), (82, 418), (470, 398)]), 'venus2': (R, [(242, 270), (145, 50), (550, 297), (130, 528), (315, 72), (82, 398), (468, 430)]),
  'mars3': (L, [(283, 256), (110, 28), (588, 262), (150, 558), (285, 46), (62, 412), (497, 418)]), 'mercury4': (R, [(255, 268), (140, 38), (583, 292), (130, 561), (302, 72), (64, 415), (490, 445)])}
# After F2: the corners that did not move out of their places. Its scores against F, F2, F3 and back tell the turn.
TURNED = {'earth4': (R, [(285, 262), (120, 40), (577, 272), (140, 563), (60, 425), (485, 455)])}
z = lambda x, y: (30 + x / 2.2, 20 + y / 2.2)
BACK = {'earth2': ([tip(0, 4), tip(0, 6), tip(2, 6), tip(2, 4), tip(1, 4)], [z(245, 222), z(48, 890), z(625, 42), z(1108, 765), z(228, 1168)])}
# The Pyraminx: the faces left and right, the corners top, left, right, bottom.
PYRA = {'earth1': (F, R, (0, 0), [(162, 22), (36, 189), (299, 177), (184, 372)]), 'earth2': (W, L, (400, 0), [(561, 24), (433, 184), (699, 181), (572, 374)]), 'mercury1': (W, L, (0, 400), [(157, 420), (24, 578), (291, 578), (157, 776)]),
  'mercury2': (F, R, (400, 400), [(556, 417), (428, 580), (691, 569), (573, 768)]), 'venus1': (L, F, (800, 400), [(956, 421), (833, 588), (1098, 595), (946, 773)]), 'venus2': (W, R, (1200, 400), [(1343, 419), (1226, 596), (1499, 584), (1342, 775)])}
def project(q, X, c): Y = X @ Rn.from_rotvec(q[:3]).as_matrix().T + [q[3], q[4], np.exp(q[5])]; return np.exp(q[6]) * Y[:, :2] / Y[:, 2:] + c, Y[:, 2]
def fit(X, x, c, free):
    X, x = np.array(X), np.array(x, float); best = None; rng = np.random.default_rng(0)
    def res(q): p, zz = project(q, X, c + q[7:9] if free else c); return np.r_[(p - x).ravel(), q[6] - np.log(1000), (q[7:9] / 150 if free else []), np.minimum(0, zz - 1) * 1000]
    for _ in range(40):
        s = least_squares(res, np.r_[rng.normal(size=3) * 1.5, 0, 0, np.log(9), np.log(1300), [0, 0] * free], max_nfev=200)
        if best is None or s.cost < best.cost: best = s
    q = best.x; return q, np.linalg.norm(project(q, X, c + q[7:9] if free else c)[0] - x, axis=1)
if __name__ == '__main__':
    here = 'tools/gridmods/'; photos, lay = json.load(open(here + 'photos.json')), json.load(open(here + 'layover.json')); os.makedirs('dev-assets/fenz/pad', exist_ok=True)
    jobs = []
    for n, (r, l, o, m) in FRONT.items(): jobs.append(('flower', n, [tip(r, k) for k in (1, 3, 4, 6)] + [tip(l, k) for k in (6, 4)], [((u - o[0]) / S, (v - o[1]) / S) for u, v in m], False))
    for n, (l, m) in THREE.items(): t, b = (l + 1) % 3, (l + 2) % 3; jobs.append(('flower', n, [tip(l, 1), tip(l, 6), tip(t, 6), tip(b, 6), tip(t, 4), tip(l, 4), tip(b, 4)], m, False))
    for n, (l, m) in TURNED.items(): t, b = (l + 1) % 3, (l + 2) % 3; jobs.append(('flower', n, [tip(l, 1), tip(l, 6), tip(t, 6), tip(b, 6), tip(l, 4), tip(b, 4)], m, False))
    for n, (X, x) in BACK.items(): jobs.append(('flower', n, X, x, True))
    for n, (l, r, o, m) in PYRA.items():
        up = np.cross(PY[l] + PY[r], PY[r] - PY[l]); a, b = sorted((v for v in range(4) if v not in (l, r)), key=lambda v: PY[v] @ up)
        jobs.append(('pyraminx', n, [-3 * PY[a], -3 * PY[r], -3 * PY[l], -3 * PY[b]], [((u - o[0]) * 1.5, (v - o[1]) * 1.5) for u, v in m], False))
    for kind, n, X, x, free in jobs:
        if sys.argv[1:] and f'{kind}-{n}' not in sys.argv[1:]: continue
        f = f'fenz/raw/{kind}_{n}.jpg'; im = cv2.imread('dev-assets/' + f); h, w = im.shape[:2]; c = np.array([w / 2, h / 2]); q, e = fit(X, x, c, free); key = f'fenz-{kind}-{n}'; entry = {'puzzle': f'fenz-bermuda-{kind}-{n[:-1]}'}
        if free:   # the photo is cut out of a larger one: padded until the optical centre is its middle
            dx, dy = np.round(2 * q[7:9]).astype(int); l, r, t, b = max(0, -dx), max(0, dx), max(0, -dy), max(0, dy); im = cv2.copyMakeBorder(im, t, b, l, r, cv2.BORDER_REPLICATE); f = f'fenz/pad/{kind}_{n}.png'; cv2.imwrite('dev-assets/' + f, im); H, Wd = im.shape[:2]
            entry['blank'] = [[[0, 0], [Wd, 0], [Wd, t], [0, t]], [[0, H - b], [Wd, H - b], [Wd, H], [0, H]], [[0, 0], [l, 0], [l, H], [0, H]], [[Wd - r, 0], [Wd, 0], [Wd, H], [Wd - r, H]]]; entry['blank'] = [[[int(v) for v in p] for p in g] for g, k in zip(entry['blank'], (t, b, l, r)) if k]; h, w = H, Wd
        Rm = np.diag([1, -1, -1]) @ Rn.from_rotvec(q[:3]).as_matrix(); entry['cam'] = [round(float(v), 5) for v in [*Rn.from_matrix(Rm).as_rotvec(), q[3], -q[4], np.exp(q[5]), q[6] - np.log(max(h, w) / 2)]]
        photos[key] = [f, None]; lay[key] = {**{k: v for k, v in lay.get(key, {}).items() if k not in ('cam', 'blank')}, **entry}; print(key, 'px', e.round(1), 'distance', round(np.exp(q[5]), 1), 'focal', round(np.exp(q[6])), 'centre', q[7:9].round() if free else '')
    dump = lambda d: '{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in d.items()) + '\n}\n'
    open(here + 'photos.json', 'w', newline='\n').write(json.dumps(photos, indent=0)); open(here + 'layover.json', 'w', newline='\n').write(dump(lay))
