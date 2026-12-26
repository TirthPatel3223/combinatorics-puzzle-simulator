"""Fit groove curvature, groove half-width and plastic rim over whole faces.

Model on one face (units of the face apothem): ten circular arcs, one every 36 degrees, whose
closest point to the face centre is DEPTH (fixed at 0.5 by fit_depth.py). Each arc is the trace
of a sphere centred `p` inradii out on a turning axis, so its curvature follows from p.
Free per photo: homography, p, w (half groove), m (rim).

Run after fit_cuts.py (it starts from those homographies):  python tools/sunminx/fit_curve.py
"""
import json
import pathlib
import sys
import cv2
import numpy as np
from scipy.optimize import least_squares

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import fit_cuts as F  # noqa: E402

DEPTH = 0.5
APOTHEM_3D = (5 ** 0.5 - 1) / 2       # face apothem for inradius 1
SIN = 2 / 5 ** 0.5                    # sine of the angle between neighbouring face normals
SIZE, SCALE = 420, 195.0
C = SIZE / 2
ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
GX, GY = (xs - C) / SCALE, (ys - C) / SCALE
PENTA = np.stack([GX * n[0] + GY * n[1] for n in F.EDGE_NORMALS]).max(axis=0)
REGION = PENTA < 1.02
PTS = np.stack([GX[REGION], GY[REGION]], 1).astype(np.float64)


def arc_distance(pts, p):
    """Signed distance to each of the ten grooves; p = inverse sphere-centre distance."""
    centre = SIN / (APOTHEM_3D * p)                 # arc centre along the normal, apothems
    radius = centre - DEPTH
    proj = pts @ F.NORMALS.T
    sq = (pts ** 2).sum(1)[:, None]
    return np.sqrt(sq - 2 * centre * proj + centre ** 2) - radius


def model(p, w, m, soft=1.5 / SCALE):
    d = np.minimum(1.0 - m - PENTA[REGION], np.abs(arc_distance(PTS, p)).min(axis=1) - w)
    return np.clip(0.5 + d / soft, 0, 1)


def photo_mask(name, img):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    pts = np.array(F.DECAGON[name])
    poly = np.zeros(img.shape[:2], np.uint8)
    c = pts.mean(0)
    cv2.fillPoly(poly, [np.int32(c + 0.85 * (pts - c))], 1)
    ref = np.median(lab[poly == 1], axis=0)
    dist = np.sqrt((((lab - ref) * [0.3, 1, 1]) ** 2).sum(axis=2))
    mask = ((dist < 40) & (hsv[:, :, 2] > 105) & (lab[:, :, 0] > 0.45 * ref[0])).astype(np.uint8)
    cv2.fillPoly(poly, [np.int32(c + 0.97 * (pts - c))], 1)
    mask[poly == 1] = 1
    return mask.astype(np.float32)


def warp(mask, h, flags=cv2.INTER_LINEAR, size=SIZE, scale=SCALE):
    a = np.array([[1 / scale, 0, -size / 2 / scale], [0, 1 / scale, -size / 2 / scale], [0, 0, 1]])
    return cv2.warpPerspective(mask, h @ a, (size, size), flags=flags | cv2.WARP_INVERSE_MAP)


BASE = np.array([[-0.7, -0.55], [0.7, -0.55], [0.7, 0.7], [-0.7, 0.7]], np.float32)


def fit(entry):
    name = entry['name']
    img = cv2.imread(str(F.PHOTOS / (F.FRAME % name)))
    pm = photo_mask(name, img)
    # fit_cuts.py scaled its face units so the groove sat at entry['r']; rescale to DEPTH
    h0 = np.array(entry['h']) @ np.diag([entry['r'] / DEPTH, entry['r'] / DEPTH, 1.0])
    at0 = cv2.perspectiveTransform(BASE[None].astype(float), h0)[0]
    px = np.linalg.norm(at0[1] - at0[0]) / 1.4

    def unpack(q):
        at = at0 + q[:8].reshape(4, 2) * px * 0.02
        h = cv2.getPerspectiveTransform(BASE, at.astype(np.float32))
        return h, 0.30 + q[8] * 0.1, 0.030 + q[9] * 0.01, 0.07 + q[10] * 0.03

    def residual(q, blur):
        h, p, w, m = unpack(q)
        a = model(max(p, 0.02), abs(w), m)
        b = warp(pm, h)
        if blur:
            full = np.zeros_like(GX)
            full[REGION] = a
            a = cv2.GaussianBlur(full, (0, 0), blur)[REGION]
            b = cv2.GaussianBlur(b, (0, 0), blur)
        return a - b[REGION]

    def jac(q, blur):
        cols = []
        for i in range(len(q)):
            d = np.zeros_like(q)
            d[i] = 0.12
            cols.append((residual(q + d, blur) - residual(q - d, blur)) / 0.24)
        return np.stack(cols, 1)

    q = np.zeros(11)
    for blur in (4.0, 2.0, 0.8, 0):
        q = least_squares(residual, q, jac=jac, args=(blur,), loss='soft_l1', f_scale=0.3, max_nfev=50).x
    h, p, w, m = unpack(q)
    # glare and fingers make the colour mask unreliable off the stickers; score inside the face
    inside = PENTA[REGION] < 1.0
    a = model(p, abs(w), m)[inside] > 0.5
    b = warp(pm, h)[REGION][inside] > 0.5
    score = 2 * (a & b).sum() / (a.sum() + b.sum())
    return {'name': name, 'p': float(p), 'w': float(abs(w)), 'm': float(m), 'dice': float(score), 'h': h.tolist()}, img


def sheet(res, img, size=560, scale=260.0):
    h = np.array(res['h'])
    real = warp(img, h, cv2.INTER_CUBIC, size, scale)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    x, y = (x - size / 2) / scale, (y - size / 2) / scale
    penta = np.stack([x * n[0] + y * n[1] for n in F.EDGE_NORMALS]).max(axis=0)
    d = np.minimum(1.0 - res['m'] - penta,
                   np.abs(arc_distance(np.stack([x.ravel(), y.ravel()], 1), res['p'])).min(1).reshape(size, size) - res['w'])
    cs, _ = cv2.findContours((d > 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    over = real.copy()
    cv2.drawContours(over, cs, -1, (255, 0, 255), 1, cv2.LINE_AA)
    return np.hstack([real, over])


if __name__ == '__main__':
    entries = json.loads((F.OUT / 'fit_cuts.json').read_text())
    out, rows = [], []
    for e in entries:
        res, img = fit(e)
        out.append(res)
        rows.append(sheet(res, img))
        print('%-6s 1/p=%.3f (p=%.2f)  w=%.4f  m=%.4f  dice=%.4f' % (res['name'], res['p'], 1 / res['p'], res['w'], res['m'], res['dice']), flush=True)
    for k in ('p', 'w', 'm'):
        v = [o[k] for o in out]
        print(k, 'median %.4f  spread %.4f..%.4f' % (np.median(v), min(v), max(v)))
    cv2.imwrite(str(F.OUT / 'fit_curve.png'), np.vstack(rows))
    (F.OUT / 'fit_curve.json').write_text(json.dumps(out, indent=1))
