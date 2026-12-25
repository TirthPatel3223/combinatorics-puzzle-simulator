"""Fits the cut cone and the cameras to photos of the solved puzzle, then lays the app's own meshes over them.

  python tools/cloveroctahedron/fit.py fit cubezz1 cubezz3   cone, tip, disc tilt and the cameras, from the groove centre lines
  python tools/cloveroctahedron/fit.py fit                   the cameras of all photos, with the cone of config.ts
  python tools/cloveroctahedron/fit.py layover               Dice of the sticker areas (CONE=.566 or APEX=.155 with TAG=_x: a wrong model as control)

Model units: the octahedron |x| + |y| + |z| <= 1. A photo's nearest vertex is +x; each photo names the others as they lie on it.
"""
import itertools, json, os, subprocess, sys
import cv2, numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.optimize import least_squares
P, OUT = 'dev-assets/octa6/clover/photos/', 'fit-out/clover/'
V = {s + a: tuple((1 if s == '+' else -1) * (a == b) for b in 'xyz') for s in '+-' for a in 'xyz'}
k = 450 / 700
PHOTOS = {  # file, vertices in pixels, groove brightness limit, colours of the faces in sight
    'cubezz1': ('cubezz1.jpg', {'+x': (376*k, 213*k), '+y': (360*k, 32*k), '+z': (12*k, 320*k), '-y': (357*k, 668*k), '-z': (690*k, 345*k)}, 88,
                {(1,1,1): 'purple', (1,1,-1): 'yellow', (1,-1,-1): 'green', (1,-1,1): 'silver'}),
    'cubezz3': ('cubezz3.jpg', {'+x': (355*k, 222*k), '+y': (677*k, 34*k), '+z': (32*k, 32*k), '-y': (20*k, 668*k), '-z': (682*k, 668*k)}, 88,
                {(1,1,1): 'yellow', (1,1,-1): 'blue', (1,-1,-1): 'red', (1,-1,1): 'green'}),
    'museum1': ('m01.jpg', {'+x': (168,347), '+y': (331,64), '+z': (11,66), '-x': (173,2), '-y': (22,250), '-z': (318,244)}, 70,
                {(1,1,1): 'yellow', (-1,1,1): 'blue', (1,1,-1): 'green', (1,-1,1): 'purple'}),
    'cubicle': ('shop1.jpg', {'+x': (740,253), '+y': (765,205), '+z': (507,229), '-y': (567,496), '-z': (836,460)}, 70,
                {(1,1,1): 'orange', (1,1,-1): 'blue', (1,-1,-1): 'yellow', (1,-1,1): 'purple'}),
    'youtube': ('yt_Cxh911UDoTM_5s.png', {'+x': (278,35), '+y': (90,301), '+z': (457,305), '-x': (270,463)}, 80,
                {(1,1,1): 'blue', (-1,1,1): 'yellow'}),
}
APP = {(1,1,1): 'red', (1,1,-1): 'green', (1,-1,-1): 'yellow', (1,-1,1): 'blue', (-1,-1,1): 'orange', (-1,1,1): 'pink', (-1,1,-1): 'silver', (-1,-1,-1): 'purple'}
SIGNED = [np.eye(3)[list(p)] * np.array(s) for p in itertools.permutations(range(3)) for s in itertools.product((1, -1), repeat=3)]
ROT = [m for m in SIGNED if np.linalg.det(m) > 0]

def rodrigues(r): return cv2.Rodrigues(np.asarray(r, float).reshape(3, 1))[0]
def project(p, X, c):
    q = X @ rodrigues(p[:3]).T + p[3:6]
    return p[6] * 1000 * q[:, :2] / q[:, 2:] + c
def load(name): return cv2.imread(P + PHOTOS[name][0])
def centre(im): return np.array([im.shape[1], im.shape[0]]) / 2

