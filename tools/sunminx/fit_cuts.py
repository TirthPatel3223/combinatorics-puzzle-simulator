"""Fit the Sunminx face pattern to rectified video frames.

Model on one face, in units of the pentagon apothem: ten straight grooves at distance r from the
face centre with normals every 36 degrees, half-width w, and a plastic rim m at the face edge.
Free per photo: a homography (face units -> photo pixels), r, w, m.

Run from the repo root:  python tools/sunminx/fit_cuts.py
"""
import json
import pathlib
import cv2
import numpy as np
from scipy.optimize import least_squares

PHOTOS = pathlib.Path('dev-assets/sunminx/photos')
OUT = pathlib.Path('fit-out/sunminx')
FRAME = 'yt-1NPktGcZvLo-%s.jpg'

# Ten vertices of the central decagon sticker, picked by colour segmentation.
DECAGON = {
    'o1014': [[476, 177], [571, 128], [703, 129], [798, 188], [838, 293], [795, 390], [684, 453], [555, 449], [451, 380], [422, 280]],
    'o1015': [[731, 204], [834, 157], [967, 167], [1063, 237], [1094, 332], [1050, 431], [937, 490], [797, 475], [704, 403], [678, 304]],
    'o1010': [[680, 115], [747, 196], [741, 303], [662, 383], [523, 412], [408, 373], [345, 286], [361, 178], [443, 105], [567, 80]],
    'r464': [[770, 257], [828, 279], [862, 331], [857, 407], [803, 469], [733, 486], [667, 456], [638, 399], [650, 327], [694, 277]],
    'w560': [[994, 325], [1042, 346], [1071, 385], [1070, 433], [1031, 468], [972, 473], [921, 449], [893, 406], [900, 358], [936, 330]],
}
SIZE = 340
SCALE = 155.0  # canonical pixels per apothem
C = SIZE / 2
CENTRE = 0.68
NORMALS = np.array([[np.cos(np.radians(90 + 36 * k)), np.sin(np.radians(90 + 36 * k))] for k in range(10)])
EDGE_NORMALS = NORMALS[::2]


def grid():
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    return (xs - C) / SCALE, (ys - C) / SCALE


GX, GY = grid()
EDGE_D = np.stack([GX * n[0] + GY * n[1] for n in EDGE_NORMALS])
LINE_D = np.stack([GX * n[0] + GY * n[1] for n in NORMALS])
PENTA = EDGE_D.max(axis=0)


def model_mask(r, w, m, soft=1.5 / SCALE):
    """Soft sticker mask (0..1) on the canonical face."""
    d = 1.0 - m - PENTA                              # inside the rim
    d = np.minimum(d, (np.abs(LINE_D - r) - w).min(axis=0))  # outside every groove
    return np.clip(0.5 + d / soft, 0, 1)


def initial_h(name):
    """Homography face units -> photo px from the decagon vertices."""
    pts = np.array(DECAGON[name], float)
    c = pts.mean(0)
    ang = np.arctan2(pts[:, 1] - c[1], pts[:, 0] - c[0])
    order = np.argsort(ang)
    pts, ang = pts[order], ang[order]
    # decagon vertices sit at 108 + 36k degrees (image coords) on a circle of radius ~r/cos18
    k = np.round((ang[0] - np.radians(108)) / np.radians(36))
    a = np.radians(108) + np.radians(36) * (k + np.arange(10))
    rad = 0.49 / np.cos(np.pi / 10)
    can = np.stack([rad * np.cos(a), rad * np.sin(a)], 1)
    h, _ = cv2.findHomography(can, pts)
    return h


def photo_mask(name, img):
    """1 where the pixel has the face's sticker colour."""
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    pts = np.array(DECAGON[name])
    poly = np.zeros(img.shape[:2], np.uint8)
    c = pts.mean(0)
    cv2.fillPoly(poly, [np.int32(c + 0.85 * (pts - c))], 1)
    ref = np.median(lab[poly == 1], axis=0)
    dist = np.sqrt((((lab - ref) * [0.3, 1, 1]) ** 2).sum(axis=2))
    # dark plastic is never a sticker
    mask = ((dist < 40) & (hsv[:, :, 2] > 105) & (lab[:, :, 0] > 0.45 * ref[0])).astype(np.uint8)
    cv2.fillPoly(poly, [np.int32(c + 0.97 * (pts - c))], 1)
    mask[poly == 1] = 1                              # logo / glare inside the centre
    return mask.astype(np.float32)


CORNERS = np.array([[np.cos(np.radians(270 + 72 * k)), np.sin(np.radians(270 + 72 * k))] for k in range(5)]) / np.cos(np.pi / 5)


