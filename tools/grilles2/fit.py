"""Fit the Grilles II cut geometry to the product photos.

Model, on each face of the cube [-1, 1]^2:
  * the straight face-slice lines u = +-a and v = +-a;
  * two circles around every corner (c, c): radius rs (shallow corner cut) and rd (deep).
A circle on a face is the trace of a sphere centred on that body diagonal.

One pinhole camera per photo (6 pose numbers + focal length) and one shared geometry. The score is
the correlation between the predicted black-gap mask and the photo's dark pixels over all three
visible faces. Cut lines are the same in every state of the puzzle (it is doctrinaire), so
scrambled and turned photos fit the geometry just as well as solved ones.

    python -I tools/grilles2/fit.py                (about 7 minutes)
"""
import json
import os
import sys

import cv2
import numpy as np
from scipy.optimize import minimize

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import photos as P  # noqa: E402

N = 220  # samples per face side
g = (np.arange(N) + 0.5) / N * 2 - 1
UU, VV = np.meshgrid(g, g)
UV = np.c_[UU.ravel(), VV.ravel()]
AU, AV = np.abs(UV[:, 0]), np.abs(UV[:, 1])  # the pattern is mirror symmetric in u and in v


def predicted(geo, gap, rim):
    """Soft mask of black plastic on a face. geo = (a, rs, cs, rd, cd)."""
    a, rs, cs, rd, cd = geo
    d = np.minimum(np.abs(AU - a), np.abs(AV - a))
    for r, c in ((rs, cs), (rd, cd)):
        # all four corner circles: by the u/v mirror symmetry, evaluate them in one quadrant
        for su in (1, -1):
            for sv in (1, -1):
                d = np.minimum(d, np.abs(np.hypot(AU - su * c, AV - sv * c) - r))
    edge = np.minimum(1 - AU, 1 - AV)
    m = np.clip((gap - d) / 0.01 + 0.5, 0, 1)
    return np.maximum(m, np.clip((rim - edge) / 0.01 + 0.5, 0, 1))


def face_score(pred, obs, face):
    keep = np.ones(len(UV), bool)
    if face == 'F':
        keep = (AU + AV) > 0.30  # the printed logo
    p, o = pred[keep], obs[keep]
    p = p - p.mean()
    o = o - o.mean()
    return float((p * o).sum() / (np.sqrt((p * p).sum() * (o * o).sum()) + 1e-9))


def photo_score(dark, cam, pred):
    s = []
    for face in ('F', 'U', 'R'):
        xy = P.project(cam, P.face_points(face, UV))
        s.append(face_score(pred, P.sample(dark, xy), face))
    return s


def fit_camera(dark, cam0, geo, gap, rim, iters=3):
    pred = predicted(geo, gap, rim)
    scale = np.array([0.02, 0.02, 0.02, 0.05, 0.05, 0.4, 60.0])
    cam = cam0.copy()
    for _ in range(iters):
        res = minimize(lambda d: -np.mean(photo_score(dark, cam + d * scale, pred)), np.zeros(7),
                       method='Powell', options={'xtol': 1e-3, 'ftol': 1e-6, 'maxiter': 30})
        cam = cam + res.x * scale
    return cam, -res.fun


def main():
    os.makedirs(P.OUT, exist_ok=True)
    imgs = {n: P.load(n) for n in P.PHOTOS}
    geo = np.array([0.52, 0.68, 1.0, 1.10, 1.0])
    gap, rim = 0.022, 0.035
    cams = {}
    for name, img in imgs.items():
        cam, err = P.initial_camera(name)
        for blur in (5.0, 2.5, 1.0):
            cam, s = fit_camera(P.darkness(img, blur), cam, geo, gap, rim, iters=1)
        cams[name] = cam
        print(f'{name:14s} initial pick rms {err:5.1f}px   score {s:.3f}   f={cam[6]:.0f}', flush=True)

    dark = {n: P.darkness(i, 0.8) for n, i in imgs.items()}

    def total(geo_, gap_, rim_, names=None):
        pred = predicted(geo_, gap_, rim_)
        return float(np.mean([np.mean(photo_score(dark[n], cams[n], pred)) for n in (names or cams)]))

    # Alternate: shared geometry with the cameras fixed, then each camera with the geometry fixed.
    for rnd in range(4):
        x0 = np.r_[geo, gap, rim]
        scale = np.array([0.02, 0.03, 0.03, 0.03, 0.03, 0.004, 0.006])
        res = minimize(lambda d: -total((x0 + d * scale)[:5], *(x0 + d * scale)[5:]), np.zeros(7),
                       method='Powell', options={'xtol': 1e-3, 'ftol': 1e-7})
        x = x0 + res.x * scale
        geo, gap, rim = x[:5], x[5], x[6]
        for name in cams:
            cams[name], _ = fit_camera(dark[name], cams[name], geo, gap, rim, iters=1)
        a, rs, cs, rd, cd = geo
        print(f'round {rnd}: score {total(geo, gap, rim):.4f}  a={a:.4f} rs={rs:.4f} cs={cs:.4f} '
              f'rd={rd:.4f} cd={cd:.4f} gap={gap:.4f} rim={rim:.4f}', flush=True)

    json.dump({'a': geo[0], 'rs': geo[1], 'cs': geo[2], 'rd': geo[3], 'cd': geo[4], 'gap': gap, 'rim': rim,
               'cameras': {n: list(c) for n, c in cams.items()}},
              open(os.path.join(P.OUT, 'fit.json'), 'w'), indent=1)

    # Rectified faces with the fitted curves drawn over them, to check by eye.
    S = 600
    pred = predicted(geo, 0.004, 0.0).reshape(N, N)
    over = cv2.resize((pred[::-1] * 255).astype(np.uint8), (S, S)) > 100
    for name, img in imgs.items():
        row = []
        for face in ('F', 'U', 'R'):
            r = P.rectify(img, cams[name], face, S)
            o = r.copy()
            o[over] = (0, 255, 0)
            row.append(np.hstack([r, o]))
        cv2.imwrite(os.path.join(P.OUT, f'rect-{name}.png'), np.vstack(row))


if __name__ == '__main__':
    main()
