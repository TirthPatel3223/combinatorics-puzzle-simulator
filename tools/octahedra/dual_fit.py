"""Fits the cut distance of the Dual Octahedron (a corner is at 1) to the lines of the photos.
  PYTHONUTF8=1 python tools/octahedra/dual_fit.py [photo ...]      -> <OCTA_OUT>/fit.json and fit-<photo>.png
The camera starts from the six corners and is refined with the cut distance, one photo at a time. The score
is a two-way chamfer distance, in pixels of a 700 px wide crop, cut off at TAU: the model's lines to the
photo's and the photo's lines inside the puzzle to the model's."""
import os, sys, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy.optimize import minimize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dual_common import *

OUT = os.environ.get('OCTA_OUT', 'fit-out/dual'); TAU = 6.0
STEP = np.array([.03, .03, .03, 4, 4, 4, .03, .04, .04, .012])

class Problem:
    def __init__(self, name):
        self.p, self.img, picks = load(name); self.cam, self.rms = camera_from_picks(picks)
        self.edges = photo_edges(self.img); region = inside(self.cam, self.img.shape[:2], 6, self.p.get('turn')); self.edges_in = self.edges & region
        self.dt = np.minimum(cv2.distanceTransform((~self.edges).astype(np.uint8), cv2.DIST_L2, 5), TAU)
        self.ys, self.xs = np.nonzero(self.edges_in); self.faces = {}
    def model(self, d, cam):
        d = round(float(d), 4)
        if d not in self.faces:
            if len(self.faces) > 200: self.faces.clear()
            self.faces[d] = cut_faces(d, self.p.get('turn'))
        lab, _ = zbuffer(self.faces[d], cam, self.img.shape[:2]); return boundaries(lab)
    def parts(self, x):
        cam = x[:9].copy(); cam[6] = max(1e-3, abs(cam[6])); b = self.model(x[9], cam)
        if b.sum() < 100: return TAU, TAU
        dm = np.minimum(cv2.distanceTransform((~b).astype(np.uint8), cv2.DIST_L2, 5), TAU)
        return float(self.dt[b].mean()), float(dm[self.ys, self.xs].mean())
    def loss(self, x):
        a, b = self.parts(x); return a + b + 2 * max(0, abs(x[7]) - .3) + 2 * max(0, abs(x[8]) - .3) + 4 * max(0, abs(x[6]) - .3)

def nelder(f, x, step, rounds=2, iters=500):
    for r in range(rounds):
        st = step / (1 + r); n = len(x)
        res = minimize(lambda d: f(x + d * st), np.zeros(n), method='Nelder-Mead', options=dict(initial_simplex=np.vstack([np.zeros(n), np.eye(n)]), maxiter=iters, xatol=.01, fatol=1e-5, adaptive=True))
        x = x + res.x * st
    return x

def job(name):
    q = Problem(name)
    # A coarse pass over the cut distance with the camera from the corners, then everything together.
    coarse = sorted((q.loss(np.array([*q.cam, d])), d) for d in np.arange(.14, .341, .01))
    x = np.array([*q.cam, coarse[0][1]]); x = nelder(q.loss, x, STEP)
    a, b = q.parts(x); out = dict(d=float(x[9]), cam=x[:9].tolist(), loss=a + b, model_to_photo=a, photo_to_model=b, corner_rms=q.rms, coarse=float(coarse[0][1]))
    # The score against the cut distance, the camera refitted at each value.
    scan = {}
    for d in (x[9] - .04, x[9] - .02, x[9] - .01, x[9] + .01, x[9] + .02, x[9] + .04):
        y = nelder(lambda c: q.loss(np.array([*c, d])), x[:9].copy(), STEP[:9], 1, 220); scan[f'{d:.3f}'] = round(sum(q.parts(np.array([*y, d]))), 4)
    out['scan'] = scan
    ov = q.img.copy(); ov[q.model(x[9], x[:9])] = (255, 0, 255); cv2.imwrite(f'{OUT}/fit-{name}.png', ov)
    return name, out

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = sys.argv[1:] or list(PHOTOS)
    with ProcessPoolExecutor(min(len(names), int(os.environ.get('OCTA_JOBS', 3)))) as ex:
        res = dict(ex.map(job, names))
    for k, r in res.items():
        print(f"{k:12} d {r['d']:.4f} (coarse {r['coarse']:.2f}) loss {r['loss']:.3f} = model {r['model_to_photo']:.3f} + photo {r['photo_to_model']:.3f}  corners {r['corner_rms']:.2f} px  scan {r['scan']}")
    path = f'{OUT}/fit.json'; old = json.load(open(path)) if os.path.exists(path) else {}
    json.dump({**old, **res}, open(path, 'w'), indent=1)
