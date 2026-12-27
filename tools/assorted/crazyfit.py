"""Fits the crazy cubes to their photos: python -I tools/assorted/crazyfit.py [name...]

Shape: half an edge is 1; the layers' cuts, the circle's radius on the face, the bulge of a puffed-up face. Every photo has its
own camera. The cube's corners are marked by eye for a start; then all lines of the model are laid on the photo's grooves, first
on blurred ones. Prints the numbers and draws the lines on the photos (fit-out/assorted/crazy-<name>.png)."""
import sys, os, json
import numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
from concurrent.futures import ProcessPoolExecutor
D = 'dev-assets/crazy/photos/'; K = np.array([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, -1, -1]], float)
FACES = [(2, 0, 1), (0, 2, 1), (1, 0, 2)]  # normal axis, and the two along the face: the left (z), right (x) and top (y) one
W9 = 2.25; Z7 = 9 / 7
black = [(205, 91), (301, 112), (380, 86), (289, 64), (206, 212), (301, 244), (380, 206)]
white = [(207, 81), (317, 94), (383, 83), (284, 70), (206, 225), (313, 239), (383, 224)]
P = {
 'planets': dict(cuts=[1/3], r=.82, photos=[(f'dayan-mf8-crazy-3x3-plus-{p}-2', W9, black) for p in ('earth', 'jupiter', 'mars', 'venus')]),
 'planets-white': dict(cuts=[1/3], r=.82, photos=[(f'dayan-mf8-crazy-3x3-plus-{p}-1', W9, white) for p in ('earth', 'mars', 'venus')]),
 'two-faces': dict(cuts=[1/3], r=.82, round=[2], photos=[('dayan-mf8-crazy-3x3-2-faces-1', 1.5, [(229, 95), (311, 113), (385, 84), (302, 56), (230, 187), (305, 217), (381, 184)]), ('dayan-mf8-crazy-3x3-2-faces-2', 1.5, [(27, 88), (99, 113), (181, 87), (103, 63), (26, 200), (97, 231), (180, 187)]), ('dayan-mf8-crazy-3x3-2-faces-2', 1.5, [(221, 95), (299, 121), (378, 97), (300, 64), (221, 197), (297, 231), (375, 199)])]),
 'four-faces': dict(cuts=[1/3], r=.82, round=[0, 1], photos=[('dayan-mf8-crazy-3x3-4-faces-1', 1.5, [(223, 113), (311, 139), (383, 111), (300, 80), (224, 213), (310, 246), (382, 212)]), ('dayan-mf8-crazy-3x3-4-faces-2', 1.5, [(14, 80), (90, 114), (179, 84), (100, 48), (15, 194), (92, 225), (178, 187)]), ('dayan-mf8-crazy-3x3-4-faces-2', 1.5, [(220, 86), (305, 113), (385, 84), (300, 49), (220, 190), (305, 226), (384, 191)])]),
 'mf8-2x2': dict(cuts=[0], r=.79, photos=[('mf8-crazy-2x2-plus-type-000-1', W9, [(165, 75), (294, 84), (354, 75), (235, 68), (165, 219), (290, 243), (352, 218)]), ('mf8-crazy-2x2-plus-type-001-1', W9, [(182, 76), (318, 82), (376, 74), (255, 60), (182, 221), (314, 245), (374, 219)]), ('mf8-crazy-2x2-plus-type-011-1', W9, [(181, 75), (310, 83), (380, 75), (262, 60), (180, 223), (308, 246), (372, 218)])]),
 'ss-2x2': dict(flank=1, hold=.1, cuts=[0], r=.8, photos=[('shengshou-crazy-2x2-1', 1121/400, [(257, 119), (315, 148), (394, 125), (339, 85), (257, 203), (313, 239), (388, 197)]), ('shengshou-crazy-2x2-2', 473/380, [(42, 104), (194, 187), (337, 100), (187, 15), (49, 263), (194, 355), (325, 246)])]),
 'ss-full-2x2': dict(hold=.12, cuts=[0], r=.6, photos=[('shengshou-full-function-crazy-2x2-1', W9, [(213, 78), (312, 90), (390, 88), (288, 65), (209, 221), (310, 237), (384, 208)])]),
 'super-2x2': dict(cuts=[0], r=.76, photos=[('super-crazy-2x2-1', W9, [(176, 80), (312, 93), (364, 73), (240, 62), (177, 222), (309, 243), (362, 217)])]),
 'ss-3x3': dict(hold=.6, cuts=[1/3], r=.5, bulge=.12, photos=[('shengshou-crazy-3x3-1', 1, [(482, 165), (720, 220), (841, 167), None, (480, 390), (682, 489), (795, 398)])]),
 'calvin-3x3': dict(hold=.6, cuts=[1/3], r=.5, bulge=.1, photos=[('calvins-full-function-crazy-3x3-center-locking-1', 1, [(477, 183), (691, 229), (857, 180), (613, 140), (470, 439), (688, 502), (839, 439)])]),
 'domino': dict(cuts=[1/3], r=.8, thin=2/3, photos=[('diansheng-crazy-3x3x2-1', W9, [(205, 93), (310, 116), (357, 100), (262, 87), (205, 220), (308, 245), (353, 231)], 0), ('diansheng-crazy-3x3x2-2', 1, [(22, 114), (197, 180), (345, 102), (166, 16), (23, 234), (195, 346), (344, 221)], 2)]),
 '4x4-v1': dict(cuts=[.5, 0], r=.4, photos=[('shengshou-crazy-4x4-1', Z7, [(365, 115), (545, 148), (686, 113), (512, 96), (364, 337), (540, 391), (672, 337)])]),
 '4x4-v2': dict(hold=.6, cuts=[.56, 0], r=.75, bulge=.1, photos=[('shengshou-crazy-4x4-v2-1', 1, [(358, 148), (621, 179), (842, 155), None, (368, 492), (613, 557), (832, 484)])]),
 '4x4-v3': dict(hold=.6, cuts=[.5, 0], r=.85, bulge=.1, photos=[('shengshou-crazy-4x4-v3-1', Z7, [(336, 157), (511, 185), (600, 160), None, (327, 350), (500, 396), (590, 363)])]),
 '5x5-v1': dict(hold=.6, cuts=[.6, .25], r=.4, bulge=.1, photos=[('shengshou-crazy-5x5-v1-1', Z7, [(324, 147), (520, 155), (628, 149), None, (320, 366), (515, 397), (623, 366)])]),
 '5x5-v2': dict(hold=.6, cuts=[.6, .2], r=.5, bulge=.1, photos=[('shengshou-crazy-5x5-v2-1', Z7, [(315, 128), (500, 145), (658, 137), None, (320, 368), (496, 410), (648, 365)])]),
 '5x5-v3': dict(hold=.6, cuts=[.6, .2], r=.75, bulge=.1, photos=[('shengshou-crazy-5x5-v3-1', Z7, [(312, 141), (535, 162), (635, 130), None, (310, 375), (525, 421), (633, 356)])]),
 '5x5-v4': dict(hold=.6, cuts=[.6, .2], r=.88, bulge=.1, photos=[('shengshou-crazy-5x5-v4-1', Z7, [(320, 115), (540, 135), (665, 120), None, (312, 365), (530, 410), (655, 357)])]),
}
def project(cam, X, w, h):
    Q = R.from_rotvec(cam[:3]).apply(X); z = np.exp(cam[5]) - Q[:, 2]; f = np.exp(cam[6]) * w; return np.c_[w / 2 + f * (Q[:, 0] / z + cam[3]), h / 2 - f * (Q[:, 1] / z + cam[4])]