def start(name):
    """Camera from the vertices. Its focal length is held near a common value, which few corners leave open."""
    im, pk = load(name), PHOTOS[name][1]
    X, U, c = np.array([V[a] for a in pk], float), np.array(list(pk.values()), float), centre(im)
    rng, best = np.random.default_rng(0), None
    for _ in range(80):
        r = lambda p: np.r_[(project(p, X, c) - U).ravel(), 2 * (np.log(max(p[6], .01)) - np.log(im.shape[0] / 180))]
        s = least_squares(r, np.r_[rng.normal(size=3) * 1.8, 0, 0, 8, im.shape[0] / 180], x_scale=[1, 1, 1, 1, 1, 4, 2], max_nfev=200)
        if s.x[5] > 0 and (best is None or s.cost < best.cost): best = s
    print(name, 'corners rms', np.sqrt(np.mean((project(best.x, X, c) - U) ** 2)).round(2), 'px, distance', best.x[5].round(1))
    return best.x

def thin(m):
    """Zhang-Suen thinning to a centre line."""
    m = np.pad(m.astype(np.uint8), 1)
    while True:
        changed = 0
        for step in (0, 1):
            n = [np.roll(m, s, (0, 1)) for s in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]
            b, a = sum(n), sum((n[i] == 0) & (n[(i + 1) % 8] == 1) for i in range(8))
            c1, c2 = (n[0] * n[2] * n[4], n[2] * n[4] * n[6]) if step == 0 else (n[0] * n[2] * n[6], n[0] * n[4] * n[6])
            kill = (m == 1) & (b >= 2) & (b <= 6) & (a == 1) & (c1 == 0) & (c2 == 0); changed += kill.sum(); m[kill] = 0
        if not changed: return m[1:-1, 1:-1] > 0
def groove_distance(name, up=3):
    im = cv2.resize(load(name), None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)
    dark = cv2.GaussianBlur(im, (0, 0), 1.2).max(2) < PHOTOS[name][2]
    return distance_transform_edt(~thin(dark)) / up, up

N = 240
def curves(q):
    """Every cut on the face (+,+,+): points and whether they lie on the face. q = tilt, half angle, tip."""
    a0 = np.array([np.cos(q[0]), np.sin(q[0]), 0]); axes = np.unique(np.round([m @ a0 for m in SIGNED], 12), axis=0); out = []
    for a in axes[axes.sum(1) > .3]:
        e = np.cross(a, [.3, .5, .8]); e /= np.linalg.norm(e); f = np.cross(a, e); t = np.linspace(0, 2 * np.pi, N, endpoint=False)[:, None]
        d = np.cos(q[1]) * a + np.sin(q[1]) * (np.cos(t) * e + np.sin(t) * f); s = d.sum(1)
        out.append(q[2] * a + d * np.where(s > .05, (1 - q[2] * a.sum()) / np.maximum(s, .05), 50)[:, None])
    e, z = np.linspace(.06, .94, 80), np.zeros(80)
    return np.vstack(out + [np.stack(r, 1) for r in ((e, 1 - e, z), (z, e, 1 - e), (1 - e, z, e))])

def fit(names, free=(True, True, True), q=(np.pi / 8, .5832, .14), cams=None, note=''):
    q0, cams = np.array(q), cams or {n: start(n) for n in names}; data = {n: groove_distance(n) for n in names}; ims = {n: centre(load(n)) for n in names}
    def resid(v, cap, raw=False):
        qq = np.where(free, v[:3], q0); X = curves(qq); w = np.clip((X.min(1) - .015) / .03, 0, 1); w[-240:] = .5; r = []
        for i, n in enumerate(names):
            d, up = data[n]
            for s in PHOTOS[n][3]:
                u = project(v[3 + 7 * i:10 + 7 * i], np.clip(X, -.3, 1.3) * np.array(s), ims[n])
                x = map_coordinates(d, [u[:, 1] * up, u[:, 0] * up], order=1, mode='nearest')
                r.append((w, x) if raw else w * cap * np.tanh(x / cap))
        return sum((a * np.minimum(b, 5)).sum() for a, b in r) / sum(a.sum() for a, _ in r) if raw else np.concatenate(r + [v[:3] - q0])
    v = np.r_[q0, np.concatenate([cams[n] for n in names])]
    for cap in (8., 4., 2.): v = least_squares(resid, v, args=(cap,), x_scale=np.r_[.02, .02, .02, np.tile([.01, .01, .01, .02, .02, .5, .1], len(names))], diff_step=1e-6, max_nfev=25).x
    qq = np.where(free, v[:3], q0); err = resid(v, 0, True)
    print(f"{note or '+'.join(names)}: tilt {np.degrees(qq[0]):.3f} deg, half angle {qq[1]:.4f}, tip {qq[2]:.4f}, mean distance {err:.3f} px", flush=True)
    return qq, {n: v[3 + 7 * i:10 + 7 * i] for i, n in enumerate(names)}

