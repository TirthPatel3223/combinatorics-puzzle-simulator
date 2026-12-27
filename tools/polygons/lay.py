"""Lays the app's FINAL meshes over the shop photos: python tools/polygons/lay.py [id...]
(after ONLY=<ids> npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts)

The camera (7 numbers) is fitted to the corners of the solid that were marked by hand on each photo (fit.py and MORE below) and to
nothing else: neither the cuts nor the model move it. Scores as in tools/assorted/lay.py, and `cells`: every
piece's part of every face alone; `wrong` has every cut moved by 0.05.
Writes fit-out/<id>/layover.png and scores.json."""
import sys, json, os; sys.path[:0] = ['tools/assorted', 'tools/polygons']; sys.stdout.reconfigure(encoding='utf-8')
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
import importlib.util; _s = importlib.util.spec_from_file_location('marked', 'tools/polygons/fit.py'); _m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m); MARKED = _m.P
from pose import project
from layover import render, dice
import lay as L
DIR = 'dev-assets/polygon8/photos/'
K = lambda n, pts: dict(n=n, corners=pts)
MORE = {
 'triangle-1-1': K(3, [(-1,'H',417.5,365),(0,'H',717.5,366),(1,'H',543.7,233),(-1,'-H',412,524),(0,'-H',690,528),(-1,'h',416,422),(0,'h',707.5,423),(-1,'-h',415,476),(0,'-h',697,478)]),
 'heptagon-1-1': K(7, [(-1,'H',515.5,353.7),(0,'H',646.7,364),(-1,'-H',502.5,540),(0,'-H',621,553.7),(-1,'h',509,421),(0,'h',639,431),(-1,'-h',505.5,485),(0,'-h',627.5,498),(-2,'H',445,291),(-2,'-H',443,475),(1,'H',725,313.7),(1,'-H',689.5,498.7),(2,'H',696,245),(3,'H',587.5,213.7),(-3,'H',485,231)]),
 'octagon-1-1': K(8, [(3,'H',513.2,322.7),(4,'H',626.6,339.5),(3,'-H',494,522.3),(4,'-H',598.6,544),(3,'h',506,392.6),(4,'h',618,410.8),(3,'-h',498.6,461.5),(4,'-h',605.3,481.5),(2,'H',450.8,270.7),(2,'-H',440,462.8),(5,'H',716,307.5),(5,'-H',681.3,504),(1,'H',474,215.5),(0,'H',555.4,192),(7,'H',653.6,206),(6,'H',722,250)]),
 'hexagon-0-tower-1': K(6, [(0,'H',573.5,258),(1,'H',712,252.7),(0,'-H',545.5,524.3),(1,'-H',663.7,523),(-1,'H',491.6,194),(-1,'-H',481,446.7),(2,'H',756.3,184.7),(2,'-H',702.9,450),(-2,'H',545.5,130.8),(3,'H',665,125),(0,'k',568.2,318.9),(1,'k',699.7,314),(0,'h',561,376.2),(1,'h',690.4,372.2),(0,'-h',556.7,430),(1,'-h',681.6,427),(0,'-k',550.8,479.5),(1,'-k',670,477.6)]),
 # after 2D3' S: corners by azimuth, two of them of the half that turned over
 'mf8-super-square-1-3': K(4, [(2,'H',576.3,216.3),(2,'-H',570,436),(3,'H',812.5,156.3),(3,'-H',795,375),(2,'k',572,273.3),(2,'0',572.5,330.5),(2,'-k',572.8,385.8),(3,'k',808.8,211.3),(3,'0',803.8,268.8),(3,'-k',799.5,323.8),(165/90-.5,'H',457.5,135),(75/90-.5,'H',607.5,22.5),(165/90-.5,'-H',466,346),(165/90-.5,'k',458,187.5),(165/90-.5,'0',460.5,243.8),(165/90-.5,'-k',463,295)]),
}
ALL = {**MARKED, **MORE}
LEVELS = {'triangle': dict(H=1.23, h=.41), 'mf8': dict(H=1., k=.5), 'hexagon-0-tower': dict(H=1.66, k=.996, h=.332)}
def world(photo):
    d = ALL[photo]; n = d['n']; v = {**dict(H=.985, h=.985 / 3), **next((q for k, q in LEVELS.items() if photo.startswith(k)), {}), '0': 0.}; out = []
    for k, l, *_ in d['corners']: a = (k + .5) * 2 * np.pi / n; r = 1 / np.cos(np.pi / n); out.append([r * np.sin(a), -v[l[1:]] if l[0] == '-' else v[l], r * np.cos(a)])
    return np.array(out), np.array([[x, y] for *_, x, y in d['corners']])
def camera(photo, box, w, h):
    W, xy = world(photo); xy = xy - box; best = None
    for az in range(0, 360, 60):
        for el in (30,):
            q = np.r_[(Rot.from_euler('x', el, degrees=True) * Rot.from_euler('y', -az, degrees=True)).as_rotvec(), 0, 0, np.log(9), np.log(2.5)]
            f = lambda c: np.r_[(project(c, W, w, h) - xy).ravel(), (c[5] - np.log(9)) * 1.]
            r = least_squares(f, q, loss='soft_l1', f_scale=2, max_nfev=200, x_scale=[.05, .05, .05, .02, .02, .3, .3])
            if best is None or r.cost < best.cost: best = r
    return best.x, np.sqrt(((project(best.x, W, w, h) - xy) ** 2).sum(1).mean())