def warp(mask, h):
    """Photo mask resampled onto the canonical face."""
    a = np.array([[1 / SCALE, 0, -C / SCALE], [0, 1 / SCALE, -C / SCALE], [0, 0, 1]])
    return cv2.warpPerspective(mask, h @ a, (SIZE, SIZE), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)


def dice(a, b, region):
    a, b = a * region, b * region
    return 2 * np.minimum(a, b).sum() / (a.sum() + b.sum())


BASE = np.array([[-0.45, -0.35], [0.45, -0.35], [0.45, 0.45], [-0.45, 0.45]], np.float32)


def fit(name, verbose=False):
    """Fit only the central star (radius < CENTRE apothems), so the edge strips stay a free check."""
    img = cv2.imread(str(PHOTOS / (FRAME % name)))
    pm = photo_mask(name, img)
    h0 = initial_h(name)
    at0 = cv2.perspectiveTransform(BASE[None].astype(float), h0)[0]
    px = np.linalg.norm(at0[1] - at0[0]) / 0.9       # photo px per apothem
    region = np.sqrt(GX ** 2 + GY ** 2) < CENTRE
    pts = np.stack([GX[region], GY[region]], 1)
    lines = pts @ NORMALS.T

    def unpack(p):
        at = at0 + p[:8].reshape(4, 2) * px * 0.02
        h = cv2.getPerspectiveTransform(BASE, at.astype(np.float32))
        return h, 0.50 + p[8] * 0.05, 0.022 + p[9] * 0.01

    def residual(p, blur):
        h, r, w = unpack(p)
        b = warp(pm, h)
        if blur:
            b = cv2.GaussianBlur(b, (0, 0), blur)
        model = np.clip(0.5 + (np.abs(lines - r).min(axis=1) - abs(w)) * SCALE / 1.5, 0, 1)
        if blur:
            full = np.ones_like(GX)
            full[region] = model
            model = cv2.GaussianBlur(full, (0, 0), blur)[region]
        return model - b[region]

    best = None
    for r_start in (-1.0, 0.4, 1.6):
        p = np.zeros(10)
        p[8] = r_start
        for blur in (3.0, 1.2, 0):
            res = least_squares(residual, p, args=(blur,), diff_step=None, x_scale=1.0,
                                jac=lambda q, bl: jacobian(residual, q, bl), loss='soft_l1', f_scale=0.3, max_nfev=40)
            p = res.x
        if best is None or res.cost < best[0]:
            best = (res.cost, p)
    h, r, w = unpack(best[1])
    b = warp(pm, h)[region]
    a = (np.abs(lines - r).min(axis=1) > abs(w)).astype(float)
    score = 2 * np.minimum(a, b > 0.5).sum() / (a.sum() + (b > 0.5).sum())
    return {'name': name, 'r': float(r), 'w': float(abs(w)), 'm': 0.055, 'dice': float(score), 'h': h.tolist()}, img, pm


def jacobian(f, p, blur, step=0.12):
    """Finite differences with a step large enough to move mask pixels."""
    cols = []
    for i in range(len(p)):
        d = np.zeros_like(p)
        d[i] = step
        cols.append((f(p + d, blur) - f(p - d, blur)) / (2 * step))
    return np.stack(cols, 1)


def sheet(res, img):
    h = np.array(res['h'])
    a = np.array([[1 / SCALE, 0, -C / SCALE], [0, 1 / SCALE, -C / SCALE], [0, 0, 1]])
    real = cv2.warpPerspective(img, h @ a, (SIZE, SIZE), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
    model = model_mask(res['r'], res['w'], res['m'])
    cs, _ = cv2.findContours((model > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    over = real.copy()
    cv2.drawContours(over, cs, -1, (255, 0, 255), 1, cv2.LINE_AA)
    flat = np.repeat((model * 255).astype(np.uint8)[:, :, None], 3, axis=2)
    return np.hstack([real, flat, over])


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    out = []
    rows = []
    for name in DECAGON:
        res, img, _ = fit(name)
        out.append(res)
        rows.append(sheet(res, img))
        print('%-6s r=%.4f w=%.4f m=%.4f dice=%.4f' % (name, res['r'], res['w'], res['m'], res['dice']), flush=True)
    for k in ('r', 'w', 'm'):
        v = [o[k] for o in out]
        print(k, 'median %.4f  spread %.4f..%.4f' % (np.median(v), min(v), max(v)))
    cv2.imwrite(str(OUT / 'fit_cuts.png'), np.vstack(rows))
    (OUT / 'fit_cuts.json').write_text(json.dumps(out, indent=1))
