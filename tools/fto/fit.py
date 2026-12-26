"""Fits the FTO cut depth and sticker margins to the flattened photo faces (run register.py first).

Uses 400x400 downsampled masks + analytical rounded-polygon drawing for fast Nelder-Mead convergence.

    python tools/fto/fit.py
"""

import json

import cv2
import numpy as np
from scipy.optimize import minimize

from register import FACE_2D, H, OUT, SIDE, SIZE, align_to, sticker_mask

TRAIN = ["qiyi_00", "qiyi_02"]
PARAMS = ["d", "margin", "rim", "radius", "apex"]
X0 = np.array([0.31, 0.025, 0.035, 0.025, 0.025])

S_FIT = 400
SC = S_FIT / SIZE
VERTS = FACE_2D.astype(float) * SC
SIDE_F = SIDE * SC
H_F = H * SC


def clip(poly, n, d):
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        sa, sb = n @ a - d, n @ b - d
        if sa <= 0:
            out.append(a)
        if sa * sb < 0:
            out.append(a + (b - a) * sa / (sa - sb))
    return out


def lines():
    centre = VERTS.mean(axis=0)
    out = []
    for v in range(3):
        n = centre - VERTS[v]
        n /= np.linalg.norm(n)
        out.append((n, n @ VERTS[v]))
    return out


LINES = lines()


def polygon(planes):
    poly = [np.array(p, float) for p in ((-S_FIT, -S_FIT), (2 * S_FIT, -S_FIT), (2 * S_FIT, 2 * S_FIT), (-S_FIT, 2 * S_FIT))]
    for n, d, _ in planes:
        poly = clip(poly, n, d)
        if len(poly) < 3:
            return None
    return poly


def fillet(poly, radii, segs=6):
    out = []
    n = len(poly)
    for i in range(n):
        cur = poly[i]
        prv = poly[(i - 1) % n]
        nxt = poly[(i + 1) % n]
        a = prv - cur
        b = nxt - cur
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        if la < 1e-6 or lb < 1e-6:
            continue
        a /= la
        b /= lb
        half = np.arccos(np.clip(a @ b, -1.0, 1.0)) / 2.0
        r = min(radii[i], 0.45 * min(la, lb) * np.tan(half))
        if r < 0.3:
            out.append(cur)
            continue
        reach = r / np.tan(half)
        bis = a + b
        bl = np.linalg.norm(bis)
        if bl < 1e-6:
            out.append(cur)
            continue
        c = cur + (bis / bl) * (r / np.sin(half))
        t0 = np.arctan2(cur[1] + a[1] * reach - c[1], cur[0] + a[0] * reach - c[0])
        t1 = np.arctan2(cur[1] + b[1] * reach - c[1], cur[0] + b[0] * reach - c[0])
        while t1 < t0:
            t1 += 2 * np.pi
        if t1 - t0 > np.pi:
            t0, t1 = t1, t0 + 2 * np.pi
        for k in range(segs + 1):
            t = t0 + (t1 - t0) * k / segs
            out.append(np.array([c[0] + r * np.cos(t), c[1] + r * np.sin(t)]))
    return out


def cells(d_val):
    c1 = (1.0 - d_val) / 2.0
    c2 = (1.0 + d_val) / 2.0
    edges = [0.0, c1, c2, 1.0]
    out = []
    for combo in np.ndindex(3, 3, 3):
        planes = []
        for v, k in enumerate(combo):
            n, base = LINES[v]
            lo, hi = edges[k], edges[k + 1]
            planes.append((n, base + hi * H_F, k == 2))
            if k > 0:
                planes.append((-n, -(base + lo * H_F), False))
        poly = polygon(planes)
        if poly is not None and cv2.contourArea(np.float32(poly)) > 30:
            out.append(planes)
    return out


def render_fit(p, s_out=S_FIT):
    d_val, margin, rim, radius, apex = p
    sc = s_out / S_FIT
    m, o, r, ra = margin * SIDE_F, rim * SIDE_F, radius * SIDE_F, apex * SIDE_F
    img = np.zeros((s_out, s_out), np.uint8)
    for planes in cells(d_val):
        inner = polygon([(n, d - (o if outer else m), outer) for n, d, outer in planes])
        if inner is None:
            continue
        radii = [ra if any(np.linalg.norm(q - VERTS[v]) < 3.5 * max(o, m) + 2 for v in range(3)) else r for q in inner]
        rounded = fillet(inner, radii)
        if len(rounded) >= 3:
            cv2.fillPoly(img, [np.int32(np.round(np.array(rounded) * sc * 16))], 255, cv2.LINE_8, 4)
    return img > 0


