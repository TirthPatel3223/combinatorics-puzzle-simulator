"""Lays the app's own meshes over real photographs: python tools/super-cuboids/layover.py [name filter]

The photographs are at an angle, so a camera (place, direction, focal length) is fitted to each. Nothing else is fitted: the shapes
come from the app as they are (dump.gen.ts). The photo is cut into stickers by brightness alone: whatever is not black plastic and is
closed in by it. Scores are Dice overlaps of sticker areas. The control repeats the fit with wrong dimensions.

Sheets go to fit-out/super-cuboids/<name>-layover.png: photo, render, half and half, photo with the render's outlines.
"""
import json, os, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from scipy.optimize import least_squares, minimize
sys.path.insert(0, os.path.dirname(__file__))
from raster import OUT, load, project, render, rot
from photos import JOBS

SRC = 'dev-assets/cubicle-cuboids/'


def imread(f): return cv2.imdecode(np.fromfile(f, np.uint8), 1)


def photo_stickers(im, chroma=38, white=125, groove=30, local=False):
    """Colourful or white regions closed in by black plastic. Small dark marks inside one (a logo) are filled."""
    # A groove between two white stickers may only be a line of grey: darker than what lies on both sides of it.
    k = max(5, int(im.shape[1] * .03) | 1); v = cv2.GaussianBlur(im, (0, 0), .8).max(2)
    line = cv2.morphologyEx(v, cv2.MORPH_BLACKHAT, np.ones((k, k), np.uint8)) > groove
    g = cv2.GaussianBlur(im, (0, 0), .7).astype(np.int32); hi, lo = g.max(2), g.min(2)
    m = (((hi - lo > chroma) & (hi - lo > .3 * hi) & (hi > 40)) | ((lo > white) & ~line)).astype(np.uint8)
    if local:
        # Unevenly lit, on pure white: half way between the darkest and the brightest within a cubie, the background left out.
        flood = np.zeros((im.shape[0] + 4, im.shape[1] + 4), np.uint8)
        cv2.floodFill(cv2.copyMakeBorder(im, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=(255, 255, 255)), flood, (0, 0), 0, (6,) * 3, (6,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
        out = cv2.dilate((flood[2:-2, 2:-2] > 0).astype(np.uint8), np.ones((5, 5))) > 0
        f = v.astype(np.float32); f[out] = 0; k = int(im.shape[1] * .075) | 1; one = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
        lo_, hi_ = np.where(out, 255, f).astype(np.float32), f
        lo_ = cv2.GaussianBlur(cv2.erode(lo_, one), (0, 0), k / 4); hi_ = cv2.GaussianBlur(cv2.dilate(hi_, one), (0, 0), k / 4)
        m = ((f > (lo_ + hi_) / 2) & (hi_ - lo_ > 18) & ~out).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
    h, w = m.shape; out = np.zeros_like(m)
    for i in range(1, n):
        x, y, a, b, area = st[i]
        if x > 0 and y > 0 and x + a < w and y + b < h and w * h * 2e-4 < area < w * h * .1: out[lab == i] = 1
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - out, connectivity=4)
    for i in range(1, n):
        if st[i][4] < w * h * 1.2e-3: out[lab == i] = 1
    q = max(1, int(w * .012)); return cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((q, q), np.uint8)).astype(bool)


def segment(im, job):
    return photo_stickers(im, **({'local': True} if 'museum' in job['photo'] else {}), **job.get('seg', {}))


def classes(bgr):
    """0 none, 1 white, 2 yellow, 3 orange or red, 4 green, 5 blue."""
    h, s, v = cv2.split(cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)); c = np.zeros(h.shape, np.uint8)
    c[(h < 19) | (h > 165)] = 3; c[(h >= 19) & (h < 38)] = 2; c[(h >= 38) & (h < 92)] = 4; c[(h >= 92) & (h <= 165)] = 5
    c[s < 60] = 1
    return c


def dice(a, b): return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


UP = {'U': np.eye(3), 'F': rot(np.array([-np.pi / 2, 0, 0])), 'B': rot(np.array([np.pi / 2, 0, 0])),
      'R': rot(np.array([0, 0, np.pi / 2])), 'L': rot(np.array([0, 0, -np.pi / 2])), 'D': rot(np.array([np.pi, 0, 0]))}


