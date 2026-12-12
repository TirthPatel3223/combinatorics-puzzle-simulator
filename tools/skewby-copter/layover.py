"""
Lay the app's own face-on render (render.gen.ts) over real face photos.

Each photo is rectified from four approximate corners, then its homography is refined using only the
straight cuts (the skewb diamond and the two centre lines), so the curved cuts are an independent
check. Writes a four-panel sheet per photo and prints sticker-mask Dice scores.

  python tools/skewby-copter/layover.py <photo-dir>
"""
import sys
import numpy as np
import cv2
from scipy.optimize import least_squares

S = 1000
OUT = 'fit-out/skewby-copter'
src = sys.argv[1]

PHOTOS = {
    # name: file, upscale, face corners TL TR BR BL (approximate), sticker colour test (HSV)
    'top-white': ('photos/pm_solved.jpg', 1, [(735, 115), (1365, 525), (735, 990), (95, 540)],
                  lambda h, s, v: (v > 150) & (s < 70)),
    'side-red': ('photos/pm_solved.jpg', 1, [(95, 548), (730, 990), (730, 1570), (95, 1105)],
                 lambda h, s, v: (v > 110) & (s > 120) & ((h < 12) | (h > 168))),
    'side-blue': ('photos/pm_solved.jpg', 1, [(730, 990), (1365, 545), (1365, 1100), (730, 1570)],
                  lambda h, s, v: (v > 60) & (s > 120) & (h > 95) & (h < 130)),
}


def read_pnm(path):
    img = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    assert img is not None, path
    return img


render = read_pnm(f'{OUT}/face.ppm')
rmask = read_pnm(f'{OUT}/face_mask.pgm') == 255


def mask_of(img, sticker):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(int)
    m = sticker(hsv[..., 0], hsv[..., 1], hsv[..., 2]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # fill printed logos
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(m, cs, -1, 1, -1)
    return m


def centrelines(mask):
    """Points half way between neighbouring stickers."""
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask, connectivity=4)
    keep = np.zeros_like(lab)
    k = 0
    for i in range(1, n):
        if 300 <= st[i, 4] <= 60000:
            k += 1
            keep[lab == i] = k
    d, near = cv2.distanceTransformWithLabels((keep == 0).astype(np.uint8), cv2.DIST_L2, 5,
                                              labelType=cv2.DIST_LABEL_CCOMP)
    lut = np.zeros(near.max() + 1, np.int32)
    lut[near[keep > 0]] = keep[keep > 0]
    v = lut[near]
    pts = []
    for dy, dx in ((0, 1), (1, 0)):
        ys, xs = np.nonzero(v[:S - dy, :S - dx] != v[dy:, dx:])
        sel = d[ys, xs] < 35
        pts.append(np.c_[xs[sel] + 0.5 + 0.5 * dx, ys[sel] + 0.5 + 0.5 * dy])
    return np.vstack(pts), k


def to_face(p):
    return np.c_[(p[:, 0] - 500) / 500, (500 - p[:, 1]) / 500]


def warp(h, q):
    m = np.array([[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]])
    r = np.c_[q, np.ones(len(q))] @ m.T
    return r[:, :2] / r[:, 2:]


def line_dist(z):
    x, y = z[:, 0], z[:, 1]
    return np.stack([np.abs(np.abs(x) + np.abs(y) - 1) / np.sqrt(2), np.abs(x), np.abs(y)], 1)


def refine(pts):
    q = to_face(pts)
    h = np.array([1, 0, 0, 0, 1, 0, 0, 0.0])
    for limit in (0.16, 0.11, 0.07, 0.045, 0.03, 0.025):
        z = warp(h, q)
        d = line_dist(z)
        cls = d.argmin(1)
        r = np.linalg.norm(z, axis=1)
        sel = (d.min(1) < limit) & ~((cls > 0) & ((r < 0.45) | (r > 0.96)))
        h = least_squares(lambda k: line_dist(warp(k, q[sel]))[np.arange(sel.sum()), cls[sel]], h,
                          loss='cauchy', f_scale=0.008).x
    return h


def dice(a, b):
    return 2 * (a & b).sum() / (a.sum() + b.sum())


for name, (file, up, corners, sticker) in PHOTOS.items():
    img = cv2.imread(f'{src}/{file}')
    if up != 1:
        img = cv2.resize(img, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)
    H0 = cv2.getPerspectiveTransform(np.float32(corners), np.float32([[0, 0], [S, 0], [S, S], [0, S]]))
    rect = cv2.warpPerspective(img, H0, (S, S))
    pts, count = centrelines(mask_of(rect, sticker))
    h = refine(pts)
    # photo pixel -> true face pixel
    u, v = np.meshgrid(np.arange(S) + 0.5, np.arange(S) + 0.5)
    face = to_face(np.c_[u.ravel(), v.ravel()])
    M = np.linalg.inv(np.array([[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]]))
    back = np.c_[face, np.ones(len(face))] @ M.T
    back = back[:, :2] / back[:, 2:]
    mx = (500 + 500 * back[:, 0] - 0.5).reshape(S, S).astype(np.float32)
    my = (500 - 500 * back[:, 1] - 0.5).reshape(S, S).astype(np.float32)
    true = cv2.remap(rect, mx, my, cv2.INTER_LINEAR)
    pmask = mask_of(true, sticker).astype(bool)
    inner = np.zeros((S, S), bool)
    inner[12:-12, 12:-12] = True
    score = dice(pmask & inner, rmask & inner)
    # allow a small similarity change, to take out the crop-margin bias of the photo
    best = (score, 1.0, 0, 0)
    for scale in (0.985, 0.99, 0.995, 1.0, 1.005, 1.01, 1.015):
        for dx in (-6, -3, 0, 3, 6):
            for dy in (-6, -3, 0, 3, 6):
                A = np.float32([[scale, 0, 500 * (1 - scale) + dx], [0, scale, 500 * (1 - scale) + dy]])
                t = cv2.warpAffine(pmask.astype(np.uint8), A, (S, S), flags=cv2.INTER_NEAREST).astype(bool)
                s = dice(t & inner, rmask & inner)
                if s > best[0]:
                    best = (s, scale, dx, dy)
    A = np.float32([[best[1], 0, 500 * (1 - best[1]) + best[2]], [0, best[1], 500 * (1 - best[1]) + best[3]]])
    true = cv2.warpAffine(true, A, (S, S))
    pmask = mask_of(true, sticker).astype(bool)
    blend = cv2.addWeighted(true, 0.5, render, 0.5, 0)
    outline = true.copy()
    cs, _ = cv2.findContours(rmask.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(outline, cs, -1, (255, 0, 255), 2)
    sheet = np.hstack([true, render, blend, outline])
    cv2.imwrite(f'{OUT}/layover_{name}.png', cv2.resize(sheet, (2400, 600), interpolation=cv2.INTER_AREA))
    cv2.imwrite(f'{OUT}/outline_{name}.png', outline)
    nr = cv2.connectedComponents(rmask.astype(np.uint8))[0] - 1
    print(f'{name}: stickers photo {count} render {nr}  Dice {score:.3f} -> {best[0]:.3f} '
          f'(scale {best[1]}, shift {best[2]},{best[3]})')