def lift(u2, b):
    """How high a face stands at the distance sqrt(u2) from its middle."""
    if b < 1e-4: return np.ones_like(u2)
    r = (1 + b * b) / (2 * b); return 1 + b - r + np.sqrt(np.maximum(r * r - u2, 1e-6))
def rim(t, b):
    """Along the edge between two faces: their common height."""
    q = np.ones_like(t)
    for _ in range(30): q = lift(q * q + t * t, b)
    return q
def lines(s, n=70):
    """Points of the model's lines on the three visible faces, as {kind: points}."""
    b = s.get('bulge', 0); v = float(rim(np.array([1.]), b)[0]) if b else 1.
    for _ in range(20): v = float(rim(np.array([v]), b)[0]) if b else 1.
    out = {}; t = np.linspace(-.97, .97, n)
    for k, (a, i, j) in enumerate(FACES):
        def put(name, p, q):
            X = np.zeros((len(p), 3)); X[:, i], X[:, j] = p, q; X[:, a] = lift(p * p + q * q, b)
            if 'thin' in s: X[:, s['flat']] *= s['thin']
            out.setdefault(name, []).append(X)
        thin = 'thin' in s
        for c in s['cuts']:
            for d in ({c, -c}):
                e = rim(np.array([d]), b)[0] if b else 1.
                for g, (p, q) in enumerate(((np.full(n, d), t * e), (t * e, np.full(n, d)))):
                    if thin and k != s['flat_face'] and (i, j)[g] == s['flat']: continue
                    put(f'cut {c:.2f}' if False else 'cut' + str(s['cuts'].index(c)), p, q)
        if thin and k != s['flat_face']: put('mid', *((np.zeros(n), t) if i == s['flat'] else (t, np.zeros(n))))
        if k in s.get('round', (0, 1, 2)) and not (thin and k != s['flat_face']): w = np.linspace(0, 2 * np.pi, 2 * n, endpoint=False); put('circle', s['r'] * np.cos(w), s['r'] * np.sin(w))
    q = rim(t * v, b) if b else np.ones(n); u = t * v
    E = []
    for a, i, j in FACES:  # the edge along a, near the viewer
        X = np.zeros((n, 3)); X[:, a] = u; X[:, i] = X[:, j] = q; E.append(X)
    if 'thin' in s: E = [e * np.where(np.arange(3) == s['flat'], s['thin'], 1) for e in E]
    out['edge'] = E; return {k: np.concatenate(x) for k, x in out.items()}, v