def cells(mesh, cam, im, look):
    """Every piece's visible part of a face against the same part of the photo: the photo is divided along its own grooves, by a flood
    that starts from the inner half of each part and stops where the grooves are strongest."""
    h, w = im.shape[:2]; tag, who = render(mesh, cam, (w, h), 1, lambda p: p); part = np.where(who >= 0, who * 100 + tag + 1, -1); got, size = [], []
    seeds = np.zeros((h, w), np.int32); ids = [k for k in np.unique(part) if k >= 0 and (part == k).sum() > w * h / 1500]
    for i, k in enumerate(ids): d = cv2.distanceTransform((part == k).astype(np.uint8), cv2.DIST_L2, 5); seeds[d > .5 * d.max()] = i + 2
    seeds[cv2.dilate((who >= 0).astype(np.uint8), np.ones((9, 9))) == 0] = 1
    flood = cv2.watershed(cv2.cvtColor((look * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), seeds)
    for i, k in enumerate(ids): got.append(dice(part == k, flood == i + 2)); size.append((part == k).sum())
    return round(float(np.average(got, weights=size)), 3)
def strength(im):
    """How much the picture changes from spot to spot, the grain of the plastic smoothed away."""
    G = cv2.cvtColor(cv2.bilateralFilter(im, 9, 40, 5), cv2.COLOR_BGR2LAB); n = max(7, im.shape[1] // 90 | 1); hat = sum(cv2.morphologyEx(G[..., q], cv2.MORPH_BLACKHAT, np.ones((n, n))).astype(np.float32) for q in range(3)); step = sum(np.hypot(cv2.Sobel(G[..., q], cv2.CV_32F, 1, 0), cv2.Sobel(G[..., q], cv2.CV_32F, 0, 1)) for q in range(3)) / 8
    v = cv2.GaussianBlur(np.maximum(hat, step), (0, 0), 1.0); return np.clip(v / np.percentile(v, 98), 0, 1)
def one(job):
    name, arg = job; cv2.setNumThreads(1); f, _, flags = arg.partition('!'); f, _, b = f.partition('@'); photo = f.split('/')[-1][:-4]
    im = cv2.imread(DIR + photo + '.png'); H, W = im.shape[:2]; x0, y0, x1, y1 = [round(float(v) * s) for v, s in zip((b or '0,0,1,1').split(','), (W, H, W, H))]; im = im[y0:y1, x0:x1]; h, w = im.shape[:2]
    M = L.posed(json.load(open(f'fit-out/assorted/mesh/{name}.json')), arg); mono = 'mono' in flags; cam, rms = camera(photo, np.array([x0, y0]), w, h); n = ALL[photo]['n']
    # Which face is in front, and which end is up: the solid's own rotation whose colours are the photo's.
    turns = [Rot.identity()] if 'after' in flags else [Rot.from_euler('y', 360 * k / n, degrees=True) * r for k in range(n) for r in (Rot.identity(), Rot.from_euler('x', 180, degrees=True))]
    lab = cv2.cvtColor(cv2.medianBlur(im, 5), cv2.COLOR_BGR2LAB).astype(float); pal = cv2.cvtColor(np.array([[[int(c[i:i + 2], 16) for i in (5, 3, 1)] for c in M['colors']]], np.uint8), cv2.COLOR_BGR2LAB).astype(float)[0]
    def turned(r): c = cam.copy(); c[:3] = (Rot.from_rotvec(cam[:3]) * r).as_rotvec(); return c
    small = cv2.resize(lab, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    def off(c): t, _ = render(M['right'], c, (w // 4, h // 4), 1, lambda p: p); m = t >= 0; return np.linalg.norm((small[m] - pal[t[m]]) * [.4, 1, 1], axis=1).mean()
    cam = turned(min(turns, key=lambda r: off(turned(r))))
    shell = L.points(M['right'])[1]; own = (project(cam, shell, w, h) @ L.U.T).max(0); found = L.hulls(im); s = min((q for q, _ in found), key=lambda q: np.abs(q - own).mean()) if found else own
    r, row = L.score(name, arg, cam, s, im, M, mono, False)
    if not found or np.abs(s - own).mean() > .03 * w: r['outline'] = None  # the box touches the puzzle on that photo
    if mono:
        look = strength(im); r['right_cells'], r['wrong_cells'] = cells(M['right'], cam, im, look), cells(M['wrong'], cam, im, look)
    t, _ = render(M['right'], cam, (w, h), 1, lambda p: p); r['colours'] = {int(k): '#%02x%02x%02x' % tuple(int(v) for v in np.median(im[cv2.erode((t == k).astype(np.uint8), np.ones((5, 5))) > 0], 0)[::-1]) for k in np.unique(t[t >= 0]) if (t == k).sum() > 900}; r['corners_px'] = round(float(rms), 2)
    return name, arg, cam.tolist(), r, row
if __name__ == '__main__':
    J = json.load(open('tools/assorted/photos.json')); ids = sys.argv[1:] or [k for k, v in J.items() if 'polygon8' in v[0]]; got = {}
    with ProcessPoolExecutor(8) as ex:
        for name, arg, cam, r, row in ex.map(one, [(i, a) for i in ids for a in J[i]]):
            got.setdefault(name, []).append((r, row)); print(name, *[f'{k} {v}' for k, v in r.items() if k not in ('families', 'colours', 'photo')], r['photo'], flush=True)
    for name, rows in got.items(): os.makedirs(f'fit-out/{name}', exist_ok=True); cv2.imwrite(f'fit-out/{name}/layover.png', np.vstack([x for _, x in rows])); json.dump([r for r, _ in rows], open(f'fit-out/{name}/scores.json', 'w'), indent=1)
