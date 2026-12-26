"""Fits the Master FTO cut depth and sticker margins to flattened photo faces.

Fits:
1) Stickered black-body face (`tc_01` U, R): fits d, cut-side margin, outer-rim margin,
   corner radius, and vertex-apex radius via soft Dice against the sticker mask.
2) Stickerless faces (`scs_00`, `scs_01`, `tc_00`): measures cut depth `d` independently
   against dark plastic groove lines via morphological blackhat + distance transform.

    python tools/master-fto/fit.py
"""

import json

import cv2
import numpy as np
from scipy.optimize import minimize

from register import FACE_2D, H, OUT, SIDE, SIZE, flatten, face_homography, fit_camera, photo_corners, PHOTOS

PARAMS = ["d", "margin", "rim", "radius", "apex"]
X0 = np.array([0.50, 0.020, 0.025, 0.020, 0.020])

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
    c2 = 0.5
    c3 = (1.0 + d_val) / 2.0
    edges = [0.0, c1, c2, c3, 1.0]
    out = []
    for combo in np.ndindex(4, 4, 4):
        planes = []
        for v, k in enumerate(combo):
            n, base = LINES[v]
            lo, hi = edges[k], edges[k + 1]
            planes.append((n, base + hi * H_F, k == 3))
            if k > 0:
                planes.append((-n, -(base + lo * H_F), False))
        poly = polygon(planes)
        if poly is not None and cv2.contourArea(np.float32(poly)) > 15:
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


def sticker_mask(flat, dark_thresh=155):
    hsv = cv2.cvtColor(flat, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY)
    return (gray > dark_thresh) | ((hsv[..., 1] > 70) & (hsv[..., 2] > 55))