ROI_FIT = np.zeros((S_FIT, S_FIT), np.uint8)
cv2.fillConvexPoly(ROI_FIT, np.int32(VERTS), 1)
ROI_FIT = ROI_FIT > 0

ROI_FULL = np.zeros((SIZE, SIZE), np.uint8)
cv2.fillConvexPoly(ROI_FULL, np.int32(FACE_2D), 1)
ROI_FULL = ROI_FULL > 0


def photo_masks():
    out = {}
    for path in sorted(OUT.glob("rect_*.png")):
        name, face = path.stem[5:].rsplit("_", 1)
        if name == "ss_01":
            continue
        if name in ("qiyi_00", "qiyi_03") and face != "U":
            continue
        out[(name, face)] = sticker_mask(cv2.imread(str(path)))
    return out


def ds(mask):
    return cv2.resize(mask.astype(np.uint8), (S_FIT, S_FIT), interpolation=cv2.INTER_NEAREST) > 0


def score_fit(p, masks_fit, soft=True):
    model = (render_fit(p) & ROI_FIT).astype(np.float32)
    if soft:
        model = cv2.GaussianBlur(model, (0, 0), 1.5)
    total = 0.0
    for m in masks_fit:
        t = (m & ROI_FIT).astype(np.float32)
        if soft:
            t = cv2.GaussianBlur(t, (0, 0), 1.5)
        total += 2 * (model * t).sum() / ((model * model).sum() + (t * t).sum() + 1e-9)
    return total / len(masks_fit)


def search(cost, size):
    best = np.zeros(size)
    for _ in range(2):
        simplex = np.vstack([best, best + np.eye(size)])
        best = minimize(cost, best, method="Nelder-Mead", options={"initial_simplex": simplex, "xatol": 0.02, "fatol": 1e-5, "maxiter": 250}).x
    return best


def main():
    raw = photo_masks()
    print("Faces:", list(raw.keys()))
    scale = np.array([0.02, 0.008, 0.008, 0.008, 0.008])
    masks = dict(raw)

    def fit(free, start):
        train = [ds(m) for (n, _), m in masks.items() if n in TRAIN]

        def params(z):
            p = start.copy()
            p[free] += z * scale[free]
            return p

        def cost(z):
            p = params(z)
            if p[0] <= 0.1 or p[0] >= 0.6 or np.any(p[1:] < 0):
                return 1.0
            return 1.0 - score_fit(p, train)

        return params(search(cost, len(free)))

    fitted = fit(list(range(5)), X0)
    full_model = render_fit(fitted, SIZE)
    masks = {k: align_to(m, full_model, ROI_FULL)[0] for k, m in raw.items()}
    fitted = fit(list(range(5)), fitted)
    print("all free:    ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, fitted)))

    thirds = fitted.copy()
    thirds[0] = 1.0 / 3.0
    full_thirds = render_fit(thirds, SIZE)
    masks = {k: align_to(m, full_thirds, ROI_FULL)[0] for k, m in raw.items()}
    thirds = fit([1, 2, 3, 4], thirds)
    print("exact d=1/3: ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, thirds)))

    final_model = render_fit(thirds, SIZE) & ROI_FULL
    table = {}
    for k, m in raw.items():
        aligned, mv = align_to(m, final_model, ROI_FULL)
        a0, b = m & ROI_FULL, final_model
        d_raw = float(2 * (a0 & b).sum() / (a0.sum() + b.sum()))
        a1 = aligned & ROI_FULL
        d_aligned = float(2 * (a1 & b).sum() / (a1.sum() + b.sum()))
        print(f"  {k[0]:12s} {k[1]}: Dice {d_raw:.3f} -> {d_aligned:.3f}  (dx={mv[0]}, dy={mv[1]}, scale={mv[2]:.3f})")
        table[f"{k[0]}_{k[1]}"] = {"raw": round(d_raw, 4), "aligned": round(d_aligned, 4), "move": [int(mv[0]), int(mv[1]), round(float(mv[2]), 4)]}

    (OUT / "fit.json").write_text(json.dumps({
        "all_free": dict(zip(PARAMS, map(float, fitted))),
        "exact_third": dict(zip(PARAMS, map(float, thirds))),
        "scores": table,
    }, indent=2))


if __name__ == "__main__":
    main()
