"""A check on a second photograph: the stickerless LanLan (shop2.jpg, right half) has no stickers to compare,
so the model's cut lines are laid on its grooves instead. Only the camera is fitted, for each cut distance:
first to the puzzle's outline, then to the grooves. Recall = share of the model's lines within 3 px (of 1040)
of a groove seen in the photo; precision = share of the photo's groove pixels within 3 px of a line.
  python tools/octahedra/lanlan4_grooves.py      -> $OCTA_OUT/grooves/<cut>.png and grooves.json"""
import sys, os, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit, layover as L

CUTS = [.285, .285 * 1.1, .285 * .9, 2 / 3 - .285]   # the app's, 10% out, 10% in, the same triangle upside down

def band(shape):
    """The shop's watermark lies across the puzzle; neither its letters nor the lines under it are scored."""
    out = np.zeros(shape, np.uint8); cv2.line(out, (110, 765), (990, 265), 1, 125); return out

def photo():
    img = cv2.imread('dev-assets/octa6/lanlan4/photos/shop2.jpg')[50:600, 480:999]
    img = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    sat = (cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[..., 1] > 80).astype(np.uint8)
    sat = cv2.morphologyEx(sat, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(sat)
    sil = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    cs, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); sil = np.zeros_like(sil); cv2.fillConvexPoly(sil, cv2.convexHull(cs[0]), 1)
    # Grooves: thin lines darker than the plastic on both sides, whichever the colour.
    hat = cv2.morphologyEx(img, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))).max(2)
    lines = ((hat > 6) & (cv2.erode(sil, np.ones((15, 15), np.uint8)) > 0)).astype(np.uint8)
    lines[band(lines.shape) > 0] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(lines)
    for i in range(1, n):
        if max(st[i, 2], st[i, 3]) < 30: lines[lab == i] = 0
    return img, sil, lines

def lines_of(model):
    """Points along the sides of every cell face, without the octahedron's own edges: (points, face of each)."""
    n = np.array([q[0] / np.linalg.norm(q[0]) for q in model.solid]); d = np.array([q[1] / np.linalg.norm(q[0]) for q in model.solid])
    pts = []; face = []
    for t, p in model.polys:
        for i in range(len(p)):
            a, b = p[i], p[(i + 1) % len(p)]
            if (np.abs(n @ ((a + b) / 2) - d) < 1e-6).sum() > 1: continue
            pts.extend(a + (b - a) * s for s in np.linspace(.08, .92, 12)); face.extend([t] * 12)
    return np.array(pts), np.array(face), n, d

def samples(L3, cam):
    """Those on faces seen well, projected."""
    pts, face, n, d = L3; M = cv2.Rodrigues(np.array(cam[:3], float))[0]; seen = (n @ M.T)[:, 2] - cam[6] * d > .3
    return fit.project(pts[seen[face]], cam, None)

def job(a):
    img, sil, lines = photo(); model = fit.Model('lanlan4', a=a); E = lines_of(model); body = np.array([v for _, q in model.faces for v in q]); H, W = sil.shape
    def outline(cam, s):
        r = np.zeros((int(H * s), int(W * s)), np.uint8); p = fit.project(body, cam, None) * s; cv2.fillConvexPoly(r, cv2.convexHull(p.astype(np.float32)).astype(np.int32), 1); return r
    dist = cv2.distanceTransform(1 - lines, cv2.DIST_L2, 5)
    def look(cam, cap):
        p = samples(E, cam); x = np.clip(p[:, 0], 0, W - 1.001); y = np.clip(p[:, 1], 0, H - 1.001)
        return np.minimum(cv2.remap(dist, x.astype(np.float32)[None], y.astype(np.float32)[None], cv2.INTER_LINEAR)[0], cap)
    ys, xs = np.nonzero(sil); cx, cy, ext = xs.mean(), ys.mean(), np.sqrt(len(xs) / np.pi); rng = np.random.default_rng(1)
    s = .2; small = cv2.resize(sil, (int(W * s), int(H * s)), interpolation=cv2.INTER_NEAREST); cands = []
    for _ in range(4000):
        q = rng.normal(size=4); q /= np.linalg.norm(q); ang = 2 * np.arccos(min(1, abs(q[0]))); v = q[1:] / np.linalg.norm(q[1:]) * ang * (1 if q[0] > 0 else -1)
        cam = np.array([*v, cx, cy, ext / model.R * 1.1, .15]); cands.append((-fit.dice(outline(cam, s) > 0, small > 0), cam))
    cands.sort(key=lambda c: c[0]); best = None
    step = np.array([.06, .06, .06, 8, 8, 8, .04]); half = cv2.resize(sil, None, fx=.5, fy=.5, interpolation=cv2.INTER_NEAREST)
    def nm(f, x, st, its):
        r = minimize(lambda d: f(x + d * st), np.zeros(7), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(7), np.eye(7)]), maxiter=its, xatol=.003, fatol=1e-9, adaptive=True)); return x + r.x * st, r.fun
    for _, cam in cands[:60]:
        x, _ = nm(lambda c: -fit.dice(outline(c, .5) > 0, half > 0), cam, step, 250)
        for cap, st in ((20, step / 3), (8, step / 8)):
            x, v = nm(lambda c: look(c, cap).mean() + 40 * (1 - fit.dice(outline(c, .5) > 0, half > 0)), x, st, 300)
        if best is None or v < best[0]: best = (v, x)
    x = best[1]
    for _ in range(4): x, _ = nm(lambda c: look(c, 6).mean() + 5 * (1 - fit.dice(outline(c, .5) > 0, half > 0)), x, step / 12, 900)
    d = look(x, 50); p = samples(E, x); q = np.clip(p.astype(int), 0, [W - 1, H - 1]); d = d[band(sil.shape)[q[:, 1], q[:, 0]] == 0]; drawn = np.zeros(sil.shape, np.uint8)
    for u, v in p.astype(int):
        if 0 <= u < W and 0 <= v < H: drawn[v, u] = 1
    near = cv2.distanceTransform(1 - cv2.dilate(drawn, np.ones((5, 5), np.uint8)), cv2.DIST_L2, 5)
    # Precision over the photo's groove pixels away from the outline.
    inner = (lines > 0) & (cv2.erode(sil, np.ones((41, 41), np.uint8)) > 0)
    r = dict(a=a, outline=round(float(fit.dice(outline(x, 1) > 0, sil > 0)), 3), recall=round(float((d <= 3).mean()), 3), precision=round(float((near[inner] <= 3).mean()), 3), median=round(float(np.median(d)), 2), cam=x.tolist())
    pic = img.copy()
    for u, v in p.astype(int): cv2.circle(pic, (u, v), 1, (0, 0, 0), -1)
    mk = img.copy(); mk[lines > 0] = (0, 0, 0)
    os.makedirs(f'{fit.WORK}/grooves', exist_ok=True); cv2.imwrite(f'{fit.WORK}/grooves/{a:.4f}.png', np.hstack([img, mk, pic]))
    return r

if __name__ == '__main__':
    with ProcessPoolExecutor(int(os.environ.get('OCTA_JOBS', 3))) as ex:
        out = list(ex.map(job, CUTS))
    for r in out: print(f"a={r['a']:.4f} outline {r['outline']:.3f} recall {r['recall']:.3f} precision {r['precision']:.3f} median {r['median']} px", flush=True)
    json.dump(out, open(f'{fit.WORK}/grooves.json', 'w'), indent=1)