def align_to(mask, model, roi):
    S_DS = 250
    sc = S_DS / SIZE
    m_ds = cv2.resize(mask.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST)
    mod_ds = cv2.resize((model & roi).astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    roi_ds = cv2.resize(roi.astype(np.uint8), (S_DS, S_DS), interpolation=cv2.INTER_NEAREST) > 0
    cy_ds = FACE_2D[:, 1].mean() * sc
    best = (0.0, (0, 0, 1.0))
    for scale in np.linspace(0.98, 1.02, 9):
        for dx in range(-20, 21, 4):
            for dy in range(-20, 21, 4):
                A = np.float32([[scale, 0, dx * sc + (S_DS / 2) * (1 - scale)], [0, scale, dy * sc + cy_ds * (1 - scale)]])
                m = cv2.warpAffine(m_ds, A, (S_DS, S_DS), flags=cv2.INTER_NEAREST) > 0
                a = m & roi_ds
                s = 2 * (a & mod_ds).sum() / (a.sum() + mod_ds.sum() + 1e-9)
                if s > best[0]:
                    best = (s, (dx, dy, scale))
    dx, dy, scale = best[1]
    A = np.float32([[scale, 0, dx + 500 * (1 - scale)], [0, scale, dy + FACE_2D[:, 1].mean() * (1 - scale)]])
    return cv2.warpAffine(mask.astype(np.uint8), A, (SIZE, SIZE), flags=cv2.INTER_NEAREST) > 0, (dx, dy, scale)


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


def fit_grooves():
    """Verify cut depth d on stickerless rectified faces by groove blackhat chamfer distance."""
    centre_full = FACE_2D.mean(axis=0)
    lines_full = []
    for v in range(3):
        n = centre_full - FACE_2D[v]
        n /= np.linalg.norm(n)
        lines_full.append((n, n @ FACE_2D[v]))

    roi_inner = np.zeros((SIZE, SIZE), np.uint8)
    inset_verts = FACE_2D + (centre_full - FACE_2D) * 0.08
    cv2.fillConvexPoly(roi_inner, np.int32(inset_verts), 1)
    roi_inner = roi_inner > 0

    dists = []
    names = []
    for name in ["scs_00_F", "scs_00_R", "scs_01_F", "scs_01_R", "tc_00_F", "tc_00_R"]:
        p = OUT / f"rect_{name}.png"
        if not p.exists():
            continue
        img = cv2.imread(str(p))
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        bh = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
        thresh = max(12, np.percentile(bh[roi_inner], 92))
        grooves = ((bh > thresh) & roi_inner).astype(np.uint8)
        dt = cv2.distanceTransform(1 - grooves, cv2.DIST_L2, 5)
        dists.append(dt)
        names.append(name)

    def groove_loss(d_val):
        fracs = [(1.0 - d_val) / 2.0, 0.5, (1.0 + d_val) / 2.0]
        mask = np.zeros((SIZE, SIZE), np.uint8)
        for v in range(3):
            n, base = lines_full[v]
            # direction along the line
            t = np.array([-n[1], n[0]])
            for f in fracs:
                pt = n * (base + f * H)
                p1 = tuple(np.int32(np.round(pt - t * 1200)))
                p2 = tuple(np.int32(np.round(pt + t * 1200)))
                cv2.line(mask, p1, p2, 1, 2)
        pts = (mask > 0) & roi_inner
        return float(np.mean([dt[pts].mean() for dt in dists]))

    res = minimize(lambda x: groove_loss(x[0]), [0.5], bounds=[(0.35, 0.65)], method="Nelder-Mead")
    print(f"Groove fit across {len(names)} stickerless faces ({names}): d = {res.x[0]:.4f} (loss at d={res.x[0]:.4f}: {res.fun:.2f} px, at d=0.5: {groove_loss(0.5):.2f} px)")
    return float(res.x[0])


def main():
    d_groove = fit_grooves()

    raw = {
        ("tc_01", "U"): sticker_mask(cv2.imread(str(OUT / "rect_tc_01_U.png"))),
        ("tc_01", "R"): sticker_mask(cv2.imread(str(OUT / "rect_tc_01_R.png"))),
    }
    scale = np.array([0.02, 0.006, 0.006, 0.006, 0.006])
    masks = dict(raw)

    def fit(free, start):
        train = [ds(m) for m in masks.values()]

        def params(z):
            p = start.copy()
            p[free] += z * scale[free]
            return p

        def cost(z):
            p = params(z)
            if p[0] <= 0.3 or p[0] >= 0.7 or np.any(p[1:] < 0):
                return 1.0
            return 1.0 - score_fit(p, train)

        return params(search(cost, len(free)))

    fitted = fit(list(range(5)), X0)
    full_model = render_fit(fitted, SIZE)
    masks = {k: align_to(m, full_model, ROI_FULL)[0] for k, m in raw.items()}
    fitted = fit(list(range(5)), fitted)
    print("all free (tc_01):    ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, fitted)))

    halves = fitted.copy()
    halves[0] = 0.5
    full_halves = render_fit(halves, SIZE)
    masks = {k: align_to(m, full_halves, ROI_FULL)[0] for k, m in raw.items()}
    halves = fit([1, 2, 3, 4], halves)
    print("exact d=1/2 (tc_01): ", ", ".join(f"{k} = {v:.4f}" for k, v in zip(PARAMS, halves)))

    final_model = render_fit(halves, SIZE) & ROI_FULL
    table = {}
    for k, m in raw.items():
        aligned, mv = align_to(m, final_model, ROI_FULL)
        a0, b = m & ROI_FULL, final_model
        d_raw = float(2 * (a0 & b).sum() / (a0.sum() + b.sum()))
        a1 = aligned & ROI_FULL
        d_aligned = float(2 * (a1 & b).sum() / (a1.sum() + b.sum()))
        print(f"  {k[0]:10s} {k[1]}: Dice {d_raw:.3f} -> {d_aligned:.3f}  (dx={mv[0]}, dy={mv[1]}, scale={mv[2]:.3f})")
        table[f"{k[0]}_{k[1]}"] = {"raw": round(d_raw, 4), "aligned": round(d_aligned, 4), "move": [int(mv[0]), int(mv[1]), round(float(mv[2]), 4)]}

    (OUT / "fit.json").write_text(json.dumps({
        "d_groove": d_groove,
        "all_free": dict(zip(PARAMS, map(float, fitted))),
        "exact_half": dict(zip(PARAMS, map(float, halves))),
        "scores": table,
    }, indent=2))


if __name__ == "__main__":
    main()
