"""Fit a pinhole camera to a shop photo by matching the face colours of the prototype solid
(solid.py) to the photo. Writes <name>.json (rvec, tvec, f) and an overlay into fit-out."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import minimize

from mask import body_mask
from pnp import pose
from solid import build

ROOT = Path(__file__).resolve().parents[3]
PHOTOS = ROOT / 'dev-assets/dodeca9/mf8-big-dipper'
OUT = ROOT / 'fit-out/sunfamily/big-dipper'
FACE_LIST, FACETS, DIMPLES, _ = build()


def labels(img, refs, body):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    names = list(refs)
    means = []
    for n in names:
        x, y = refs[n]
        means.append(np.median(lab[y - 3:y + 4, x - 3:x + 4].reshape(-1, 3), axis=0))
    w = np.array([0.4, 1.0, 1.0])
    d = np.stack([np.linalg.norm((lab - m) * w, axis=2) for m in means])
    out = d.argmin(0).astype(np.int32)
    out[d.min(0) > 40] = -1
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    out[hsv[:, :, 2] < 70] = -1  # black plastic
    out[body == 0] = -2
    return out, names


def project(params, pts, size):
    rvec, tvec, f = params[:3], params[3:6], params[6]
    # params: rvec, tvec, f and optionally the principal point's offset (the photos are cropped) and the
    # lens's radial distortion
    cx, cy = (params[7], params[8]) if len(params) > 7 else (0, 0)
    dist = np.array([params[9], 0, 0, 0.0]) if len(params) > 9 else None
    K = np.array([[f, 0, size[1] / 2 + cx], [0, f, size[0] / 2 + cy], [0, 0, 1.0]])
    return cv2.projectPoints(pts.astype(float), rvec, tvec, K, dist)[0].reshape(-1, 2)


def render(params, size, names, scale=1.0):
    h, w = int(size[0] * scale), int(size[1] * scale)
    out = np.full((h, w), -2, np.int32)
    R = cv2.Rodrigues(params[:3])[0]
    eye = -R.T @ params[3:6]
    for poly, n, col in list(FACE_LIST.values()) + FACETS:
        if n @ (eye - poly[0]) <= 0:
            continue
        p = project(params, poly, size) * scale
        cv2.fillPoly(out, [np.round(p * 16).astype(np.int32)], names.index(col) if col in names else -3,
                     cv2.LINE_8, 4)
    return out


def start_pose(front, up, size, width_px, f=2500.0):
    front = front / np.linalg.norm(front)
    up = up - front * (up @ front)
    up /= np.linalg.norm(up)
    fwd = -front
    right = np.cross(fwd, up)
    R = np.array([right, -up, fwd])
    dist = f * 2.7 / width_px
    rvec = cv2.Rodrigues(R)[0].ravel()
    return np.r_[rvec, 0, 0, dist, f]


def fit(name, spec):
    img = cv2.imread(str(PHOTOS / spec['file']))
    size = img.shape[:2]
    body = body_mask(img)
    lab, names = labels(img, spec['refs'], body)
    faces = {n: v for n, v in FACE_LIST.items()}
    front = faces[spec['front']][1]
    up = spec['up'](faces)
    x, y, bw, bh = cv2.boundingRect(body)
    p0 = start_pose(front, up, size, bw)
    p0[3] = (x + bw / 2 - size[1] / 2) * p0[5] / p0[6]
    p0[4] = (y + bh / 2 - size[0] / 2) * p0[5] / p0[6]
    if name == 'cubein-1':
        p0 = pose()[0]
    step = np.array([0.15, 0.15, 0.15, 0.15, 0.15, 0.6, 500])

    def loss(u, scale):
        p = p0 + u * step
        r = render(p, size, names, scale)
        ref = cv2.resize(lab.astype(np.float32), (r.shape[1], r.shape[0]), interpolation=cv2.INTER_NEAREST)
        sil = np.logical_xor(r != -2, ref != -2).sum() / max((ref != -2).sum(), 1)
        col = (ref >= 0)
        wrong = (r[col] != ref[col]).mean()
        return sil + wrong

    u = np.zeros(7)
    for scale in (0.5, 1.0, 1.0):
        simplex = np.vstack([u, u + np.eye(7) * (1.0 if scale < 1 else 0.3)])
        res = minimize(loss, u, args=(scale,), method='Nelder-Mead',
                       options=dict(maxiter=2500, xatol=1e-4, fatol=1e-6, initial_simplex=simplex))
        u = res.x
    p = p0 + u * step
    r = render(p, size, names)
    sil = (r != -2) & (body > 0)
    dice_sil = 2 * sil.sum() / ((r != -2).sum() + (body > 0).sum())
    col = (lab >= 0) & (r >= 0)
    agree = (r[col] == lab[col]).mean()
    print(name, 'loss %.4f silhouette dice %.4f colour agreement %.4f f %.0f dist %.2f' % (res.fun, dice_sil, agree, p[6], p[5]))
    over = img.copy()
    for poly, n, c in list(FACE_LIST.values()) + FACETS:
        R = cv2.Rodrigues(p[:3])[0]
        eye = -R.T @ p[3:6]
        if n @ (eye - poly[0]) <= 0:
            continue
        cv2.polylines(over, [np.round(project(p, poly, size)).astype(np.int32)], True, (0, 255, 255), 1, cv2.LINE_AA)
    OUT.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT / (name + '-outline.png')), over)
    (OUT / (name + '-camera.json')).write_text(json.dumps(dict(params=p.tolist(), file=spec['file'], size=size,
                                                             dice_sil=dice_sil, colour=agree)))


T = lambda k: (lambda faces: faces['T%d' % k][1])
PHOTO = {
    'cubein-0': dict(file='shops/cubein-0.jpg', front='T2', up=T(3),
                     refs=dict(white=(350, 325), lightgreen=(382, 108), red=(382, 645), blue=(125, 450),
                               green=(655, 450), pink=(590, 190))),
    'cubein-1': dict(file='shops/cubein-1.jpg', front='T1',
                     up=lambda faces: faces['B1'][1] * 2 - faces['T0'][1],
                     refs=dict(red=(420, 300), white=(130, 500), green=(190, 140), lightblue=(690, 250),
                               blue=(430, 650), yellow=(645, 480))),
}

if __name__ == '__main__':
    for name in sys.argv[1:] or PHOTO:
        fit(name, PHOTO[name])
