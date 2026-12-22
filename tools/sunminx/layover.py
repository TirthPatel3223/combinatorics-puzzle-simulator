"""Lay the final model's U face over real photos of the puzzle.

Per photo only a homography (the camera) is fitted: the stickers come from the app's own meshes
(render.gen.ts). Starts from the homographies of fit_curve.py.

Run from the repo root, after render.gen.ts and fit_curve.py:
    python tools/sunminx/layover.py
Writes fit-out/sunminx/layover.png and prints Dice per photo and per piece family.
"""
import json
import pathlib
import sys
import cv2
import numpy as np
from scipy.optimize import least_squares

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import fit_cuts as F      # noqa: E402
import fit_curve as C     # noqa: E402

SPAN = 1.3
SIZE, SCALE = 520, 240.0
FAMILIES = ['centre', 'sliver', 'kite', 'edge', 'corner']
ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
GX, GY = (xs - SIZE / 2) / SCALE, (ys - SIZE / 2) / SCALE
INSIDE = np.stack([GX * n[0] + GY * n[1] for n in F.EDGE_NORMALS]).max(axis=0) < 1.0


def load_render(name):
    """The labelled render resampled on the canonical grid: coverage (0..1) and family label."""
    img = cv2.imread(str(F.OUT / name), cv2.IMREAD_GRAYSCALE)
    s = img.shape[0]
    mx = ((GX / SPAN + 1) * s / 2 - 0.5).astype(np.float32)
    my = ((GY / SPAN + 1) * s / 2 - 0.5).astype(np.float32)
    labels = cv2.remap(img, mx, my, cv2.INTER_NEAREST)
    soft = cv2.remap((img > 0).astype(np.float32), mx, my, cv2.INTER_LINEAR)
    return soft, labels


def warp(image, h, flags=cv2.INTER_LINEAR):
    return C.warp(image, h, flags, SIZE, SCALE)


def fit(soft, mask, h0):
    at0 = cv2.perspectiveTransform(C.BASE[None].astype(float), h0)[0]
    px = np.linalg.norm(at0[1] - at0[0]) / 1.4

    def unpack(q):
        return cv2.getPerspectiveTransform(C.BASE, (at0 + q.reshape(4, 2) * px * 0.02).astype(np.float32))

    def residual(q, blur):
        a, b = soft, warp(mask, unpack(q))
        if blur:
            a, b = cv2.GaussianBlur(a, (0, 0), blur), cv2.GaussianBlur(b, (0, 0), blur)
        return (a - b)[INSIDE][::2]

    def jac(q, blur):
        cols = []
        for i in range(len(q)):
            d = np.zeros_like(q)
            d[i] = 0.12
            cols.append((residual(q + d, blur) - residual(q - d, blur)) / 0.24)
        return np.stack(cols, 1)

    q = np.zeros(8)
    for blur in (4.0, 2.0, 0.8, 0):
        q = least_squares(residual, q, jac=jac, args=(blur,), loss='soft_l1', f_scale=0.3, max_nfev=40).x
    return unpack(q)


def dice(a, b):
    return 2 * (a & b).sum() / max(a.sum() + b.sum(), 1)


def components(mask):
    n, _, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=4)
    return sum(1 for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] >= 12)


def score(labels, photo):
    model = (labels > 0) & INSIDE
    real = photo & INSIDE
    out = {'all': dice(model, real)}
    # each pixel near a sticker belongs to the family of the nearest one
    _, near = cv2.distanceTransformWithLabels((labels == 0).astype(np.uint8), cv2.DIST_L2, 5,
                                              labelType=cv2.DIST_LABEL_PIXEL)
    of_near = np.zeros(near.max() + 1, np.uint8)
    of_near[near[labels > 0]] = labels[labels > 0]
    dist = cv2.distanceTransform((labels == 0).astype(np.uint8), cv2.DIST_L2, 5)
    zone = np.where(dist <= 0.03 * SCALE, of_near[near], 0)
    for i, name in enumerate(FAMILIES, 1):
        z = (zone == i) & INSIDE
        out[name] = dice(model & z, real & z)
    out['parts'] = (components(model), components(real))
    return out


def main():
    start = {e['name']: np.array(e['h']) for e in json.loads((F.OUT / 'fit_curve.json').read_text())}
    models = {'model': load_render('face.pgm')}
    if (F.OUT / 'face_perturbed.pgm').exists():
        models['perturbed'] = load_render('face_perturbed.pgm')
    rows, table = [], {}
    for name, h0 in start.items():
        img = cv2.imread(str(F.PHOTOS / (F.FRAME % name)))
        mask = C.photo_mask(name, img)
        for kind, (soft, labels) in models.items():
            h = fit(soft, mask, h0)
            photo = warp(mask, h) > 0.5
            table[name, kind] = s = score(labels, photo)
            print('%-6s %-10s all %.3f  ' % (name, kind, s['all'])
                  + '  '.join('%s %.3f' % (f, s[f]) for f in FAMILIES)
                  + '  parts model/photo %d/%d' % s['parts'], flush=True)
            if kind != 'model':
                continue
            real = warp(img, h, cv2.INTER_CUBIC)
            over = real.copy()
            cs, _ = cv2.findContours((labels > 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            cv2.drawContours(over, cs, -1, (255, 0, 255), 1, cv2.LINE_AA)
            diff = np.zeros_like(real)
            a, b = (labels > 0) & INSIDE, photo & INSIDE
            diff[a & b] = (200, 200, 200)
            diff[a & ~b] = (0, 0, 255)        # model only
            diff[~a & b] = (0, 255, 0)        # photo only
            row = np.hstack([real, over, diff])
            cv2.putText(row, '%s  Dice %.3f' % (name, s['all']), (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                        (0, 255, 255), 2, cv2.LINE_AA)
            rows.append(row)
    cv2.imwrite(str(F.OUT / 'layover.png'), np.vstack(rows))
    (F.OUT / 'layover.json').write_text(json.dumps({'%s %s' % k: v for k, v in table.items()}, indent=1))


main()