def main_fit():
    names = sys.argv[2:]
    if names: fit(names); return  # the cone, the tip and the tilt, all free
    for n in PHOTOS: np.save(OUT + f'cam_{n}.npy', fit([n], free=(False,) * 3, note='only the camera free: ' + n)[1][n])

KINDS = ['tip', 'edge tip', 'petal', 'blade', 'lens', 'centre']
def layover():
    tag, jobs, names = os.environ.get('TAG', ''), [], sys.argv[2:] or list(PHOTOS)
    for n in names:
        p, im = np.load(OUT + f'cam_{n}.npy'), load(n); c = centre(im)
        g = [m for m in ROT if all(APP[tuple(int(x) for x in m @ np.array(f))] == col for f, col in PHOTOS[n][3].items())]
        assert len(g) == 1, (n, len(g))
        jobs.append(dict(out=OUT + 'r_' + n + tag, R=(rodrigues(p[:3]) @ g[0].T).ravel().tolist(), t=p[3:6].tolist(), f=p[6] * 1000, cx=c[0], cy=c[1], W=im.shape[1], H=im.shape[0]))
    json.dump(jobs, open(OUT + f'cams{tag}.json', 'w'))
    r = subprocess.run('npx vitest run --disable-console-intercept -c tools/cloveroctahedron/vitest.config.ts render.gen', shell=True, env={**os.environ, 'CAMS': OUT + f'cams{tag}.json'}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:] + r.stderr[-2000:])
    print(*[l for l in r.stdout.splitlines() if l.startswith('MODEL')])
    dice = lambda x, y: 2 * (x & y).sum() / max(1, x.sum() + y.sum())
    count = lambda m: sum(s[4] > 12 for s in cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)[2][1:])
    for n in names:
        im, o = load(n), OUT + 'r_' + n + tag; mk, col, ids = cv2.imread(o + '_mask.pgm', 0), cv2.imread(o + '.ppm'), cv2.imread(o + '_id.pgm', 0)
        a = mk == 255; v = cv2.GaussianBlur(im, (0, 0), .6).max(2).astype(float)
        # The photo's stickers: brighter than halfway between the black plastic and that face's sticker.
        lab = cv2.distanceTransformWithLabels((~a).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
        key = (col.astype(int) * [1, 256, 65536]).sum(2); near = np.zeros(lab.max() + 1, int); near[lab[a]] = np.arange(a.size).reshape(a.shape)[a]; near = near[lab]
        side, fam = key.ravel()[near], ids.ravel()[near]; b = np.zeros_like(a); inner = cv2.erode(a.astype(np.uint8), np.ones((5, 5))) > 0
        for s in np.unique(key[a]):
            m = side == s
            if (inner & m).sum() < 40: continue
            black = np.percentile(v[m & (mk == 128)], 10); b |= m & (v > (np.median(v[inner & m]) + black) / 2)
        b &= cv2.erode((mk > 0).astype(np.uint8), np.ones((3, 3))) > 0
        per = ' '.join(f'{name} {dice(a & (ids == i + 1), b & (fam == i + 1)):.2f}' for i, name in enumerate(KINDS))
        lines = im.copy(); cv2.drawContours(lines, cv2.findContours(a.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, (255, 0, 255), 1)
        cv2.imwrite(OUT + f'layover_{n}{tag}.png', np.hstack([im, col, cv2.addWeighted(im, .5, col, .5, 0), lines]))
        print(f'{n:9s} Dice {dice(a, b):.3f} IoU {(a & b).sum() / (a | b).sum():.3f} area model/photo {a.sum() / b.sum():.3f} stickers {count(a)} / {count(b)} | {per}', flush=True)

os.makedirs(OUT, exist_ok=True)
{'fit': main_fit, 'layover': layover}[sys.argv[1]]()