def maps(im, size):
    L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.uint8); n = int(size * .05) | 1; e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    hat = sum(cv2.morphologyEx(L[..., c], cv2.MORPH_BLACKHAT, e).astype(np.float32) * (1 if c == 0 else .7) + (.4 * cv2.morphologyEx(L[..., c], cv2.MORPH_TOPHAT, e).astype(np.float32) if c == 0 else 0) for c in range(3)); hat = np.minimum(hat, 45)
    g = np.sqrt(sum(cv2.Sobel(cv2.GaussianBlur(L[..., c], (0, 0), 1.2).astype(np.float32), cv2.CV_32F, *d) ** 2 for c in range(3) for d in ((1, 0), (0, 1)))); return hat, np.minimum(g, 160)
def run(name):
    cv2.setNumThreads(1); T = P[name]; free = [('r', None)]
    keys = ['r'] + [f'c{i}' for i, c in enumerate(T['cuts']) if c] + (['bulge'] if 'bulge' in T else []) + (['thin'] if 'thin' in T else [])
    x0 = [T['r']] + [c for c in T['cuts'] if c] + ([T['bulge']] if 'bulge' in T else []) + ([T['thin']] if 'thin' in T else [])
    def shape(x, flat):
        s = dict(cuts=list(T['cuts'])); 
        for k, q in zip(keys, x):
            if k[0] == 'c': s['cuts'][int(k[1:])] = q
            else: s[k] = q
        if 'round' in T: s['round'] = T['round']
        if flat is not None: s['flat_face'] = flat; s['flat'] = FACES[flat][0]
        return s
    ims, cams, marks, M = [], [], [], []
    for ph in T['photos']:
        im = cv2.imread(D + ph[0] + '.jpg'); up = 2 if im.shape[1] < 700 else 1; im = cv2.resize(im, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC) if up > 1 else im; h, w = im.shape[:2]; flat = ph[3] if len(ph) > 3 else None
        on = [i for i, m in enumerate(ph[2]) if m]; Y = np.array([ph[2][i] for i in on], float) * ph[1] * up; s = shape(x0, flat); v = lines(s)[1]; X = K[on] * v
        if flat is not None: X[:, s['flat']] *= s['thin']
        size = np.ptp(Y, 0).mean(); best = None
        for ry in (-.3, -.6, -.9):
            for rx in (.2, .5):
                q = np.r_[(R.from_euler('x', rx) * R.from_euler('y', ry)).as_rotvec(), 0, 0, np.log(9.), np.log(9 * size / 2.8 / w)]; c = Y.mean(0); q[3:5] = [(c[0] - w / 2) / (np.exp(q[6]) * w), -(c[1] - h / 2) / (np.exp(q[6]) * w)]
                f = least_squares(lambda q: np.r_[(project(q, X, w, h) - Y).ravel(), 4 * (q[5] - np.log(9.))], q, loss='soft_l1', f_scale=4, max_nfev=200); best = f if best is None or f.cost < best.cost else best
        ims.append(im); cams.append(best.x); marks.append((X, Y)); M.append(maps(im, size)); print(name, ph[0][-20:], 'marks rms', round(float(np.sqrt(((project(best.x, X, w, h) - Y) ** 2).sum(1).mean())), 1), 'cube', round(size), flush=True)
    k = len(x0); v = np.r_[x0, np.concatenate(cams)]; scale = np.r_[np.full(k, .02), np.tile([.03, .03, .03, .01, .01, .2, .2], len(ims))]
    for blur in (7, 4, 2.2, 1.3):
        B = []
        for im, (hat, g) in zip(ims, M):
            z = blur * np.sqrt(im.shape[1] / 900); a, b = (cv2.GaussianBlur(q, (0, 0), z) for q in (hat, g)); B.append((a / np.percentile(a, 99.5), b / np.percentile(b, 99.5)))
        def res(v):
            out = []
            for i, (im, (a, b)) in enumerate(zip(ims, B)):
                ph = T['photos'][i]; h, w = im.shape[:2]; cam = v[k + 7 * i:k + 7 * i + 7]; L, _ = lines(shape(v[:k], ph[3] if len(ph) > 3 else None))
                for kind, X in L.items():
                    p = project(cam, X, w, h).astype(np.float32); q = cv2.remap(b if kind == 'edge' or (kind == 'circle' and T.get('flank')) else a, p[:, 0:1], p[:, 1:2], cv2.INTER_LINEAR, borderValue=0)[:, 0]; out.append((1 - np.minimum(q, 1)) * (.9 if kind == 'edge' else 1) * np.sqrt(200 / len(X)))
                X, Y = marks[i]; out.append((project(cam, X, w, h) - Y).ravel() * T.get('hold', .05)); out.append([1.5 * (cam[5] - np.log(9.))])
            out.append((v[:k] - x0) * 4); return np.concatenate(out)
        f = least_squares(res, v, x_scale=scale, diff_step=3e-4, max_nfev=60, loss='linear'); v = f.x
    s = dict(zip(keys, np.round(v[:k], 4).tolist())); rows = []
    for i, im in enumerate(ims):
        ph = T['photos'][i]; h, w = im.shape[:2]; o = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); L, _ = lines(shape(v[:k], ph[3] if len(ph) > 3 else None), 160)
        for kind, X in L.items():
            for x, y in project(v[k + 7 * i:k + 7 * i + 7], X, w, h): cv2.circle(o, (int(x * 2 + .5), int(y * 2 + .5)), 1, (0, 0, 255) if kind == 'circle' else (255, 0, 255) if kind == 'edge' else (0, 0, 0) if 'planets' != name else (0, 255, 255), -1)
        lo, hi = marks[i][1].min(0) * 2 - 30, marks[i][1].max(0) * 2 + 30; o = o[max(0, int(lo[1])):int(hi[1]), max(0, int(lo[0])):int(hi[0])]; rows.append(cv2.resize(o, (700, int(700 * o.shape[0] / o.shape[1]))))
    H = max(r.shape[0] for r in rows); cv2.imwrite(f'fit-out/assorted/crazy-{name}.png', np.hstack([cv2.copyMakeBorder(r, 0, H - r.shape[0], 0, 0, cv2.BORDER_CONSTANT) for r in rows]))
    json.dump(dict(shape=s, cams=[(p[0], im.shape[:2], v[k + 7 * i:k + 7 * i + 7].tolist()) for i, (p, im) in enumerate(zip(T['photos'], ims))]), open(f'fit-out/assorted/crazy-{name}.json', 'w')); return f'{name}: {s}  cost {f.cost:.1f}'
if __name__ == '__main__':
    os.makedirs('fit-out/assorted', exist_ok=True)
    with ProcessPoolExecutor(6) as ex:
        for t in ex.map(run, sys.argv[1:] or list(P)): print(t, flush=True)
