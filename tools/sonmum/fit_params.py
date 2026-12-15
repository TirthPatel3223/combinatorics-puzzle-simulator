"""Fit the Son-Mum V2 face pattern (ring cut D, son cut d, triangle size t, sticker margin) to rectified real photos.

Model: U-face footprints of the 98 visible pieces as 2D polygons (see src/mixup/sonmumPieces.ts); stickers are the
footprints inset by a uniform margin.  Parameters: D (ring), d (son), m (margin, in cube units) and a free similarity
(scale s, shift tx, ty) per photo that absorbs the rectification bias.  Objective: Dice of the sticker union vs the photo's
sticker mask (stickers = bright or saturated, plastic = dark).
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import optimize
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
from layover import N, ROOT, photo_mask, rectify, tp  # noqa: E402

PHOTOS = {
    "3518-01_top": (ROOT / "photos/3518-01.jpg", [(136, 251), (499, 42), (914, 192), (564, 492)], 3.0),
    "v2_left": (ROOT / "photos/cubicle-v2.jpg", [(483, 277), (663, 348), (646, 537), (479, 470)], 1.0),
}


def footprints(D, d, tri):
    """List of (kind, shapely polygon) on a face for ring cut D, son cut d; tri = triangle leg as a fraction of D - d."""
    c = D - d
    out = []
    # corners
    for sx in (1, -1):
        for sy in (1, -1):
            out.append(("corner", box(min(sx * D, sx), min(sy * D, sy), max(sx * D, sx), max(sy * D, sy))))
    # bars + triangles per side: work in a canonical frame (m along the edge, b = depth from the centre), rotate 4x
    def rot(poly, k):
        pts = np.array(poly.exterior.coords)[:-1]
        for _ in range(k):
            pts = np.stack([-pts[:, 1], pts[:, 0]], 1)
        return Polygon(pts)

    t = c * tri
    bar = Polygon([(-D, 1), (D, 1), (d, D), (-d, D)])
    # triangle: right angle at (D, D); legs t along -m and +b
    tri_r = Polygon([(D, D), (D - t, D), (D, D + t)])
    tri_l = Polygon([(-D, D), (-D + t, D), (-D, D + t)])
    # the bar's slanted end goes from (D, 1) to (d, D) in the ideal model; with a smaller triangle the bar keeps the full cell
    for k in range(4):
        out.append(("bar", rot(bar, k)))
        out.append(("tri", rot(tri_r, k)))
        out.append(("tri", rot(tri_l, k)))
    # son: centre, edges, corners
    out.append(("son", box(-d, -d, d, d)))
    for k in range(4):
        out.append(("son", rot(box(d, -d, D, d), k)))
        out.append(("son", rot(box(d, d, D, D), k)))
    return out


def raster(D, d, tri, margin, s, tx, ty):
    m = np.zeros((N, N), np.uint8)
    for _, poly in footprints(D, d, tri):
        p = poly.buffer(-margin, join_style=2) if margin > 0 else poly
        if p.is_empty:
            continue
        geoms = [p] if p.geom_type == "Polygon" else list(p.geoms)
        for g in geoms:
            pts = np.array([[N / 2 + (x * s) * N / 2 * 0.97 + tx, N / 2 - (y * s) * N / 2 * 0.97 + ty] for x, y in g.exterior.coords[:-1]], np.float32)
            cv2.fillPoly(m, [np.round(pts * 16).astype(np.int32)], 255, lineType=cv2.LINE_AA, shift=4)
    return m


def dice(a, b):
    a = a > 127
    b = b > 127
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def best_sym(photo, D, d, tri, margin):
    """The model is D4 symmetric; the photo corner order is arbitrary but the pattern is symmetric, so no search is needed."""
    return photo


def main():
    photos = {}
    for name, (path, corners, scale) in PHOTOS.items():
        rect, _ = rectify(path, corners, scale)
        photos[name] = photo_mask(rect)

    def unpack(x):
        D, d, tri, margin = x[:4]
        extra = x[4:]
        return D, d, tri, margin, extra

    def loss(x):
        D, d, tri, margin, extra = unpack(x)
        if not (0.45 < D < 0.8 and 0.12 < d < D - 0.1 and 0.2 < tri <= 1.0 and 0.0 < margin < 0.1):
            return 10
        total = 0
        for i, name in enumerate(photos):
            s, tx, ty = extra[3 * i:3 * i + 3]
            total += 1 - dice(raster(D, d, tri, margin, s, tx, ty), photos[name])
        return total / len(photos)

    x0 = [0.60, 0.26, 1.0, 0.035] + [1.0, 0, 0] * len(photos)
    # coarse-to-fine: Nelder-Mead on all parameters
    res = optimize.minimize(loss, x0, method="Nelder-Mead", options={"xatol": 1e-3, "fatol": 1e-4, "maxiter": 400})
    print("loss", res.fun)
    D, d, tri, margin, extra = unpack(res.x)
    print(f"D={D:.4f} d={d:.4f} tri={tri:.3f} margin={margin:.4f} (units; 1 unit = 33 mm -> {margin*33:.2f} mm)")
    for i, name in enumerate(photos):
        s, tx, ty = extra[3 * i:3 * i + 3]
        print(name, f"Dice {dice(raster(D, d, tri, margin, s, tx, ty), photos[name]):.3f} s={s:.3f} t=({tx:.1f},{ty:.1f})")
    print("reference (Plus constants): D=0.6306 d=0.2612")


if __name__ == "__main__":
    main()