def coarse(tris, mask, cls, up, el, az):
    """Try directions all round, each placed and scaled on the photo's bounding box."""
    h, w = mask.shape; ys, xs = np.nonzero(mask); box = np.array([xs.min(), ys.min(), xs.max(), ys.max()], float)
    best = []
    for a in range(0, 360, 15) if az is None else (az,):
        for e in el:
            R = rot(np.array([np.radians(e), 0, 0])) @ rot(np.array([0, np.radians(a), 0])) @ UP[up]
            r = cv2.Rodrigues(R)[0].ravel()
            for dist in (11., 18.):
                cam = np.r_[r, 0, 0, dist, 1.4]
                for _ in range(3):
                    _, kind, _ = render(tris, cam, (w, h), False)
                    y, x = np.nonzero(kind > 0)
                    if len(x) < 10: break
                    k = np.sqrt((box[2] - box[0]) * (box[3] - box[1]) / ((np.ptp(x) + 1) * (np.ptp(y) + 1)))
                    cam[3] += ((box[0] + box[2]) / 2 - (x.min() + x.max()) / 2) / (cam[6] * w) * dist
                    cam[4] -= ((box[1] + box[3]) / 2 - (y.min() + y.max()) / 2) / (cam[6] * w) * dist
                    cam[6] *= k; cam[3] /= k; cam[4] /= k
                img, kind, _ = render(tris, cam, (w, h), False); rc = classes(img)
                hit = (kind > 0) & mask & (rc == cls)
                best.append((2 * hit.sum() / ((kind > 0).sum() + mask.sum()), cam))
    best.sort(key=lambda t: -t[0]); return best[:3]


def centres(lab, n):
    """Pixel count and centre of every labelled region."""
    y, x = np.nonzero(lab >= 0); l = lab[y, x]; c = np.bincount(l, minlength=n).astype(float); d = np.maximum(c, 1)
    return c, np.stack([np.bincount(l, x + .5, n) / d, np.bincount(l, y + .5, n) / d], 1)


def match(tris, mask, cls, cam, rounds=14):
    """Move the camera until the middle of every sticker lies on the middle of the photo's sticker next to it."""
    h, w = mask.shape; n, lab = cv2.connectedComponents(mask.astype(np.uint8), connectivity=4); lab = lab - 1; n -= 1
    pc, pm = centres(lab, n); pcls = np.array([np.bincount(cls[lab == i], minlength=6).argmax() for i in range(n)])
    sid = tris[:, 14].astype(int); S = sid.max() + 1; on = sid >= 0
    V = tris[:, :9].reshape(-1, 3, 3); area = np.linalg.norm(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]), axis=1); area[~on] = 0
    X = np.stack([np.bincount(sid[on], (V.mean(1)[:, k] * area)[on], S) for k in range(3)], 1) / np.bincount(sid[on], area[on], S)[:, None]
    first = np.array([np.nonzero(sid == i)[0][0] for i in range(S)])
    scls = classes((np.clip(tris[first, 10:13], 0, 1)[:, ::-1] * 255).astype(np.uint8)[None])[0]
    pairs = 0
    for k in range(rounds):
        ib = render(tris, cam, (w, h), None); vis = np.where(ib >= 0, sid[ib], -1); c, m = centres(vis, S)
        seen = np.nonzero(c > max(8, .25 * np.median(c[c > 0]) if (c > 0).any() else 8))[0]
        if len(seen) < 6: return cam, 0
        d = np.linalg.norm(m[seen][:, None] - pm[None], axis=2) + 1e6 * (scls[seen][:, None] != pcls[None])
        j = d.argmin(1); lim = np.sqrt(np.median(c[seen])) * (1.1 if k < 5 else .5)
        good = (d[np.arange(len(seen)), j] < lim) & (d.argmin(0)[j] == np.arange(len(seen)))
        a, t = X[seen[good]], pm[j[good]]; pairs = good.sum()
        if pairs < 6: return cam, 0
        shift = m[seen[good]] - project(cam, a, (w, h))[0]
        f = lambda c: (project(c, a, (w, h))[0] + shift - t).ravel()
        lo = np.array([-9, -9, -9, -9, -9, 6.5, .1]); hi = np.array([9, 9, 9, 9, 9, 70, 12.])
        r = least_squares(f, np.clip(cam, lo + 1e-6, hi - 1e-6), bounds=(lo, hi), x_scale=[.05, .05, .05, .1, .1, 2, .2], loss='soft_l1', f_scale=1.5, max_nfev=40)
        if np.abs(r.x - cam).max() < 1e-4: break
        cam = r.x
    return cam, pairs


STEP = np.array([.03, .03, .03, .06, .06, .8, .03])


def refine(tris, mask, cls, cam, n, sigma, step=1.):
    h, w = mask.shape; M = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), sigma) if sigma else None
    def cost(p):
        c = cam + p * STEP
        # The distance mostly changes the size, so keep the size and let the perspective change.
        c[6] = cam[6] * c[5] / cam[5] * (1 + p[6] * .03)
        if c[5] < 5 or c[5] > 90: return 1.
        img, kind, _ = render(tris, c, (w, h), False); K = kind > 0
        if cls is not None: K = K & (classes(img) == cls) | (K & ~mask)
        if sigma: return float(np.abs(cv2.GaussianBlur(K.astype(np.float32), (0, 0), sigma) - M).sum() / (mask.sum() + 1))
        return 1 - dice(K, mask)
    m = len(cam); s = np.vstack([np.zeros(m), np.eye(m) * step])
    r = minimize(cost, np.zeros(m), method='Nelder-Mead', options=dict(maxfev=n, initial_simplex=s, xatol=1e-3, fatol=1e-5, adaptive=True))
    c = cam + r.x * STEP; c[6] = cam[6] * c[5] / cam[5] * (1 + r.x[6] * .03)
    return c, r.fun


