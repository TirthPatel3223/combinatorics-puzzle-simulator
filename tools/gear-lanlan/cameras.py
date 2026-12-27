"""First cameras from the hand-picked landmarks: python cameras.py  ->  fit-out/gear-lanlan/cams0.json"""
import json, os, sys
import numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import *  # noqa
from photos import *  # noqa
from PIL import Image

if __name__ == '__main__':
    out = {}
    for name, (shape, f, lm) in PHOTOS.items():
        size = Image.open(os.path.join(DIR, f)).size; sh = Shell(shape, SHAPES[shape])
        V = np.array([unit(v) for v in lm]); X = V * sh.radius(V)[:, None]; q = np.array(list(lm.values()), float); best = None
        for foc in (1.0, 1.6, 2.6):
            for seed in range(12):
                rng = np.random.default_rng(seed); r0 = rng.normal(size=3); r0 = r0 / np.linalg.norm(r0) * rng.uniform(.2, 3.1)
                s = np.ptp(q, 0).max() / max(size); z = foc * 2.2 / max(s, .1)
                c = (q.mean(0) - np.array(size) / 2) / max(size) / foc * z
                x0 = np.r_[r0, c, z, np.log(foc)]
                def res(x):
                    Y = X @ cv2.Rodrigues(x[:3])[0].T + x[3:6]
                    if (Y[:, 2] < .5).any(): return np.full(2 * len(X) + 1 + len(X), 1e3)
                    eye = -cv2.Rodrigues(x[:3])[0].T @ x[3:6]; front = np.minimum(np.einsum('ij,ij->i', V, eye - X), .3) - .3
                    return np.r_[(project(x, X, size) - q).ravel(), (x[6] - .45) * 20, front * 30]
                try: r = least_squares(res, x0, max_nfev=150)
                except Exception: continue
                if best is None or r.cost < best.cost: best = r
        out[name] = list(best.x); e = np.linalg.norm(project(best.x, X, size) - q, axis=1)
        print(f'{name:8s} mean {e.mean():6.1f}px max {e.max():6.1f}  f {np.exp(best.x[6]):.2f} z {best.x[5]:.1f}  {np.round(e).astype(int)}')
    os.makedirs(OUT, exist_ok=True); json.dump(out, open(os.path.join(OUT, 'cams0.json'), 'w'), indent=1)