def fit(tris, im, mask, job, start=None):
    h, w = mask.shape
    def small(width):
        k = width / w; size = (width, round(h * k))
        return cv2.resize(mask.astype(np.uint8), size, interpolation=cv2.INTER_NEAREST) > 0, cv2.resize(cls, size, interpolation=cv2.INTER_NEAREST)
    cls = classes(cv2.GaussianBlur(im, (0, 0), 1.5))
    if start is None:
        m, c = small(110); tops = coarse(tris, m, c, job.get('up', 'U'), job.get('el', (20, 35, 50)), job.get('az'))
        m, c = small(300); tops = [match(tris, m, c, t[1])[0] for t in tops]
        cam = max(tops, key=lambda t: dice(render(tris, t, (m.shape[1], m.shape[0]), False)[1] > 0, m))
    else: cam = start
    width = min(w, 460); m, c = small(width)
    if start is None: cam, _ = match(tris, m, c, cam)
    cam, _ = refine(tris, m, None, cam, 90, 1., .3)
    return refine(tris, m, None, cam, 90, 0, .12)[0]


def scores(kind, mask, tris, ib):
    """Overall, and for each family of stickers against the photo's stickers nearest to it."""
    K = kind > 0; out = {'all': dice(K, mask)}
    near = np.zeros(K.shape, np.int32)
    _, lab = cv2.distanceTransformWithLabels((~K).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ky = np.zeros(lab.max() + 1, np.int8); ky[lab[K]] = kind[K]; near = ky[lab]
    for i, n in ((1, 'plain'), (2, 'in circle'), (3, 'round circle')):
        if (kind == i).sum() > 60: out[n] = dice(kind == i, mask & (near == i))
    return out


def run(job):
    cv2.setNumThreads(1); np.random.seed(0)
    x0, y0, x1, y1 = job['roi']; im = imread(SRC + job['photo'])[y0:y1, x0:x1]
    k = max(1., 640 / im.shape[1]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    mask = segment(im, job); h, w = mask.shape
    tris = load(job['name']); cam = fit(load(job['name'] + '-fit'), im, mask, job)
    img, kind, ib = render(tris, cam, (w, h)); sc = scores(kind, mask, tris, ib)
    bad = {}
    if os.path.exists(f"{OUT}/{job['name']}-bad.bin"):
        t = load(job['name'] + '-bad'); c = fit(load(job['name'] + '-bad-fit'), im, mask, job, cam); _, kb, ibb = render(t, c, (w, h)); bad = scores(kb, mask, t, ibb)
    line = im.copy(); cs, _ = cv2.findContours((kind > 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(line, cs, -1, (255, 0, 255), 1)
    mk = np.full_like(im, 255); mk[mask] = (90, 160, 90)
    sheet = np.hstack([im, img, cv2.addWeighted(im, .5, img, .5, 0), line, mk])
    cv2.imwrite(f"{OUT}/{job['name']}-layover.png", sheet)
    return job['name'], sc, bad, cam


if __name__ == '__main__':
    flt = sys.argv[1:]; jobs = [j for j in JOBS if not flt or any(f in j['name'] for f in flt)]
    spec = []
    for j in jobs:
        spec.append([j['id'], j.get('alg', ''), j['name'], j.get('partial', []), j.get('over', {})])
        if 'bad' in j: spec.append([j['id'], j.get('alg', ''), j['name'] + '-bad', j.get('partial', []), {**j.get('over', {}), **j['bad']}])
    r = subprocess.run('npx vitest run -c tools/super-cuboids/vitest.config.ts dump', shell=True, env={**os.environ, 'JOBS': json.dumps(spec)}, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stdout[-3000:])
    res = {}
    with ProcessPoolExecutor(min(8, len(jobs))) as ex:
        for name, sc, bad, cam in ex.map(run, jobs):
            print(f"{name:26s}", ' '.join(f'{k} {v:.3f}' for k, v in sc.items()), '| wrong:', ' '.join(f'{k} {v:.3f}' for k, v in bad.items()), f'| dist {cam[5]:.1f}', flush=True)
            res[name] = dict(score=sc, wrong=bad)
    if not flt: json.dump(res, open(f'{OUT}/scores.json', 'w'), indent=1)
